"""Mechanical pins for repo-level policy rules previously stated in CLAUDE.md."""

from __future__ import annotations

import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONCEPT_DOI = "10.5281/zenodo.21419691"


def test_concept_doi_pinned_in_citation_and_readme() -> None:
    citation = (ROOT / "CITATION.cff").read_text(encoding="utf-8")
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    assert CONCEPT_DOI in citation, f"Concept DOI {CONCEPT_DOI} missing from CITATION.cff"
    assert CONCEPT_DOI in readme, f"Concept DOI {CONCEPT_DOI} missing from README.md"


def test_koshashri_vocable_not_tracked() -> None:
    res = subprocess.run(
        ["git", "ls-files", "data/pd/koshashri_vocable.json"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    assert res.stdout.strip() == "", "data/pd/koshashri_vocable.json must never be committed"


def test_nws_layer_tar_not_tracked() -> None:
    res = subprocess.run(
        ["git", "ls-files", "data/nws_layer/*.tar*"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    assert res.stdout.strip() == "", "data/nws_layer/ lemma tar must never be committed"
