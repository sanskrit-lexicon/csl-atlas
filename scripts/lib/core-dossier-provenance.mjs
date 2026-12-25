// Provenance sidecar (.source.json) of the released core dossier.
//
// The sidecar pins the SHA-256 of every payload file and the csl-orig revision
// the payload was built from. The builder calls refreshProvenance() after each
// rebuild, so the pins always describe the committed payload. `version` and
// `release` name the last release; scripts/freeze-core-dossier.mjs sets them.
// If a later rebuild changes the payload, `changedSinceRelease` becomes true.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { licenseFields, readJsonIfExists } from "./dataset-meta.mjs";

export const SIDECAR = ".source.json";
const BUILDER_SCRIPT = "scripts/build-dictionary-comparison.mjs";

const sha256 = data => createHash("sha256").update(data).digest("hex");

/** SHA-256 of manifest.json and every shard, keyed by path inside the dossier. */
export function payloadHashes(dir) {
  const shards = fs.readdirSync(path.join(dir, "shards")).filter(name => name.endsWith(".json"));
  const names = ["manifest.json", ...shards.map(name => `shards/${name}`)].sort();
  return Object.fromEntries(names.map(name => [name, sha256(fs.readFileSync(path.join(dir, name)))]));
}

/** One hash for the payload: SHA-256 of the sorted `<sha256>  <path>` lines. */
export function treeSha256(outputs) {
  return sha256(Object.keys(outputs).sort().map(name => `${outputs[name]}  ${name}\n`).join(""));
}

/** Differences between the sidecar and the files on disk; empty when they agree. */
export function provenanceErrors(dir) {
  const sidecar = readJsonIfExists(path.join(dir, SIDECAR), fs);
  if (!sidecar) return [`${SIDECAR} is missing or unreadable`];
  const errors = [];
  const outputs = payloadHashes(dir);
  for (const name of new Set([...Object.keys(outputs), ...Object.keys(sidecar.outputs ?? {})])) {
    if (outputs[name] !== sidecar.outputs?.[name]) errors.push(`${name}: hash differs from ${SIDECAR}`);
  }
  if (treeSha256(outputs) !== sidecar.treeSha256) errors.push("treeSha256 differs");
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  if (manifest.license !== sidecar.license) errors.push(`licence differs: ${manifest.license} / ${sidecar.license}`);
  if (manifest.count !== sidecar.recordCount) errors.push(`count differs: ${manifest.count} / ${sidecar.recordCount}`);
  return errors;
}

/** Full commit id of the csl-orig checkout, or null when it is not a git checkout. */
export function cslOrigRevision(sourceDir = path.resolve(process.cwd(), "..", "csl-orig")) {
  if (!fs.existsSync(path.join(sourceDir, ".git"))) return null;
  try {
    return execFileSync("git", ["-C", sourceDir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

function buildSidecar(dir, { version, release, frozenAt, changedSinceRelease, revision }) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  const outputs = payloadHashes(dir);
  return {
    dataset: "csl-atlas-core-dossier",
    version,
    release,
    changedSinceRelease,
    scope: manifest.scope,
    frozenAt,
    cslOrigRevision: revision,
    cslOrigRepo: "https://github.com/sanskrit-lexicon/csl-orig",
    sourceRoot: "csl-orig/v02",
    builder: "npm run build-dict-comparison",
    builderScript: BUILDER_SCRIPT,
    ...licenseFields(),
    recordCount: manifest.count,
    shardCount: manifest.shards.length,
    dictionaryCount: manifest.dictionaries.length,
    minDicts: manifest.minDicts,
    treeSha256: treeSha256(outputs),
    outputs
  };
}

function writeSidecar(dir, sidecar) {
  fs.writeFileSync(path.join(dir, SIDECAR), `${JSON.stringify(sidecar, null, 2)}\n`);
  return sidecar;
}

/** After a rebuild: leave the sidecar alone if the payload is the same, else re-pin it. */
export function refreshProvenance(dir, revision = cslOrigRevision()) {
  const previous = readJsonIfExists(path.join(dir, SIDECAR), fs);
  if (previous && provenanceErrors(dir).length === 0) return previous;
  return writeSidecar(dir, buildSidecar(dir, {
    version: previous?.version ?? null,
    release: previous?.release ?? null,
    frozenAt: previous?.frozenAt ?? null,
    changedSinceRelease: true,
    revision
  }));
}

/** At release time: pin the payload under a dataset version and a repo release tag. */
export function freezeProvenance(dir, { version, release, revision, frozenAt }) {
  return writeSidecar(dir, buildSidecar(dir, {
    version, release, revision, frozenAt, changedSinceRelease: false
  }));
}
