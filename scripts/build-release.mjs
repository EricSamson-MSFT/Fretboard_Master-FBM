import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
const signPath = process.argv[2] === "--signpath";
if (signPath) {
  // The updater signature must cover the final Authenticode-signed bytes, not a local rebuild.
  execFileSync("pwsh", ["-NoProfile", "-File", join("scripts", "signpath.ps1"), "Verify"], { stdio: "inherit" });
} else {
  const overrides = JSON.stringify({ bundle: { createUpdaterArtifacts: true } });
  execFileSync(process.execPath, [cli, "build", "--ci", "--config", overrides], {
    stdio: "inherit",
    env: { ...process.env, TAURI_SIGNING_PRIVATE_KEY: key },
  });
}

const output = join("target", signPath ? "signpath" : "release", `fbm-v${version}`);
mkdirSync(output, { recursive: !signPath });
const platforms = {};
for (const [type, suffix] of [["nsis", "-setup.exe"], ["msi", "_en-US.msi"]]) {
  const name = `${productName}_${version}_x64${suffix}`;
  const asset = name.replaceAll(" ", ".");
  const installer = signPath
    ? join("target", "signpath", "signed-installers", asset)
    : join("target", "release", "bundle", type, name);
  if (signPath) {
    execFileSync(process.execPath, [
      cli, "signer", "sign", "--private-key-path", key, "--app-version", version, installer,
    ], { stdio: "inherit" });
  }
  const signature = readFileSync(`${installer}.sig`, "utf8").trim();
  if (!signature) throw new Error(`Missing signature for ${name}`);
  copyFileSync(installer, join(output, asset));
  platforms[`windows-x86_64-${type}`] = {
    url: new URL(`../../download/v${version}/${asset}`, endpoints[0]).href,
    signature,
  };
}

writeFileSync(join(output, "latest.json"), JSON.stringify({ version, platforms }, null, 2) + "\n");
console.log(`Attach both installers and latest.json from ${output} to the v${version} release.`);
