# Core dossier

28,524 lemmas attested in at least five of seven Cologne Digital Sanskrit
Lexicon dictionaries (MW, AP, PWG, PWK, WIL, VCP, SKD).

## Files

- `manifest.json` — record count, dictionary list, shard index, assumptions,
  warnings, and sample entries.
- `shards/<id>.json` — entries for one SLP1 initial. Each entry is
  `{l, c, d}`: normalized headword, dictionary count, and per-dictionary
  `[code, records, firstLine, gender]` tuples.
- `.source.json` — provenance: `csl-orig` revision, dataset version, release, and
  SHA-256 of every payload file. The builder updates it when the payload changes.
  Check it with `node scripts/freeze-core-dossier.mjs --check`.

## Provenance and licence

Built by `npm run build-dict-comparison` from `csl-orig` `v02`; `.source.json`
names the exact revision. The dataset is CC BY-NC-SA 3.0, the licence in the
header files of its source dictionaries. Commercial use is not allowed.

Version 1.0.0 (repo release `v0.20.0`) was published as CC BY-SA 4.0. That label
was wrong. Please use version 1.0.1.

## Cite this dataset

- **Version:** dataset 1.0.1, repo release `v0.22.0`
- **DOI (this version):** [10.5281/zenodo.25625191](https://doi.org/10.5281/zenodo.25625191)
- **DOI (concept):** [10.5281/zenodo.21419691](https://doi.org/10.5281/zenodo.21419691)
- **Licence:** CC BY-NC-SA 3.0
- **OntoLex profile:** [docs/ONTOLEX_PROFILE_CORE_DOSSIER.md](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/docs/ONTOLEX_PROFILE_CORE_DOSSIER.md)
- **Data statement:** [docs/DATA_STATEMENT_CORE_DOSSIER.md](https://github.com/sanskrit-lexicon/csl-atlas/blob/main/docs/DATA_STATEMENT_CORE_DOSSIER.md)

## Limits

The dossier carries no senses, definitions, etymology, or citation links. It is
a coverage table, not a dictionary. See the data statement for the full list.
