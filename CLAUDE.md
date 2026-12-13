# CLAUDE.md

`csl-atlas` is the public **dictionary-evidence** microsite for the Cologne Digital Sanskrit Dictionaries — a static Observable Framework site (no backend, no database, no runtime LLM). Companion to [`sanskrit-lexicon/MWS`](https://github.com/sanskrit-lexicon/MWS).

- Org conventions: [`../CLAUDE.md`](https://github.com/gasyoun/github-spine/blob/main/CLAUDE.md)
- Encodings / Sanskrit traps: [Sanskrit context primer](https://github.com/gasyoun/github-spine/blob/main/SANSKRIT_CONTEXT_PRIMER.md)
- Scope: [`docs/BOUNDARY_RULES.md`](docs/BOUNDARY_RULES.md) (dictionary/edition/headword/citation/comparison only; TEI/RDF → `csl-standards`, DCS → `VisualDCS`, org metrics → `csl-observatory`)
- Danger facts: [Uprava DANGER_FACTS.md](https://github.com/gasyoun/Uprava/blob/main/DANGER_FACTS.md) (org-private) and the generated block of [`AGENTS.md`](AGENTS.md)
- Issues: use the Cologne tooling taxonomy ([`/cologne-issue-runbook`](https://github.com/gasyoun/claude-config/blob/main/commands/cologne-issue-runbook.md))

## Key paths & commands

- `src/` — Observable pages (`.md`), `src/lib/`, generated `src/data/*.json` (gitignored)
- `scripts/` — `build-*.mjs` / `validate-*.mjs` (see `package.json` `scripts`; do not guess names)
- `data/` — raw/intermediate inputs
- `npm run dev` / `npm run build` / `npm test` / `npm run validate-review-reports`
- Forensic data-stage exception (no npm wrapper — invoke directly with `python3`): `scripts/pwg_dcs_join.py`, `scripts/nws_layer_extract.py` + `scripts/nws_layer_join.py`, `scripts/triangulation_stage3_join.py` (each has a `*_check.py` drift gate).

## Irreducible domain hazards & conventions

- **Display Sanskrit in IAST, never raw SLP1** on human-facing pages (`slp1ToIast` in [`src/lib/lookup-normalize.js`](src/lib/lookup-normalize.js)); keep SLP1 only as a muted secondary / search key.
- **Every table or list gets a CSV download** via [`src/lib/csv-download.js`](src/lib/csv-download.js).
- **Source links must open the exact line** via [`/tools/source`](src/tools/source.md) and [`sourceLineToIast` / `sourceTextToIast`](src/lib/source-iast.js).
- **`csl-orig`** — never commit or push dictionary source there.
- **Private / local-only inputs**: `data/pd/koshashri_vocable.json` (KoshaSHRI, all rights reserved) and the `data/nws_layer/` lemma tar (H5939) must never be committed. The retracted 82.7 % NWS figure is structurally barred.
- **Hand-derived test pins**: `tests/forensic/test_quotation_units.py` holds hand-derived expectations — never regenerate those pins from the script they check.
- **Pre-registered grids / denominators**: `data/triangulation_stage3/` (`grid_preregistration.md`) is never retuned; `data/pwg_dcs/` denominators stay pinned and strata are never pooled.
- **Sync rules**:
  - Changing label sets (`R2_CHECKPOINT_LABEL_TAXONOMY*`, `H4_*LABEL*`, `XREF_SHARED_CORE_LABEL_TAXONOMY*`) or packet row counts must update [`docs/REVIEW_POOL_STUDENT_GUIDE.ru.md`](docs/REVIEW_POOL_STUDENT_GUIDE.ru.md) in the same PR (H5310).
  - Changing [`scripts/lib/xref-normalize.mjs`](scripts/lib/xref-normalize.mjs) or `normalize()` in `scripts/lexico/m6_xref_lineage.py` must update the twin and `test/xref-normalize.test.mjs` in the same PR (H5408).
  - Changing `data/citations/ls_citation_*.tsv` or `CANON_ALIAS` must regenerate downstream `build-citation-canon`, `build-tradition-tags`, `f12_a50_claim_ledger.py` + `f12_a50_topology_arms.mjs`, `build-four-axis-independence`, and A50 figures in the same PR (H5407).

_Dr. Mārcis Gasūns_
