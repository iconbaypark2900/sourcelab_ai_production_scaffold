import { describe, expect, it } from "vitest";

import {
  buildBatchResearchMatrixRows,
  buildResearchMatrixExportMarkdown,
  buildResearchOverviewMetrics,
  computeLessonQualityLabel,
  computeResearchVerdict,
  computeSourceCoverageLabels,
  generateResearchGaps,
  getResearchMatrixRowLabels,
  groupClaimsByValidationStatus,
  orderResearchActions,
  researchVerdictText,
} from "@/lib/research-validation";
import type {
  AtomicClaim,
  GeneratedLessonPackage,
  RunComparisonResponse,
  RunSummary,
  VerificationReport,
} from "@/lib/types";
import type { ResearchValidationInput } from "@/lib/research-validation";

function baseRun(overrides: Partial<RunSummary> = {}): RunSummary {
  return {
    run_id: "run-a",
    run_dir: "artifacts/runs/run-a",
    topic: "Post-quantum migration",
    created_at: "2026-06-21T00:00:00Z",
    harness_passed: true,
    proof_bundle_status: "PASS",
    answer_score: null,
    has_answer: false,
    rubric_alignment_score: null,
    uncapped_score: null,
    overall_score: null,
    cap_reason: "",
    needs_review: false,
    human_review_reason: "",
    source_grounding_score: null,
    concept_overlap_grounding_score: null,
    citation_resolution_rate: 0.8,
    unsupported_high_risk_claims: 0,
    human_review_count: 0,
    artifact_count: 12,
    next_task_focus: "",
    ...overrides,
  };
}

function baseInput(overrides: Partial<ResearchValidationInput> = {}): ResearchValidationInput {
  return {
    run: baseRun(),
    chunks: [
      {
        chunk_id: "src::chunk-000",
        source_id: "src",
        title: "Source",
        score: 0.9,
        trust_tier: "B",
        text_preview: "preview",
      },
      {
        chunk_id: "src2::chunk-000",
        source_id: "src2",
        title: "Source 2",
        score: 0.8,
        trust_tier: "A",
        text_preview: "preview 2",
      },
      {
        chunk_id: "src3::chunk-000",
        source_id: "src3",
        title: "Source 3",
        score: 0.7,
        trust_tier: "B",
        text_preview: "preview 3",
      },
    ],
    atomicClaims: [],
    claimMap: [],
    evidence: [],
    citation: {
      total_claims: 10,
      supported_claims: 8,
      unsupported_claims: 1,
      uncertain_claims: 1,
      conflicting_claims: 0,
      resolution_rate: 0.8,
      unsupported_high_risk: 0,
      needs_review: 0,
      has_blocking_issues: false,
    },
    verification: null,
    humanReviewQueue: null,
    lessonPackage: {
      topic: "Post-quantum migration",
      scenario: { title: "Scenario", context: "Context" },
      lesson: {
        learning_objectives: ["Objective"],
        task_instructions: "Write a plan",
      },
      rubric: { criteria: [] },
      answer_key: { sample: "answer" },
      source_ids: ["src", "src2", "src3"],
    },
    learning: null,
    diagnostics: null,
    ...overrides,
  };
}

describe("computeResearchVerdict", () => {
  it("returns ready_to_study when support and citation thresholds met", () => {
    const verdict = computeResearchVerdict(baseInput());
    expect(verdict).toBe("ready_to_study");
    expect(researchVerdictText(verdict)).toBe("Ready to study");
  });

  it("returns needs_claim_review when blocking claim issues exist", () => {
    const verdict = computeResearchVerdict(
      baseInput({
        citation: {
          total_claims: 10,
          supported_claims: 4,
          unsupported_claims: 5,
          uncertain_claims: 1,
          conflicting_claims: 1,
          resolution_rate: 0.4,
          unsupported_high_risk: 2,
          needs_review: 3,
          has_blocking_issues: true,
        },
      }),
    );
    expect(verdict).toBe("needs_claim_review");
  });

  it("returns insufficient_evidence when retrieval is empty", () => {
    const verdict = computeResearchVerdict(
      baseInput({
        chunks: [],
        citation: null,
        lessonPackage: null,
      }),
    );
    expect(verdict).toBe("insufficient_evidence");
  });
});

describe("computeSourceCoverageLabels", () => {
  it("labels strong coverage for diverse high-trust chunks", () => {
    const labels = computeSourceCoverageLabels(baseInput());
    expect(labels.some((label) => label.key === "strong")).toBe(true);
  });

  it("labels single-source and thin coverage", () => {
    const labels = computeSourceCoverageLabels(
      baseInput({
        chunks: [
          {
            chunk_id: "only::chunk-000",
            source_id: "only",
            title: "Only",
            score: 0.5,
            trust_tier: "D",
            text_preview: "preview",
          },
        ],
      }),
    );
    expect(labels.map((label) => label.key)).toEqual(
      expect.arrayContaining(["single_source", "thin", "low_trust"]),
    );
  });
});

