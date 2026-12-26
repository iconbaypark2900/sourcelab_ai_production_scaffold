"""What the real claim verifier does with the golden claims.

The golden claim eval checks a list of phrases, not the verifier. These tests
run the verifier itself, on the search results of the claim's own pack.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from sourcelab.evals.pack_scope import build_pack_search
from sourcelab.evals.runner import list_runnable_source_packs
from sourcelab.verification.claim_extractor import _assess_severity, _classify_claim_type
from sourcelab.verification.claim_verifier import ClaimVerifier
from sourcelab.verification.evidence_matcher import match_claim_to_chunks
from sourcelab.verification.schemas import AtomicClaim


@pytest.fixture(scope="module")
def verdicts() -> list[tuple[str, str, str]]:
    """(claim, expected status, status from the verifier) for every golden claim."""
    root = Path.cwd()
    rows = []
    for pack in list_runnable_source_packs(root):
        search, _ = build_pack_search(root, pack)
        path = root / "data" / "source_packs" / pack / "evals" / "claim_gold.json"
        for case in json.loads(path.read_text(encoding="utf-8")):
            text = case["claim"]
            kind = _classify_claim_type(text)
            claim = AtomicClaim(claim_id="c", text=text, claim_type=kind,
                                severity=_assess_severity(text, kind))
            result = ClaimVerifier().verify_claim(
                claim, match_claim_to_chunks(claim, search(text, top_k=5)))
            rows.append((text, case["expected_status"], result.support_status.value))
    return rows


def test_supported_claims_are_found_in_the_sources(verdicts):
    missed = [text for text, expected, got in verdicts
              if expected == "supported" and got != "supported"]
    assert missed == []


@pytest.mark.xfail(strict=True, reason=(
    "Known limit: support is word overlap with a source, so a false claim about "
    "the right topic counts as supported (22 of 24 on 26 December 2026)."))
def test_false_claims_are_not_called_supported(verdicts):
    wrong = [text for text, expected, got in verdicts
             if expected == "unsupported" and got == "supported"]
    assert wrong == []
