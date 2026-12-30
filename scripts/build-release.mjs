import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

if (process.platform !== "win32" || process.arch !== "x64") {
  throw new Error("FBM release builds require Windows x64.");
}

const config = JSON.parse(readFileSync(join("src-tauri", "tauri.conf.json"), "utf8"));
const { version, productName } = config;
const { pubkey, endpoints } = config.plugins.updater;
const key = join(homedir(), ".tauri", "fbm-updater.key");
if (readFileSync(`${key}.pub`, "utf8").trim() !== pubkey) {
  throw new Error("The release public key does not match the key trusted by FBM.");
}
if (!/^\d+\.\d+\.\d+$/.test(version) || version !== process.env.npm_package_version) {
  throw new Error("Set matching stable versions in package.json and tauri.conf.json.");
}

const cli = fileURLToPath(import.meta.resolve("@tauri-apps/cli/tauri.js"));
const signPath = process.argv.includes("--signpath");
const fromCI = process.argv[2] === "--from-ci";
const includeMac = fromCI || process.argv.includes("--include-macos");
const sha = includeMac ? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() : null;
const windows = [["nsis", "-setup.exe"], ["msi", "_en-US.msi"]];
const windowsBase = `${productName.replaceAll(" ", ".")}_${version}_x64`;
const macBase = `${productName.replaceAll(" ", ".")}_${version}_universal`;
const macFiles = [`${macBase}.dmg`, `${macBase}.app.tar.gz`];

function downloadBuild(runId) {
  if (!/^\d+$/.test(runId) || process.argv.length !== 4) {
    throw new Error("Usage: npm run release:desktop -- <GitHub run ID>");
  }
  if (execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim()) {
    throw new Error("Check out the clean release commit before signing.");
  }
  const repo = "EricSamson-MSFT/Fretboard_Master-FBM";
  const api = (path) => execFileSync("gh", ["api", `repos/${repo}/actions/${path}`], { maxBuffer: 128 * 1024 * 1024 });
  const run = JSON.parse(api(`runs/${runId}`));
  if (run.path !== ".github/workflows/release.yml" || run.event !== "workflow_dispatch" ||
      run.head_repository?.full_name !== repo || run.head_branch !== "main" || run.head_sha !== sha ||
      run.conclusion !== "success") {
    throw new Error("Expected a successful Desktop release builds run of this exact main commit.");
  }
  const { artifacts } = JSON.parse(api(`runs/${runId}/artifacts`));
  const dir = join("target", "desktop", runId);
  mkdirSync(dir, { recursive: true });
  for (const [platform, files] of [
    ["windows", windows.map(([, suffix]) => windowsBase + suffix)],
    ["macos", macFiles],
  ]) {
    const name = `fbm-${platform}-${sha}`;
    const artifact = artifacts.find(item => item.name === name && !item.expired);
    if (!artifact) throw new Error(`Missing or expired artifact: ${name}`);
    const zip = api(`artifacts/${artifact.id}/zip`);
    if (`sha256:${createHash("sha256").update(zip).digest("hex")}` !== artifact.digest) {
      throw new Error(`Download checksum mismatch: ${name}`);
    }
    // Windows tar needs a seekable ZIP to read every entry reliably.
    const archive = join(dir, `${platform}.zip`);
    writeFileSync(archive, zip);
    try {
      for (const file of files) {
        const bytes = execFileSync("tar", ["-xOf", archive, file], { maxBuffer: 128 * 1024 * 1024 });
        if (!bytes.length) throw new Error(`Empty release file: ${file}`);
        writeFileSync(join(dir, file), bytes);
      }
    } finally {
      unlinkSync(archive);
    }
  }
  return dir;
}

const output = join("target", signPath ? "signpath" : "release", `fbm-v${version}`);
const ciDir = fromCI ? downloadBuild(process.argv[3]) : null;
const macDir = ciDir ?? (includeMac ? join("target", "macos", sha) : null);
if (macDir) {
  for (const name of macFiles) {
    const file = join(macDir, name);
    if (!readFileSync(file).length) throw new Error(`Empty macOS artifact: ${file}`);
  }
}

function signUpdate(file) {
  execFileSync(process.execPath, [
    cli, "signer", "sign", "--private-key-path", key, "--app-version", version, file,
  ], { stdio: "inherit" });
}

function entry(file, asset) {
  const signature = readFileSync(`${file}.sig`, "utf8").trim();
  if (!signature) throw new Error(`Missing signature for ${asset}`);
  return {
    url: new URL(`../../download/v${version}/${asset}`, endpoints[0]).href,
    signature,
  };
}

if (signPath) {
  // The updater signature must cover the final Authenticode-signed bytes, not a local rebuild.
  execFileSync("pwsh", ["-NoProfile", "-File", join("scripts", "signpath.ps1"), "Verify"], { stdio: "inherit" });
} else if (!fromCI) {
  const overrides = JSON.stringify({ bundle: { createUpdaterArtifacts: true } });
  execFileSync(process.execPath, [cli, "build", "--ci", "--config", overrides], {
    stdio: "inherit",
    env: { ...process.env, TAURI_SIGNING_PRIVATE_KEY: key },
  });
}

if (fromCI) mkdirSync(join("target", "release"), { recursive: true });
mkdirSync(output, { recursive: !signPath && !fromCI });
const platforms = {};
const prebuilt = ciDir ?? (signPath ? join("target", "signpath", "signed-installers") : null);
for (const [type, suffix] of windows) {
  const name = `${productName}_${version}_x64${suffix}`;
  const asset = windowsBase + suffix;
  const installer = prebuilt ? join(prebuilt, asset) : join("target", "release", "bundle", type, name);
  if (prebuilt) signUpdate(installer);
  copyFileSync(installer, join(output, asset));
  platforms[`windows-x86_64-${type}`] = entry(installer, asset);
}

if (macDir) {
  const asset = `${macBase}.app.tar.gz`;
  const archive = join(macDir, asset);
  signUpdate(archive);
  copyFileSync(archive, join(output, asset));
  copyFileSync(join(macDir, `${macBase}.dmg`), join(output, `${macBase}.dmg`));
  platforms["darwin-aarch64"] = platforms["darwin-x86_64"] = entry(archive, asset);
}

writeFileSync(join(output, "latest.json"), JSON.stringify({ version, platforms }, null, 2) + "\n");
console.log(`Attach the Windows installers${macDir ? ", DMG, app archive" : ""} and latest.json from ${output} to the v${version} release.`);