describe("groupClaimsByValidationStatus", () => {
  it("groups verification claims by support status", () => {
    const verification: VerificationReport = {
      run_id: "run-a",
      timestamp: "2026-06-21",
      topic: "Topic",
      summary: {
        total_claims: 4,
        supported: 1,
        unsupported: 2,
        uncertain: 1,
        conflicting: 0,
        support_rate: 0.25,
        high_risk_unsupported: 0,
        citation_resolution_rate: 0.25,
        human_review_items: 1,
        conflicts_detected: 0,
        release_gate_status: "REVIEW",
      },
      claims: [
        {
          claim_id: "c1",
          claim_text: "Supported claim",
          claim_type: "fact",
          support_status: "supported",
          severity: "low",
          evidence_matches: [{ claim_id: "c1", chunk_id: "x", source_id: "s", trust_tier: "A", overlap_score: 1, phrase_matches: [], match_quality: "strong" }],
          best_match_score: 1,
          requires_human_review: false,
          review_reason: null,
        },
        {
          claim_id: "c2",
          claim_text: "Unsupported claim",
          claim_type: "fact",
          support_status: "unsupported",
          severity: "high",
          evidence_matches: [],
          best_match_score: 0,
          requires_human_review: false,
          review_reason: null,
        },
        {
          claim_id: "c3",
          claim_text: "Uncertain claim",
          claim_type: "fact",
          support_status: "uncertain",
          severity: "medium",
          evidence_matches: [],
          best_match_score: 0.2,
          requires_human_review: true,
          review_reason: "Weak overlap",
        },
        {
          claim_id: "c4",
          claim_text: "Uncited claim",
          claim_type: "fact",
          support_status: "unsupported",
          severity: "low",
          evidence_matches: [],
          best_match_score: 0,
          requires_human_review: false,
          review_reason: null,
        },
      ],
      citation_resolution: baseInput().citation!,
      conflicts: [],
      human_review_items: [],
    };

    const groups = groupClaimsByValidationStatus(baseInput({ verification }));
    expect(groups.supported).toHaveLength(1);
    expect(groups.unsupported).toHaveLength(0);
    expect(groups.uncited).toHaveLength(2);
    expect(groups.needs_review).toHaveLength(1);
  });

  it("falls back to atomic claims when verification is missing", () => {
    const atomicClaims: AtomicClaim[] = [
      {
        claim_id: "a1",
        text: "Claim one",
        claim_type: "fact",
        severity: "low",
        source_id: "src",
        chunk_id: "src::chunk-000",
        trust_tier: "B",
        origin: "lesson",
        confidence: 0.8,
      },
    ];
    const groups = groupClaimsByValidationStatus(
      baseInput({
        verification: null,
        atomicClaims,
        claimMap: [{ claim: "Claim one", support_status: "supported", source_id: "src", chunk_id: "src::chunk-000", trust_tier: "B", severity: "low" }],
      }),
    );
    expect(groups.supported).toHaveLength(1);
  });
});

describe("computeLessonQualityLabel", () => {
  it("detects complete lesson package", () => {
    expect(computeLessonQualityLabel(baseInput().lessonPackage, null)).toBe("complete");
  });

  it("detects missing rubric", () => {
    const pkg: GeneratedLessonPackage = {
      topic: "Topic",
      scenario: { title: "S", context: "C" },
      lesson: { learning_objectives: ["O"], task_instructions: "Do" },
      answer_key: {},
    };
    expect(computeLessonQualityLabel(pkg, null)).toBe("missing_rubric");
  });
});

