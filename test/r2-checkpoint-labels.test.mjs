// Unit tests for the div-source-scope checkpoint labels (R2 parser package).
// Run with: npm test  (node --test, no external dependency)

import { test } from "node:test";
import assert from "node:assert/strict";

import { markerClassFor, withCheckpointLabels } from "../scripts/build-r2-source-anchors.mjs";
import { DIV_SOURCE_RECORD_ROLES, recordRolesFor } from "../scripts/lib/r2-checkpoint-labels.mjs";

test("markerClassFor maps PWG div depth markers to the reviewed classes", () => {
  assert.equal(markerClassFor("1"), "numbered-sense");
  assert.equal(markerClassFor("2"), "lettered-sense");
  assert.equal(markerClassFor("p"), "preverb-section");
  assert.equal(markerClassFor("v"), "cross-reference");
  assert.equal(markerClassFor("9"), "other-div");
  assert.equal(markerClassFor(null), null);
});

test("recordRolesFor keys reviewed records by string <L> id", () => {
  const roles = recordRolesFor("dharma", "pwg");
  assert.deepEqual(roles, { 36241: "target-primary-series", 76490: "same-headword-supplement" });
  assert.equal(recordRolesFor("dharma", "mw"), null);
  assert.equal(DIV_SOURCE_RECORD_ROLES["r2-drift:gam:pwg"][21814], "target-primary-series");
});

test("withCheckpointLabels keeps every row and labels the target series vs supplement", () => {
  const roles = recordRolesFor("dharma", "pwg");
  const primary = withCheckpointLabels(
    { blockIds: ["36241"], markerLabel: "2", markerClass: "lettered-sense" }, roles);
  const supplement = withCheckpointLabels(
    { blockIds: ["76490"], markerLabel: "1", markerClass: "numbered-sense" }, roles);
  const preface = withCheckpointLabels({ blockIds: ["36241"] }, roles);
  const preverb = withCheckpointLabels(
    { blockIds: ["36241"], markerLabel: "p", markerClass: "preverb-section" }, roles);
  const unassigned = withCheckpointLabels({ blockIds: ["99999"], markerLabel: "1", markerClass: "numbered-sense" }, roles);

  assert.equal(primary.sourceRecordRole, "target-primary-series");
  assert.equal(primary.windowLabel, "candidate-sense-marker");
  assert.equal(supplement.sourceRecordRole, "same-headword-supplement");
  assert.equal(supplement.windowLabel, "supplement-marker");
  assert.equal(preface.windowLabel, "preface-or-proxy");
  assert.equal(preverb.windowLabel, "prefixed-or-derived-series");
  assert.equal(unassigned.sourceRecordRole, "unassigned");
});
