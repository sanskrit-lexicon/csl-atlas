# Per-dataset licence matrix — what licence each `data/` family may carry, and why

_Created: 24-09-2026 · Last updated: 25-12-2026_

**Applied on 24-12-2026.** Data derived from the Cologne dictionaries follows the licence in
each dictionary's own header file. Before that date this document said CC BY-SA 4.0 for
almost every family. That was wrong, for the reason in the next section. The first version
came from [H5302](https://github.com/gasyoun/Uprava/blob/main/handoffs/H5302-Opus_csl-atlas_dataset-licence-matrix-per-source_23.09.26.md).
The machine-readable form of the table is `licence_for()` in
[`scripts/lib/dataset_meta.py`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/scripts/lib/dataset_meta.py),
and `scripts/validate_dataset_licences.py` checks every data JSON file against it.

## The governing constraint, measured first

1. **The dictionaries state their own licences.** Every dictionary in `csl-orig` has a file
   `v02/<code>/<code>header.xml` with an availability statement. Read on 24-12-2026 at
   `csl-orig` revision `6fc1ae9`:

   | Header says | Dictionaries |
   |---|---|
   | CC BY-NC-SA 3.0 | acc, ae, ap90, ben, bhs, bop, bor, bur, cae, ccs, gra, gst, ieg, inm, krm, mci, md, mw, mw72, mwe, pe, pgn, pui, pw, pwg, sch, shs, skd, snp, stc, vcp, vei, wil, yat |
   | CC BY-NC-SA 3.0 and also CC BY 4.0 | lan |
   | CC BY 4.0 | pwkvn |
   | GNU GPL v3.0 | abch, acph, acsj, armh, lrv, nmmb, nybj |
   | No open licence: the publisher forbids storing or reproducing the text | ap (Apte 1957–59) |
   | Nothing | fri |

   The earlier version relied on the repository-wide `csl-orig/LICENSE` file, which said
   CC BY-SA 4.0. It said so only from 18-06-2026 to
   04-12-2026; now it refers to the headers.
   ShareAlike still applies, now with the NonCommercial condition. Families that combine
   several dictionaries take CC BY-NC-SA 3.0, the strictest open licence among them.
2. **`csl-guides` is CC BY-SA 4.0** (probed: `csl-guides/LICENSE`) — the abbreviations key
   behind [`data/citations/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/citations).
3. **DCS is CC BY-SA 4.0** (probed: `DCS/LICENSE`, "Creative Commons Attribution-ShareAlike
   4.0 International") — not the bare "CC BY" one atlas file records (see defect D1).

CC BY 4.0 is available only for the JSON schemas and the plain edition list, which hold no
dictionary text. Data with no dictionary content (DCS counts, descriptions of printed
books, our own checks) stays CC BY-SA 4.0. Everything else is CC BY-NC-SA 3.0.

Zenodo deposits published before 24-12-2026 say CC BY-SA 4.0. They are not rewritten.
Release v0.22.0 (25-12-2026) is the first one with CC-BY-NC-SA-3.0 in `.zenodo.json` and
`CITATION.cff`.

**Zenodo posture** ([SanskritLexicography `CONTRADICTIONS.md` §17](https://github.com/gasyoun/SanskritLexicography/blob/master/CONTRADICTIONS.md),
ruled by MG 07-09-2026 via [H3961](https://github.com/gasyoun/Uprava/blob/main/handoffs/H3961-Sonnet_SanskritLexicography_zenodo-governance-match-live-archival_02.09.26.md)):
repo-level Zenodo archival is the intended posture, because a GitHub release archive carries
only the *tracked* tree at the tag. That ruling transfers here with one condition worth
stating explicitly: **this repo's tracked tree redistributes no source dictionary text** —
the PD, Harivaṃśa, Mahābhārata and *Indische Sprüche* inputs all live outside it and only
derived numbers are committed. A repo-level deposit is therefore safe *as long as that stays
true*; the moment a source e-text is vendored into `data/`, §17's original worry (sweeping in
content we cannot redistribute) becomes live for csl-atlas too. §17's second half also
applies: a repo-level record does **not** give a dataset its own DOI, so a per-family
citable deposit would still be curated work.

## Coverage today

Applied state (post-[H5303](https://github.com/gasyoun/Uprava/blob/main/handoffs/H5303-OxAlpha_csl-atlas_dataset-licence-field-backfill-validator_23.09.26.md)):
`python scripts/validate_dataset_licences.py` gates this (wired into
`npm run verify`), `python scripts/audit_dataset_licence_keys.py` reports it:

- **194** JSON envelopes under `data/` (excluding `*.source.json` provenance
  sidecars and the one non-envelope top-level array, `data/L0/dim_schema.json`,
  which cannot carry top-level keys).
- **194** declare a top-level `license` key — every envelope, backfilled
  26-10-2026 by `scripts/backfill_dataset_licences.py` (byte-preserving splice, mirrored
  `licenseFields()` from `scripts/lib/dataset-meta.mjs`) with the proposed
  column below; envelopes that land on main after a branch is cut are
  stamped through their own generator (H5303 close-out, 27-10-2026:
  `pd_dcs_residue_status_queue.py` from H7298 re-stamped the same way)
  the value of their family in the table below (relabelled 24-12-2026); `data/etymology-oracle.json` already declared
  at mint time.
- **0** undeclared. The mint-time figure (18 of 172, 21-09-2026) and the
  H5302 figure (21 of 130, 24-09-2026) counted the sidecars differently; the
  same story is now closed — no data JSON is licence-silent.
  CSV/TSV/Newick files do not carry a licence statement (57 further files);
  families added after this matrix (`compound-depth`, `dharmamitra`, `eval`,
  `llm-candidate-lane`, `manifest`, `review`, `abbrev` parts) carry the
  default `CC-BY-NC-SA-3.0`. `stage4_portability` and `stage4b_russian` hold no Cologne
  text and stay CC-BY-SA-4.0.

CSV, TSV and Newick files follow the licence of their family.

## The matrix

Rights basis = what the upstream permits, as probed. Licence = the value a row's
files declare. Flag: 🟢 clean · 🟠 condition attached · 🔴 unresolved conflict.

| # | Family | What it is | Upstream sources | Rights basis inherited | Licence | Flag |
|---|---|---|---|---|---|---|
| 1 | [`data/citations/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/citations) | `<ls>` cross-dictionary citation-frequency graph (edges, nodes, unresolved, filtered) | `csl-orig` v02 `*.txt`; `csl-guides` abbreviations key (both revisions pinned in [`ls_citation_graph.source.json`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/citations/ls_citation_graph.source.json)) | CC BY-NC-SA 3.0 (dictionaries), CC BY-SA 4.0 (`csl-guides`) — adaptation, ShareAlike | **CC BY-NC-SA 3.0** | 🟢 |
| 2 | [`data/dcs/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/dcs) | DCS lemma frequency-band summary (83,239 lemmas) | DCS 2021 snapshot (Oliver Hellwig), via `VisualDCS` | CC BY-SA 4.0 (probed `DCS/LICENSE`) | **CC BY-SA 4.0** | 🟠 D1 |
| 3 | [`data/forensic/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/forensic) | MW-vs-Petersburg descent evidence: citation inventories, concordances, order/omission tests, A50 ledger | `csl-orig`; GRETIL BORI Mahābhārata (via the [`SamudraManthanam`](https://github.com/gasyoun/SamudraManthanam) mirror); Kinjawadekar Harivaṃśa e-text (Chitrashala 1936, volunteer transcription); Cologne `boesp2` *Indische Sprüche* digitization; Argos offline MT for the F6 gloss lane | CC BY-NC-SA 3.0 for the dictionary layer; e-text layers measured-not-redistributed | **CC BY-NC-SA 3.0** | 🟠 E1, E2 |
| 4 | [`data/integrity/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/integrity) | `csl_atlas_review.pin.json` — SHA-256 pin over the review-report store | This repo only (hashes of own artifacts) | Own work | **CC BY-SA 4.0** | 🟢 |
| 5 | [`data/L0/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/L0) | Convention/typology layer: fingerprints, distances, trees, GQD validation, Patel-annotation scaffold and assignments | `csl-orig`; the label taxonomy of Patel 2016 (see [`docs/L0_PATEL_ANNOTATION.md`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/docs/L0_PATEL_ANNOTATION.md)); our own annotation decisions | CC BY-NC-SA 3.0; taxonomy labels are scholarly categories, not copied text | **CC BY-NC-SA 3.0** | 🟠 E3 |
| 6 | [`data/lexico/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/lexico) | Microstructure + kośa layer: profiles, xref lineage, semantic fields, R2 sense data, kośa macrostructure model | `csl-orig`; **AMAR** (Amarakośa `amar.txt`, mirrored locally) | CC BY-NC-SA 3.0 for `csl-orig`; **AMAR's own licence is contradictory across four surfaces** | **CC BY-NC-SA 3.0** ; `abch` and `armh` samples GPL-3.0; `amar` sample CC BY-SA 4.0 *pending E4* | 🔴 E4 |
| 7 | [`data/megastructure/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/megastructure) | Per-dictionary edition/imprint metadata + scan-page inventory (`mw.json`, `skd.json`, `scan_inventory.tsv`) | Title-page OCR of Cologne scan sets; bibliographic facts | Facts + short captions; no scan image is redistributed (filenames only) | **CC BY-SA 4.0** | 🟠 E5 |
| 8 | [`data/metalex/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/metalex) | L8 entry-level scan-link census (which entries resolve to a scan page) | `csl-orig` entry structure + Cologne scan directory listings | CC BY-NC-SA 3.0; link/filename census only | **CC BY-NC-SA 3.0** | 🟠 E5 |
| 9 | [`data/obs/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/obs) | Citation registers, headword collapse/multiplicity, siglum-family candidates | `csl-orig` v02 | CC BY-NC-SA 3.0 — adaptation | **CC BY-NC-SA 3.0** | 🟢 |
| 10 | [`data/parse-rules/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/parse-rules) | Per-dictionary MUDIDI Pass-1 parse-rules (field inventory, abbreviations, entry structure) for 12 dictionaries | `csl-orig` v02 `*.txt`; the *object shape* of the [MUDIDI](https://github.com/DavidSamuell/MUDIDI) benchmark; MDF mapping table from [`csl-standards`](https://github.com/sanskrit-lexicon/csl-standards) | CC BY-NC-SA 3.0 for the extracted content; the borrowed shape is a schema, not data | **CC BY-NC-SA 3.0**; `abch` and `armh` GPL-3.0; `ap` see E8 | 🟠 E6 |
| 11 | [`data/pd/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/pd) | PD × DCS corpus-coverage: siglum inventories, crosswalk, metrics | **Poona Dictionary `pd.txt`** (read from a local `external_src` path, never committed here); DCS 2021/2026 inventories | DCS CC BY-SA 4.0; **PD upstream rights unverified** | **CC BY-SA 4.0** *for the derived measurements* | 🔴 E7 |
| 12 | [`data/schema/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/schema) | JSON Schemas (`kosa-macrostructure`, `megastructure-component`, `review-report`) | Own work — no dictionary content | None inherited | **CC BY 4.0** (or CC0) — the one genuinely clean family | 🟢 |
| 13 | [`data/snapshots/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/snapshots) | Frozen `headwords.json` at 2026-05-07 (reproducibility baseline) | `csl-orig` v02 (counts per dictionary) | CC BY-NC-SA 3.0 — adaptation | **CC BY-NC-SA 3.0** | 🟢 |
| 14 | `data/` root files | [`dictionary_inventory.csv`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/dictionary_inventory.csv), [`dictionary-coverage.json`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/dictionary-coverage.json), [`headwords.json`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/headwords.json), [`etymology-oracle.json`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/etymology-oracle.json), `sanhw1_*` cladistics | `csl-orig` v02 + its `etymology_stats`; `csl-observatory` snapshot `sanhw1.txt`; bibliographic facts for the inventory | CC BY-NC-SA 3.0 for everything derived from dictionary text | **CC BY-NC-SA 3.0**, except `dictionary_inventory.csv` → **CC BY 4.0** (bibliographic facts only) | 🟢 |
| 15 | [`src/data/dicts/core-dossier/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/src/data/dicts/core-dossier) | Released core dossier: 28,524 lemmas × 7 dictionary coverage tuples + first source lines (dataset 1.0.1, repo release v0.22.0; first published as 1.0.0 in v0.20.0, DOI 10.5281/zenodo.23536487) | `csl-orig` v02 `*.txt` revision `cf53a42` (pinned in `.source.json`) | CC BY-NC-SA 3.0 — adaptation, ShareAlike | **CC BY-NC-SA 3.0** (declared in `.source.json`; the v0.20.0 deposit wrongly says CC BY-SA 4.0) | 🟢 |

Every family under `data/` is covered: 13 directories plus the root file group.
Row 15 covers the released `src/data/dicts/core-dossier/` payload, which sits
outside `data/` and is the first dataset shipped with an explicit licence
declaration in its provenance sidecar.

## Exceptions, in the order they should be resolved

### 🔴 E4 — AMAR's licence is stated four ways, and one of them is copyleft software

Probed 24-09-2026 in the local `sanskrit-lexicon/AMAR` clone (remote confirmed via
`git remote -v`):

| Surface | Value |
|---|---|
| `AMAR/LICENSE` (339 lines) | **GNU General Public License, Version 2, June 1991** |
| `AMAR/README.md` licence row | CC-BY-SA-4.0 |
| `AMAR/CITATION.cff` | CC-BY-SA-4.0 |
| This repo's [`data/lexico/kosa_model_measures.json`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/lexico/kosa_model_measures.json) `sources.AMAR.licence` | **GPL-3.0** |

Three distinct values across four surfaces, and the atlas records a fourth reading (GPL-3.0)
that matches none of them. The same sidecar block also names the upstream
`sanskrit-kosha/kosha`, while the clone's actual remote is `sanskrit-lexicon/AMAR`.

The GPL-3.0 reading has already propagated beyond the sidecar: it appears in published prose
in [`docs/articles/paper_kosha_macrostructure.md`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/docs/articles/paper_kosha_macrostructure.md),
on the reader-facing page [`src/paper/kosa-macrostructure.md`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/src/paper/kosa-macrostructure.md),
and in [`docs/EMBEDDING_RETRIEVAL_LANE_PLAN.md`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/docs/EMBEDDING_RETRIEVAL_LANE_PLAN.md).
Whatever E4 resolves to, those three surfaces are part of the fix.

Why it matters here: `kosa_model_measures.json` and `kosa_model_amar_sample.json` declare
themselves Creative Commons data while recording a **GPL** source. You cannot relicense GPL
material under a Creative Commons licence. If the GPL reading is the true one, the AMAR-derived rows in family 6 are
mislabelled today.

Mitigating fact, not a resolution: what the atlas extracts from `amar.txt` is *structural
measurement* (varga counts, grouping model, gender marking), not verse text, and a
measurement over a work is not a derivative of the software licence attached to its
repository. That argument is strong enough to keep shipping and weak enough that it should
be written down rather than assumed.

**What a human should decide:** ask the AMAR maintainers which file is authoritative (the
GPLv2 `LICENSE` blob or the CC-BY-SA-4.0 README/CITATION), then either correct the atlas
sidecar to the ruled value or carve the AMAR-derived measures out of the Creative Commons
declaration. Until then family 6's proposed licence is *pending*, not settled.

### 🟢 E8 — the Apte text is out of copyright (settled 25-12-2026)

`v02/ap/apheader.xml` says: "No part of this publication may be stored, transmitted,
retransmitted, lent, or reproduced in any form or medium without the permission of Prasad
Prakashan." It names two copyrights: Prasad Prakashan, 1957–1959, and The Sanskrit Library and
Thomas Malten, 2014. It grants no open licence.

**Ruling, 25-12-2026:** the 1957–59 dictionary was under copyright before and is out of
copyright now. The nine-entry sample stays. Dates behind the ruling, for India (60 years after
the year of the last author's death):

| Person | Role | Died |
|---|---|---|
| V. S. Apte | author | 1892 |
| C. G. Karve | editor | [16-12-1960](https://mymahanagar.com/editorial/marathi-lexicographer-and-writer-chintamani-ganesh-karve/845989) |
| P. K. Gode | editor | [1961](https://www.oeaw.ac.at/resources/Record/990003104720504498) |

The last term ended on 31-12-2021. Karve's date comes from the Marathi press, which does not
name the Apte dictionary; that this is the same person is our reading.

Two limits remain:

1. Other countries count differently. The United States can protect a foreign book of 1957–59
   for 95 years from publication.
2. The 2014 line claims the digital file, not Apte's text. This repo has no licence from its
   holders, so it does not label the dictionary text as Creative Commons.

What this repo publishes from `ap.txt`:

1. [`data/tei_dts/`](https://github.com/sanskrit-lexicon/csl-atlas/tree/main/data/tei_dts): the
   text of nine entries from page 1. CC BY-SA 4.0 covers only the TEI and DTS markup made here.
2. [`data/parse-rules/ap.json`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/parse-rules/ap.json):
   tag counts and abbreviations.
3. Comparison tables that include `ap` headwords and counts.

### 🟠 E9 — DCS data joined with Cologne data

Some families join DCS data (CC BY-SA 4.0) with Cologne data (CC BY-NC-SA 3.0): `pwg_dcs`,
`triangulation_stage3`, the learner index and the ghost-stock list. The two licences do not
allow one common licence for a combined adaptation. These files declare the stricter one.

### 🟠 E10 — hashes in finished run records

The relabelling changed only licence lines, but it changed the files' SHA-256. Pins that a test
or builder checks were updated. Finished records keep the hash of the file they really read:

| File | SHA-256 in the record | SHA-256 since 24-12-2026 |
|---|---|---|
| `src/data/citations/citation_canon.json` (read by the A50 ledger, F12) | `3e8da588161c1b420fd3a0757bc2e26d6ff0177528a49690a9ac575018c4e77d` | `320e9d140f1dacb38d217b5cfff1d598acbf3c7ee15bbd8907d7e71d465adf0a` |
| `data/lexico/h4_semantic_field_review_packet.json` (source of the blind packet) | `fadda7b52a9f766905ed5260597af753a0c2b1d4f757636f817446757c8c7583` | `5ac9d177dfb5797dafab09d52f1befcb46766a57f73f500f73b1c3b8fc68fdd9` |
| `data/review/pool_blind/h4_semantic_field_89rows_blind_2026-11-18.json` (read by the second annotator) | `450e70b6d92a82bfb90c1f4e546e7d9088ce8b353ed54ecd94ac23c5a25dcd55` | `2ebb299ed53d64a91201b971c0847f94869dd267c15785b6b27e0004e4d2b773` |

### 🔴 E7 — the Poona Dictionary source has no verified rights statement

[`scripts/pd_extract_sigla.py`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/scripts/pd_extract_sigla.py)
reads `pd.txt` from a local `SanskritSpellCheck/external_src/pd/` path via the `PD_TXT`
environment variable. That file is **not** in this repo and not in `csl-orig`'s v02 tree; no
licence statement accompanies it here. The *Sanskrit Dictionary on Historical Principles*
(Deccan College, Poona) is a 20th-century work still plausibly in copyright.

What we actually ship is derived: siglum frequency counts, a 118-row text crosswalk, four
headline metrics, and three sample *contexts* per siglum in
[`pd_siglum_raw.tsv`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/pd/pd_siglum_raw.tsv).
The counts and the crosswalk are facts about the work. **The sample contexts are short
excerpts of it** — that is the only place in `data/` where source text from a
rights-unverified work is committed, and it is the one line item worth checking before any
dataset release of family 11.

Per the org's standing policy, rights *uncertainty* is not a stop
([STANDING_POLICY_RIGHTS_UNCERTAINTY_IS_NOT_A_STOP_2026.md](https://github.com/gasyoun/Uprava/blob/main/docs/STANDING_POLICY_RIGHTS_UNCERTAINTY_IS_NOT_A_STOP_2026.md)):
record the known facts and proceed. This row does exactly that. **What a human should
decide:** whether the three-context excerpt column stays as-is, gets truncated, or is
dropped from any citable release of family 11.

### 🟠 E1 — e-texts are measured, never redistributed (family 3)

The Harivaṃśa work already states its own rule and follows it:
[`harivamsa_vulgate_concordance.csv`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/forensic/harivamsa_vulgate_concordance.csv)
is 15,364 rows of **numbers only, no verse text — explicitly for rights reasons**
([census §"Rights"](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/forensic/HARIVAMSA_CITATION_RESOLUTION_CENSUS.md)).
The same holds for the GRETIL BORI Mahābhārata lane (offsets, presence flags, resolution
verdicts) and for `boesp2` (verdict rows, not *Sprüche* text). **The condition on family 3's
licence is therefore behavioural, not legal: it holds only while no future forensic
script commits verse text.** Any new `data/forensic/` artifact that would carry source
verses needs a rights check before it lands.

### 🟠 E2 — the F6 gloss lane is machine-translation output (family 3)

[`f6_gloss_translation.csv`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/forensic/f6_gloss_translation.csv)
holds PWG German glosses translated offline with Argos (`f6_report.json` `method`). The input
is CC BY-NC-SA 3.0 Cologne text; the MT step is a mechanical transformation and adds no new
upstream rights holder. Worth a one-line provenance note in the file, no licence change.

### 🟠 E3 — Patel 2016 supplies labels, not data (family 5)

`data/L0/patel2016_assignments.csv` and its scaffold use the *taxonomy labels* of a published
paper; the assignments themselves are our own coding, with the discriminating evidence
carried in `patel_evidence.json`. Category names are not protectable expression, so no
licence condition follows — but the attribution belongs in the file, and today it lives only
in [`docs/L0_PATEL_ANNOTATION.md`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/docs/L0_PATEL_ANNOTATION.md).

### 🟠 E5 — scan metadata rides on images we do not own (families 7, 8)

`scan_inventory.tsv` and the L8 census carry scan-page **filenames, refs and short captions**
from the Cologne scan sets, plus title-page OCR in `mw.json`/`skd.json`. No image bytes are
committed, and short bibliographic captions are facts. The condition: if a future page ever
embeds or mirrors the scan images themselves, that is a different rights question from this
metadata and needs Cologne's terms checked first.

### 🟠 E6 — MUDIDI contributes a schema shape (family 10)

`data/parse-rules/*.json` emit `schema: mudidi-parse-rules/0.1`, a shape borrowed from the
[MUDIDI](https://github.com/DavidSamuell/MUDIDI) benchmark; all the *content* is extracted
from `csl-orig`. A schema shape is an interface, not licensed data. If the parse-rules are
ever contributed *back* to MUDIDI as a Sanskrit subset (an explicit option in
[`data/parse-rules/README.md`](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/data/parse-rules/README.md)),
MUDIDI's own licence becomes the governing question for that contribution — not for what we
publish here.

## Metadata defects found while building the matrix

These are wrong *statements*, independent of the licensing decisions above.

- **D1 — `data/dcs/dcs_lemma_summary.json` records DCS as "CC BY".** DCS ships **CC BY-SA
  4.0** (`DCS/LICENSE`, probed 24-09-2026). The `bandingRule` string understates the
  upstream's ShareAlike condition. One-word fix, but it is the string a downstream consumer
  would read.
- **D2 — the AMAR source block in `data/lexico/kosa_model_*.json` names the wrong upstream**
  (`sanskrit-kosha/kosha` vs the clone's real remote `sanskrit-lexicon/AMAR`) **and a licence
  value (GPL-3.0) that appears on none of AMAR's four surfaces.** See E4.
- **D3 — 109 of 130 data JSON files, and all 57 CSV/TSV/Newick files, carry no licence
  statement.** The repo `LICENSE` covers them; a single downloaded file does not say so.

## Still open

1. Fix D1 and D2; both are factual corrections.
2. E4: ask the AMAR maintainers which licence is right.
3. E7: decide about the excerpt column before any release of family 11.

## Reproduce

```sh
python scripts/audit_dataset_licence_keys.py
```

Prints the file count, every file that declares a licence key with its value, and the
undeclared count per family — the three numbers in § Coverage today.

_Гасунс_