describe("generateResearchGaps and orderResearchActions", () => {
  it("creates deterministic gaps for thin retrieval and unsupported claims", () => {
    const gaps = generateResearchGaps(
      baseInput({
        chunks: [],
        citation: {
          total_claims: 5,
          supported_claims: 2,
          unsupported_claims: 3,
          uncertain_claims: 0,
          conflicting_claims: 0,
          resolution_rate: 0.4,
          unsupported_high_risk: 0,
          needs_review: 0,
          has_blocking_issues: false,
        },
        verification: {
          run_id: "run-a",
          timestamp: "2026-06-21",
          topic: "Topic",
          summary: {
            total_claims: 5,
            supported: 2,
            unsupported: 3,
            uncertain: 0,
            conflicting: 0,
            support_rate: 0.4,
            high_risk_unsupported: 0,
            citation_resolution_rate: 0.4,
            human_review_items: 0,
            conflicts_detected: 0,
            release_gate_status: "REVIEW",
          },
          claims: [
            {
              claim_id: "u1",
              claim_text: "Unsupported",
              claim_type: "fact",
              support_status: "unsupported",
              severity: "low",
              evidence_matches: [],
              best_match_score: 0,
              requires_human_review: false,
              review_reason: null,
            },
          ],
          citation_resolution: baseInput().citation!,
          conflicts: [],
          human_review_items: [],
        },
      }),
    );
    expect(gaps.some((gap) => gap.id === "thin-retrieval")).toBe(true);
    expect(
      gaps.some((gap) => gap.id === "unsupported-claims" || gap.id === "uncited-claims"),
    ).toBe(true);
    expect(gaps[0]?.suggestedQueries.length).toBeGreaterThan(0);
  });

  it("orders actions by priority", () => {
    const input = baseInput({
      citation: {
        total_claims: 10,
        supported_claims: 4,
        unsupported_claims: 5,
        uncertain_claims: 1,
        conflicting_claims: 1,
        resolution_rate: 0.4,
        unsupported_high_risk: 1,
        needs_review: 2,
        has_blocking_issues: true,
      },
    });
    const actions = orderResearchActions(input, computeResearchVerdict(input));
    expect(actions.length).toBeGreaterThan(0);
    expect(actions[0]?.priority).toBeLessThanOrEqual(actions[actions.length - 1]?.priority ?? 0);
    expect(actions.some((action) => action.anchor.startsWith("#"))).toBe(true);
  });
});

describe("batch research matrix", () => {
  const comparison: RunComparisonResponse = {
    run_ids: ["run-a", "run-b"],
    compared_at: "2026-06-21",
    retrieval_overlap: {
      per_run: [
        { run_id: "run-a", source_ids: ["s1", "s2", "s3"], chunk_ids: ["c1", "c2", "c3"], source_count: 3, chunk_count: 3 },
        { run_id: "run-b", source_ids: ["s1"], chunk_ids: ["c1"], source_count: 1, chunk_count: 1 },
      ],
      pairwise: [],
      all_shared_source_ids: ["s1"],
      all_shared_chunk_ids: ["c1"],
    },
    claim_deltas: {
      per_run: [
        {
          run_id: "run-a",
          total_claims: 10,
          supported_claims: 8,
          unsupported_claims: 1,
          uncertain_claims: 1,
          needs_review: 0,
          unsupported_high_risk: 0,
          citation_resolution_rate: 0.8,
          has_blocking_issues: false,
        },
        {
          run_id: "run-b",
          total_claims: 8,
          supported_claims: 3,
          unsupported_claims: 4,
          uncertain_claims: 1,
          needs_review: 2,
          unsupported_high_risk: 1,
          citation_resolution_rate: 0.45,
          has_blocking_issues: true,
        },
      ],
      pairwise_deltas: [],
    },
    proof_gate_comparison: { per_run: [], all_passed_harness: true, all_passed_proof: true },
    lesson_comparison: {
      per_run: [
        {
          run_id: "run-a",
          topic: "Topic A",
          lesson_format: "architecture_review",
          source_pack: "pqc_v1",
          difficulty: 3,
          retrieval_mode: "hybrid",
          lesson_length_chars: 1200,
          section_count: 4,
        },
        {
          run_id: "run-b",
          topic: "Topic B",
          lesson_format: "architecture_review",
          source_pack: "pqc_v1",
          difficulty: 3,
          retrieval_mode: "hybrid",
          lesson_length_chars: 200,
          section_count: 1,
        },
      ],
    },
    recommendation: "Run A has stronger claim support.",
    artifact_paths: {},
  };

  it("builds matrix rows with support and citation metrics", () => {
    const rows = buildBatchResearchMatrixRows(comparison);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.supportRate).toBeCloseTo(0.8);
    expect(rows[1]?.needsReviewClaims).toBe(2);
  });

  it("labels rows with lesson and claim signals", () => {
    const rows = buildBatchResearchMatrixRows(comparison);
    const labels = getResearchMatrixRowLabels(rows[1]!);
    expect(labels.some((label) => label.key === "needs-review")).toBe(true);
    expect(labels.some((label) => label.text === "Thin scenario")).toBe(true);
  });

  it("exports markdown matrix", () => {
    const md = buildResearchMatrixExportMarkdown(comparison, "batch-1");
    expect(md).toContain("batch-1");
    expect(md).toContain("run-a");
    expect(md).toContain("run-b");
  });
});

describe("buildResearchOverviewMetrics", () => {
  it("aggregates headline metrics", () => {
    const metrics = buildResearchOverviewMetrics(baseInput());
    expect(metrics.sourceCount).toBe(3);
    expect(metrics.totalClaims).toBe(10);
    expect(metrics.lessonQualityLabel).toBe("complete");
  });
});
