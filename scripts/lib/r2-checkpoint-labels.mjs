// R2 checkpoint labels shared by the generators.
//
// The `div-source-scope` packet was ruled by the human reviewer on 2026-06-12
// (src/data/review/r2-checkpoint-review.json, reviewIds r2-drift:<lemma>:pwg).
// The reviewed record-level roles below are transcribed from the reviewer's
// notes: the primary PWG article is the target sense series, later Nachtrag
// records are same-headword supplements. They are applied by the promotion
// experiment and by the explorer's checkpoint labeling, never inferred.
//
// Label vocabulary: docs/R2_DIV_SOURCE_SCOPE_LABELS.md.
// Preservation rule: human fields in the review overlay are read, never written.

export const DIV_SOURCE_RECORD_ROLES = Object.freeze({
  "r2-drift:gam:pwg": Object.freeze({
    21814: "target-primary-series",
    72578: "same-headword-supplement",
    119742: "same-headword-supplement",
    21815: "separate-homonym"
  }),
  "r2-drift:dharma:pwg": Object.freeze({
    36241: "target-primary-series",
    76490: "same-headword-supplement"
  })
});

/** Record roles for one lemma/dictionary pair, or null when no checkpoint
 *  covers it. Keys are csl-orig <L> ids as strings, as emitted on rows. */
export function recordRolesFor(lemma, dictCode) {
  const roles = DIV_SOURCE_RECORD_ROLES[`r2-drift:${lemma}:${dictCode}`];
  if (!roles) return null;
  return Object.fromEntries(Object.entries(roles).map(([L, role]) => [String(L), role]));
}
