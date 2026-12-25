// Check or freeze the provenance sidecar of the released core dossier.
//
//   node scripts/freeze-core-dossier.mjs --check
//   node scripts/freeze-core-dossier.mjs --version 1.0.1 --release v0.22.0 --csl-orig <full commit id>
//
// --csl-orig must be a revision from which `npm run build-dict-comparison`
// reproduces the committed payload. The builder itself never changes the version.

import path from "node:path";
import { parseArgs } from "node:util";
import { freezeProvenance, provenanceErrors } from "./lib/core-dossier-provenance.mjs";

const DIR = path.resolve(process.cwd(), "src", "data", "dicts", "core-dossier");
const { values } = parseArgs({
  options: {
    check: { type: "boolean", default: false },
    version: { type: "string" },
    release: { type: "string" },
    "csl-orig": { type: "string" }
  }
});

if (!values.check) {
  const revision = values["csl-orig"];
  if (!/^\d+\.\d+\.\d+$/.test(values.version ?? "") || !/^v\d+\.\d+\.\d+$/.test(values.release ?? "") ||
      !/^[0-9a-f]{40}$/.test(revision ?? "")) {
    console.error("Need --check, or --version X.Y.Z --release vX.Y.Z --csl-orig <40-character commit id>.");
    process.exit(2);
  }
  freezeProvenance(DIR, {
    version: values.version, release: values.release, revision, frozenAt: new Date().toISOString()
  });
}

const errors = provenanceErrors(DIR);
for (const error of errors) console.error(`core dossier: ${error}`);
if (errors.length) process.exit(1);
console.log("core dossier: every payload file matches .source.json");
