import { describe, expect, it } from "vitest";

import {
  computeAttemptTimelineSummary,
  extractAttemptAnswerText,
  filterHistoryAttempts,
  findPreviousAttemptId,
  formatScoreDelta,
  getAdjacentFilteredAttemptId,
} from "@/lib/attempt-summary";
import type { AnswerAttemptDetail, AnswerAttemptSummary } from "@/lib/types";

function attempt(
  id: string,
  score: number,
  overrides: Partial<AnswerAttemptSummary> = {},
): AnswerAttemptSummary {
  return {
    attempt_id: id,
    created_at: "2026-01-01T00:00:00Z",
    overall_score: score,
    uncapped_score: score,
    rubric_alignment_score: score,
    needs_review: false,
    cap_reason: "",
    next_task_focus: "",
    ...overrides,
  };
}

describe("computeAttemptTimelineSummary", () => {
  it("returns empty summary for no attempts", () => {
    const summary = computeAttemptTimelineSummary([]);
    expect(summary.totalAttempts).toBe(0);
    expect(summary.firstAttemptId).toBeNull();
    expect(summary.latestAttemptId).toBeNull();
    expect(summary.bestAttemptId).toBeNull();
    expect(summary.scoreTrend).toBe("unknown");
    expect(summary.needsReviewCount).toBe(0);
    expect(summary.cappedCount).toBe(0);
  });

  it("identifies first, latest, and best attempt ids", () => {
    const attempts = [
      attempt("attempt_001", 0.4),
      attempt("attempt_002", 0.7),
      attempt("attempt_003", 0.55),
    ];
    const summary = computeAttemptTimelineSummary(attempts);
    expect(summary.firstAttemptId).toBe("attempt_001");
    expect(summary.latestAttemptId).toBe("attempt_003");
    expect(summary.bestAttemptId).toBe("attempt_002");
    expect(summary.firstScore).toBe(0.4);
    expect(summary.latestScore).toBe(0.55);
    expect(summary.bestScore).toBe(0.7);
  });

  it("computes first to latest delta", () => {
    const attempts = [attempt("attempt_001", 0.4), attempt("attempt_002", 0.6)];
    const summary = computeAttemptTimelineSummary(attempts);
    expect(summary.firstToLatestDelta).toBeCloseTo(0.2);
  });

  it("computes selected to latest delta", () => {
    const attempts = [
      attempt("attempt_001", 0.4),
      attempt("attempt_002", 0.7),
      attempt("attempt_003", 0.55),
    ];
    const summary = computeAttemptTimelineSummary(attempts, "attempt_001");
    expect(summary.selectedScore).toBe(0.4);
    expect(summary.selectedToLatestDelta).toBeCloseTo(0.15);
  });

  it("counts needs-review and capped attempts", () => {
    const attempts = [
      attempt("attempt_001", 0.5, { needs_review: true }),
      attempt("attempt_002", 0.6, { cap_reason: "low_grounding" }),
      attempt("attempt_003", 0.7),
    ];
    const summary = computeAttemptTimelineSummary(attempts);
    expect(summary.needsReviewCount).toBe(1);
    expect(summary.cappedCount).toBe(1);
  });

  it("detects improving score trend", () => {
    const attempts = [attempt("attempt_001", 0.4), attempt("attempt_002", 0.8)];
    expect(computeAttemptTimelineSummary(attempts).scoreTrend).toBe("improving");
  });

  it("detects regressing score trend", () => {
    const attempts = [attempt("attempt_001", 0.8), attempt("attempt_002", 0.3)];
    expect(computeAttemptTimelineSummary(attempts).scoreTrend).toBe("regressing");
  });

  it("detects flat score trend within epsilon", () => {
    const attempts = [attempt("attempt_001", 0.5), attempt("attempt_002", 0.502)];
    expect(computeAttemptTimelineSummary(attempts).scoreTrend).toBe("flat");
  });

  it("sets previousAttemptId to attempt before latest", () => {
    const attempts = [
      attempt("attempt_001", 0.4),
      attempt("attempt_002", 0.5),
      attempt("attempt_003", 0.6),
    ];
    expect(computeAttemptTimelineSummary(attempts).previousAttemptId).toBe("attempt_002");
  });
});

describe("findPreviousAttemptId", () => {
  const attempts = [
    attempt("attempt_001", 0.4),
    attempt("attempt_002", 0.5),
    attempt("attempt_003", 0.6),
  ];

  it("returns null for first attempt", () => {
    expect(findPreviousAttemptId(attempts, "attempt_001")).toBeNull();
  });

  it("returns chronological predecessor", () => {
    expect(findPreviousAttemptId(attempts, "attempt_003")).toBe("attempt_002");
  });

  it("returns null for unknown id", () => {
    expect(findPreviousAttemptId(attempts, "attempt_999")).toBeNull();
  });
});

describe("formatScoreDelta", () => {
  it("formats positive and negative deltas", () => {
    expect(formatScoreDelta(0.125)).toBe("+12.5%");
    expect(formatScoreDelta(-0.05)).toBe("-5.0%");
    expect(formatScoreDelta(null)).toBe("—");
  });
});

describe("filterHistoryAttempts", () => {
  const attempts = [
    attempt("attempt_001", 0.5, { needs_review: true }),
    attempt("attempt_002", 0.6, { cap_reason: "low_grounding" }),
    attempt("attempt_003", 0.7),
  ];

  it("filters needs_review", () => {
    expect(filterHistoryAttempts(attempts, "needs_review")).toHaveLength(1);
  });

  it("filters passed", () => {
    expect(filterHistoryAttempts(attempts, "passed")).toHaveLength(2);
  });

  it("filters capped", () => {
    expect(filterHistoryAttempts(attempts, "capped")).toHaveLength(1);
  });
});

describe("getAdjacentFilteredAttemptId", () => {
  const visible = [
    attempt("attempt_001", 0.4),
    attempt("attempt_002", 0.5),
    attempt("attempt_003", 0.6),
  ];

  it("returns null for empty visible list", () => {
    expect(getAdjacentFilteredAttemptId([], "attempt_001", "next")).toBeNull();
  });

  it("moves next chronologically within filtered list", () => {
    expect(getAdjacentFilteredAttemptId(visible, "attempt_001", "next")).toBe("attempt_002");
    expect(getAdjacentFilteredAttemptId(visible, "attempt_003", "next")).toBe("attempt_003");
  });

  it("moves prev chronologically within filtered list", () => {
    expect(getAdjacentFilteredAttemptId(visible, "attempt_003", "prev")).toBe("attempt_002");
    expect(getAdjacentFilteredAttemptId(visible, "attempt_001", "prev")).toBe("attempt_001");
  });
});

describe("extractAttemptAnswerText", () => {
  it("returns trimmed answer text when present", () => {
    const detail = {
      answer_submission: { answer_text: "  learner answer  " },
    } as AnswerAttemptDetail;
    expect(extractAttemptAnswerText(detail)).toBe("learner answer");
  });

  it("returns null for missing or blank text", () => {
    expect(extractAttemptAnswerText(null)).toBeNull();
    expect(
      extractAttemptAnswerText({
        answer_submission: { answer_text: "   " },
      } as AnswerAttemptDetail),
    ).toBeNull();
  });
});
