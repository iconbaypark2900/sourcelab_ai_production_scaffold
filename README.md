# SourceLab AI — Production Scaffold

**A source-grounded adaptive technical lab generator.** It turns trusted sources into
technical lessons, checks each claim for word overlap with those sources, scores learner
answers against a visible rubric, and adapts what comes next.

The project is deliberately modest about what it guarantees:

> SourceLab does **not** claim perfect correctness. It generates adaptive technical
> lessons from approved sources, verifies citation grounding, scores answers with
> visible rubrics, and records what it did — so the output can be checked rather
> than trusted.

That framing is the point. The engineering effort goes into making the system's
claims *falsifiable*: grounding verification, golden evaluations, strict release
gates, SBOMs and build attestation.

## Known limit: what "supported" means here

The verifier marks a claim as supported when enough of its **words** appear in an
approved source. It does not understand the sentence. A false claim about the right
topic therefore passes:

| Golden claims, 26 December 2026 | Marked "supported" |
|---|---|
| 70 claims the sources support | 70 |
| 24 claims that are false or extreme | **22** |

"Hallucinations never happen when using retrieval" is one of the 22. The golden claim
eval does not show this, because it checks a list of known phrases and not the verifier.
[`tests/unit/test_claim_verifier_gold.py`](sourcelab_ai_production/tests/unit/test_claim_verifier_gold.py)
runs the verifier itself and records the limit as an expected failure, so the day it is
fixed the test will say so.

Until then, read a citation as "this source is about the same thing", not as proof.

## Where things are

The implementation lives in [`sourcelab_ai_production/`](sourcelab_ai_production/) —
start with its [README](sourcelab_ai_production/README.md) for the full command
reference and quickstart.

| Path | What it holds |
|---|---|
| `sourcelab_ai_production/apps/web` | Run Studio — the Next.js front end |
| `sourcelab_ai_production/data/source_packs` | Curated source packs (e.g. NIST PQC) |
| `sourcelab_ai_production/docs/adr` | Architecture decision records |
| `sourcelab_ai_production/configs` | Trust tiers and local app configuration |

## Quickstart

```bash
cd sourcelab_ai_production
python3 -m venv .venv && source .venv/bin/activate
pip install -e .
sourcelab init-local
sourcelab local-demo
```

## Release discipline

Local v1.0 GA ships with a strict verification path rather than a version number alone:

```bash
sourcelab evals run --pack pqc_v1     # 45 golden cases
sourcelab verify-release --strict     # release gate
sourcelab release sbom                # dependency inventory
sourcelab release attest              # build attestation
```

## Standards

[docs/STANDARDS.md](docs/STANDARDS.md) lists the published standards the code follows,
and what is not enforced yet. [CONTRIBUTING.md](CONTRIBUTING.md) has the commands to run.

## License

Apache-2.0 — see [LICENSE](LICENSE).
