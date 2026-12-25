_Created: 19-10-2026 · Last updated: 25-12-2026_

# Release record — csl-atlas core dossier

## Version 1.0.1 / repo v0.22.0 (25-12-2026)

This version replaces 1.0.0.

| Item | Value |
|---|---|
| Release tag | [`v0.22.0`](https://github.com/sanskrit-lexicon/csl-atlas/releases/tag/v0.22.0) |
| csl-orig revision | `cf53a4240ac83c8f7dfd275533ebd0a0639e6b57` |
| Records | 28,524 lemmas, the same as in 1.0.0 |
| Licence | CC BY-NC-SA 3.0, from the dictionary headers |
| Payload tree SHA-256 | `dc066c8a93cb50d6cccecadf1d5e0414379df8f78fc66159875d273a7a379a11` |
| Version DOI | [`10.5281/zenodo.25625191`](https://doi.org/10.5281/zenodo.25625191) |

What changed:

1. **Licence.** 1.0.0 said CC BY-SA 4.0. The dictionary headers say CC BY-NC-SA 3.0.
2. **Source lines.** The AP line number changed in 10,477 entries, because lines moved in
   `ap.txt`. Nothing else in the entries changed.
3. **Provenance file.** The monthly refresh of 08-11-2026 deleted `.source.json` and the
   dataset `README.md`, so releases v0.21.7 and v0.21.8 have neither. Both are back, the
   builder keeps them, and a test compares the hashes.

A rebuild from the `csl-orig` revision above gives the committed files byte for byte.
Check the hashes with `node scripts/freeze-core-dossier.mjs --check`.

Checked on 25-12-2026 without logging in: the [Zenodo record](https://zenodo.org/records/25625191)
shows CC BY-NC-SA 3.0, the concept DOI opens it, and all 1,705 files in its archive are the
same as in the tagged commit [`88b2637`](https://github.com/sanskrit-lexicon/csl-atlas/commit/88b2637e39064ed031d9aeecf8658f4f5a736dd0).

## Version 1.0.0 / repo v0.20.0

The rest of this page is the record of the first release. Its licence line is wrong; see above.

Status: **PUBLISHED.** This note records what the release contains, its DOI, and
how to verify it from the frozen data.

### What is frozen

| Item | Value |
|---|---|
| Dataset | `src/data/dicts/core-dossier/` |
| Dataset version | 1.0.0 |
| Release tag | [`v0.20.0`](https://github.com/sanskrit-lexicon/csl-atlas/releases/tag/v0.20.0) |
| Frozen data revision | [`12bd3d1`](https://github.com/sanskrit-lexicon/csl-atlas/commit/12bd3d1c7e698d9c508267ceac4ac2b834db1f88) |
| csl-orig revision | `f4c08c578b330e2379e38f54d3a541f1564b8eee` |
| Records | 28,524 lemmas |
| Provenance sidecar | `src/data/dicts/core-dossier/.source.json` |
| Payload tree SHA-256 | `5d88357ed16fb27f15a580e904bdd910d457d13d3a1e953788743dc2d5d9aa80` |
| Licence | published as CC BY-SA 4.0 (wrong) |

### Release payload

- `docs/ONTOLEX_PROFILE_CORE_DOSSIER.md` — field mapping, worked `iti` example,
  no-equivalent list.
- `docs/DATA_STATEMENT_CORE_DOSSIER.md` — motivation, provenance, licence,
  limitations, maintenance, review split.
- `src/data/dicts/core-dossier/.source.json` — input/output hashes and pinned
  revisions.
- `src/data/dicts/core-dossier/README.md` — dataset-level citation block.
- `README.md` and `src/index.md` — "Cite this dataset" blocks.
- `CITATION.cff` and `.zenodo.json` — version `0.20.0`.
- `docs/DATASET_LICENCE_MATRIX.md` — core-dossier row.
- `csl-standards` issue [#165](https://github.com/sanskrit-lexicon/csl-standards/issues/165)
  — pointer naming the normative exporter owner.

### DOI

| DOI | Value | Check |
|---|---|---|
| Version (v0.20.0) | [`10.5281/zenodo.23536487`](https://doi.org/10.5281/zenodo.23536487) | `curl -I` returned HTTP/2 302 (2026-10-21) |
| Concept (all versions) | [`10.5281/zenodo.21419691`](https://doi.org/10.5281/zenodo.21419691) | `curl -I` returned HTTP/2 302 (2026-10-21) |

Zenodo record: <https://zenodo.org/records/23536487> — version `0.20.0`,
published 2026-10-21, licence `cc-by-sa-4.0`, archive
`sanskrit-lexicon/csl-atlas-v0.20.0.zip`.

The version DOI above was minted by Zenodo when the `v0.20.0` GitHub release
was published. Do not mint DOIs manually and do not tag non-merged commits.

### Verification before citing

1. `curl -I https://doi.org/10.5281/zenodo.23536487` returns 200/302.
2. `git show 12bd3d1 -- src/data/dicts/core-dossier/manifest.json` confirms the
   frozen data revision.
3. Recompute `.source.json` hashes with the commands in the profile §8.
4. Open `docs/ONTOLEX_PROFILE_CORE_DOSSIER.md` §7 and confirm the `iti` tuple
   matches `shards/69.json` exactly.
5. Confirm the profile names the no-equivalent fields (sense text, coverage
   count, record count, composite grammar tokens, source-line citation,
   transliteration, entry identity).

### Risks

- The dataset has no sense rows; an exporter must not fabricate
  `ontolex:Sense` from it. The profile makes this explicit.
- `package.json` version is `0.18.0`, while release tags are `0.19.x` and this
  release is `0.20.0`. The release metadata is tag-driven; bumping
  `package.json` is out of H7102 scope.
