import { describe, expect, it } from "vitest";

import {
  attemptMatchesSearchQuery,
  countAttemptsWithNotes,
  countVisibleNotes,
  filterHistoryAttemptsWithNotes,
  getVisibleHistoryAttempts,
} from "@/lib/attempt-filters";
import type { AnswerAttemptSummary } from "@/lib/types";

function attempt(
  id: string,
  overrides: Partial<AnswerAttemptSummary> = {},
): AnswerAttemptSummary {
  return {
    attempt_id: id,
    created_at: "2026-01-01T00:00:00Z",
    overall_score: 0.5,
    uncapped_score: 0.5,
    rubric_alignment_score: 0.5,
    needs_review: false,
    cap_reason: "",
    next_task_focus: "",
    ...overrides,
  };
}

describe("attemptMatchesSearchQuery", () => {
  const ctx = {
    getNote: (id: string) => (id === "attempt_001" ? "check grounding evidence" : ""),
  };

  it("matches empty query for all attempts", () => {
    expect(attemptMatchesSearchQuery(attempt("attempt_001"), "", ctx)).toBe(true);
    expect(attemptMatchesSearchQuery(attempt("attempt_001"), "   ", ctx)).toBe(true);
  });

  it("matches attempt id case-insensitively", () => {
    expect(attemptMatchesSearchQuery(attempt("attempt_001"), "ATTEMPT_001", ctx)).toBe(true);
  });

  it("matches cap reason and next task focus", () => {
    expect(
      attemptMatchesSearchQuery(
        attempt("attempt_002", { cap_reason: "low_grounding" }),
        "grounding",
        ctx,
      ),
    ).toBe(true);
    expect(
      attemptMatchesSearchQuery(
        attempt("attempt_003", { next_task_focus: "Improve citations" }),
        "citations",
        ctx,
      ),
    ).toBe(true);
  });

  it("matches note text via getNote", () => {
    expect(attemptMatchesSearchQuery(attempt("attempt_001"), "grounding", ctx)).toBe(true);
    expect(attemptMatchesSearchQuery(attempt("attempt_002"), "grounding", ctx)).toBe(false);
  });
});

describe("filterHistoryAttemptsWithNotes", () => {
  const attempts = [
    attempt("attempt_001"),
    attempt("attempt_002"),
    attempt("attempt_003"),
  ];
  const hasNote = (id: string) => id === "attempt_001" || id === "attempt_003";

  it("filters has_notes", () => {
    const result = filterHistoryAttemptsWithNotes(attempts, "has_notes", hasNote);
    expect(result.map((a) => a.attempt_id)).toEqual(["attempt_001", "attempt_003"]);
  });

  it("filters no_notes", () => {
    const result = filterHistoryAttemptsWithNotes(attempts, "no_notes", hasNote);
    expect(result.map((a) => a.attempt_id)).toEqual(["attempt_002"]);
  });
});

describe("getVisibleHistoryAttempts", () => {
  const attempts = [
    attempt("attempt_001", { needs_review: true }),
    attempt("attempt_002", { cap_reason: "low_grounding" }),
    attempt("attempt_003", { next_task_focus: "Improve citations" }),
  ];
  const ctx = {
    getNote: (id: string) => (id === "attempt_001" ? "review this cap" : ""),
    hasNote: (id: string) => id === "attempt_001",
  };

  it("combines filter and search", () => {
    const visible = getVisibleHistoryAttempts(attempts, "needs_review", "review", ctx);
    expect(visible.map((a) => a.attempt_id)).toEqual(["attempt_001"]);
  });

  it("returns filtered list when search is empty", () => {
    const visible = getVisibleHistoryAttempts(attempts, "capped", "", ctx);
    expect(visible.map((a) => a.attempt_id)).toEqual(["attempt_002"]);
  });
});

describe("countAttemptsWithNotes", () => {
  it("counts notes across all attempts", () => {
    const attempts = [attempt("attempt_001"), attempt("attempt_002")];
    const hasNote = (id: string) => id === "attempt_001";
    expect(countAttemptsWithNotes(attempts, hasNote)).toBe(1);
  });
});

describe("countVisibleNotes", () => {
  it("counts notes among visible attempts only", () => {
    const visible = [attempt("attempt_001"), attempt("attempt_002")];
    const hasNote = (id: string) => id === "attempt_001" || id === "attempt_002";
    expect(countVisibleNotes(visible, hasNote)).toBe(2);
    expect(countVisibleNotes([attempt("attempt_003")], hasNote)).toBe(0);
  });
});
