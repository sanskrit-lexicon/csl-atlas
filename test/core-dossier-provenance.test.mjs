import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  SIDECAR, freezeProvenance, payloadHashes, provenanceErrors, refreshProvenance, treeSha256
} from "../scripts/lib/core-dossier-provenance.mjs";

const DOSSIER = path.resolve("src", "data", "dicts", "core-dossier");
const REVISION = "a".repeat(40);

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "core-dossier-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "shards"));
  fs.writeFileSync(path.join(dir, "shards", "61.json"), '{"entries":[]}\n');
  fs.writeFileSync(path.join(dir, "manifest.json"), `${JSON.stringify({
    license: "CC-BY-NC-SA-3.0", scope: "coreDossier", generatedAt: "2026-01-01T00:00:00.000Z",
    count: 0, minDicts: 5, dictionaries: [], shards: [{ id: "61" }]
  })}\n`);
  return dir;
}

test("the committed dossier matches its provenance sidecar and has a README", () => {
  assert.deepEqual(provenanceErrors(DOSSIER), []);
  assert.ok(fs.existsSync(path.join(DOSSIER, "README.md")));
});

test("the tree hash is the SHA-256 of sorted sha256sum lines", () => {
  // printf '11  a\n22  b\n' | sha256sum
  assert.equal(treeSha256({ b: "22", a: "11" }), "416ccbb108242872963558d2b2800ec8cc6d6c2b62ec0ce35f6a0ae486adbfaa");
});

test("a rebuild with the same payload leaves the sidecar untouched", t => {
  const dir = fixture(t);
  freezeProvenance(dir, { version: "1.0.1", release: "v0.22.0", revision: REVISION, frozenAt: "2026-01-02T00:00:00.000Z" });
  const before = fs.readFileSync(path.join(dir, SIDECAR), "utf8");
  refreshProvenance(dir, "b".repeat(40));
  assert.equal(fs.readFileSync(path.join(dir, SIDECAR), "utf8"), before);
});

test("a rebuild with a new payload re-pins it and says it differs from the release", t => {
  const dir = fixture(t);
  freezeProvenance(dir, { version: "1.0.1", release: "v0.22.0", revision: REVISION, frozenAt: "2026-01-02T00:00:00.000Z" });
  fs.writeFileSync(path.join(dir, "shards", "61.json"), '{"entries":[1]}\n');
  assert.equal(provenanceErrors(dir).length, 2);
  const sidecar = refreshProvenance(dir, "b".repeat(40));
  assert.equal(sidecar.changedSinceRelease, true);
  assert.equal(sidecar.version, "1.0.1");
  assert.equal(sidecar.cslOrigRevision, "b".repeat(40));
  assert.deepEqual(sidecar.outputs, payloadHashes(dir));
  assert.deepEqual(provenanceErrors(dir), []);
});

test("a missing sidecar and a licence mismatch are both reported", t => {
  const dir = fixture(t);
  assert.equal(provenanceErrors(dir).length, 1);
  refreshProvenance(dir, REVISION);
  const file = path.join(dir, SIDECAR);
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace('"CC-BY-NC-SA-3.0"', '"CC-BY-SA-4.0"'));
  assert.match(provenanceErrors(dir).join("\n"), /licence differs/);
});
