import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const cache = resolve(here, "../../target/audio-audition");
const extractor = join(cache, "node_modules", "7zip-bin", "win", "x64", "7za.exe");
const bass = "https://github.com/freepats/electric-bass-YR/releases/download/2019-09-30/";
const sources = {
  finger: [bass + "FingerBassYR-SFZ+WAV-20190930.7z", "7a8075f8560c0f397283b221e35139473a2517a6fc427beed4f3fffa0619333d"],
  pick: [bass + "PickedBassYR-SFZ+WAV-20190930.7z", "ba301f87e5e677d486d0c112950006531523479e54b891aef21dc71b754a0e3a"],
  guitar: [
    "https://github.com/freepats/electric-guitar-FSBS-clean/releases/download/2026-08-07/EGuitarFSBS-clean-bridge-small-SFZ+WAV-20260807.7z",
    "b3e8226ae8e879f86ffcac75bcedf061cff6cf87933d58dc9c890c6c4cd6ad73",
  ],
  piano: [
    "https://freepats.zenvoid.org/Piano/UprightPianoKW/UprightPianoKW-small-SFZ-20190703.7z",
    "ffb547fceb91eeb93d78cf8d220d1d5f726dcac891afc15e517805ac48abb39d",
  ],
};

mkdirSync(cache, { recursive: true });
const banks = {};
for (const [id, [url, hash]] of Object.entries(sources)) {
  const archive = join(cache, url.split("/").at(-1));
  if (!existsSync(archive)) execFileSync("curl.exe", ["-fsSL", "--retry", "2", "-o", archive, url]);
  if (createHash("sha256").update(readFileSync(archive)).digest("hex") !== hash) {
    throw new Error(`Unexpected FreePats archive: ${archive}`);
  }
  const folder = join(cache, id);
  execFileSync(existsSync(extractor) ? extractor : "7z", ["x", "-y", "-x!*.jpg", `-o${folder}`, archive]);
  const dir = join(folder, readdirSync(folder)[0]);
  const files = readdirSync(dir);
  const license = readFileSync(join(dir, files.find(f => /^(cc0|license)\.txt$/i.test(f))), "utf8");
  if (!license.includes("CC0 1.0 Universal")) throw new Error(`Check licence for ${id}`);

  // Only the key maps of these four pinned, single-layer banks are needed.
  const sfz = readFileSync(join(dir, files.find(f => f.endsWith(".sfz"))), "utf8");
  banks[id] = sfz.split("<region>").slice(1).map(region => {
    const fields = Object.fromEntries([...region.matchAll(/(\w+)=([^\s]+)/g)].map(([, k, v]) => [k, v]));
    const low = Number(fields.lokey ?? fields.key);
    const high = Number(fields.hikey ?? fields.key);
    const root = Number(fields.pitch_keycenter ?? fields.key);
    if (!(low <= root && root <= high)) throw new Error(`Invalid ${id} region: ${region}`);
    return { low, high, root, file: fields.sample };
  }).filter(r => r.low <= 72).map(({ file, ...region }) => ({
    ...region, wav: readFileSync(join(dir, file)).toString("base64"),
  }));
  console.log(`${id}: ${banks[id].length} recordings`);
}

const template = readFileSync(join(here, "audition.html"), "utf8");
const output = resolve(cache, "../FBM-Audition.html");
writeFileSync(output, template.replace("/* BANKS */ null", () => JSON.stringify(banks)));
console.log(output);
