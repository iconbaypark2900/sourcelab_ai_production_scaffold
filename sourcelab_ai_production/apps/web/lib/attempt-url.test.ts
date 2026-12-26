import { describe, expect, it } from "vitest";

import { computeAttemptTimelineSummary } from "@/lib/attempt-summary";
import {
  buildAttemptQuery,
  buildWorkspaceDeepLink,
  clearAttemptQuery,
  comparePresetForQuickAction,
  deriveComparePairFromPreset,
  parseAttemptQuery,
  resolveAttemptsTabFromQuery,
  resolveHistoryFilterFromQuery,
  resolveHistorySearchFromQuery,
} from "@/lib/attempt-url";

describe("parseAttemptQuery", () => {
  it("parses attempt, from, to, tab, filter, q, and preset params", () => {
    const params = new URLSearchParams(
      "attempt=a1&from=a2&to=a3&tab=history&filter=has_notes&q=grounding&preset=first_latest&foo=bar",
    );
    expect(parseAttemptQuery(params)).toEqual({
      attemptId: "a1",
      fromAttemptId: "a2",
      toAttemptId: "a3",
      tab: "history",
      filter: "has_notes",
      query: "grounding",
      preset: "first_latest",
    });
  });

  it("returns null for missing params", () => {
    expect(parseAttemptQuery(new URLSearchParams())).toEqual({
      attemptId: null,
      fromAttemptId: null,
      toAttemptId: null,
      tab: null,
      filter: null,
      query: null,
      preset: null,
    });
  });

  it("ignores invalid tab, filter, preset, and empty q values", () => {
    const params = new URLSearchParams("tab=invalid&filter=unknown&preset=bad&q=%20%20");
    expect(parseAttemptQuery(params)).toEqual({
      attemptId: null,
      fromAttemptId: null,
      toAttemptId: null,
      tab: null,
      filter: null,
      query: null,
      preset: null,
    });
  });
});

describe("resolveAttemptsTabFromQuery", () => {
  it("uses explicit tab when valid", () => {
    expect(
      resolveAttemptsTabFromQuery({
        attemptId: "a1",
        fromAttemptId: "a1",
        toAttemptId: "a2",
        tab: "submit",
        filter: null,
        query: null,
        preset: null,
      }),
    ).toBe("submit");
  });

  it("defaults to diff when from and to are set without tab", () => {
    expect(
      resolveAttemptsTabFromQuery({
        attemptId: null,
        fromAttemptId: "a1",
        toAttemptId: "a2",
        tab: null,
        filter: null,
        query: null,
        preset: null,
      }),
    ).toBe("diff");
  });

  it("defaults to diff when preset is set without tab", () => {
    expect(
      resolveAttemptsTabFromQuery({
        attemptId: null,
        fromAttemptId: null,
        toAttemptId: null,
        tab: null,
        filter: null,
        query: null,
        preset: "first_latest",
      }),
    ).toBe("diff");
  });

  it("defaults to history when only attempt is set", () => {
    expect(
      resolveAttemptsTabFromQuery({
        attemptId: "a1",
        fromAttemptId: null,
        toAttemptId: null,
        tab: null,
        filter: null,
        query: null,
        preset: null,
      }),
    ).toBe("history");
  });

  it("defaults to submit when no attempt state", () => {
    expect(
      resolveAttemptsTabFromQuery({
        attemptId: null,
        fromAttemptId: null,
        toAttemptId: null,
        tab: null,
        filter: null,
        query: null,
        preset: null,
      }),
    ).toBe("submit");
  });
});

describe("resolveHistoryFilterFromQuery", () => {
  it("falls back to all for missing or invalid filter", () => {
    expect(
      resolveHistoryFilterFromQuery({
        attemptId: null,
        fromAttemptId: null,
        toAttemptId: null,
        tab: null,
        filter: null,
        query: null,
        preset: null,
      }),
    ).toBe("all");
  });

  it("returns valid filter including note filters", () => {
    expect(
      resolveHistoryFilterFromQuery({
        attemptId: null,
        fromAttemptId: null,
        toAttemptId: null,
        tab: "history",
        filter: "has_notes",
        query: null,
        preset: null,
      }),
    ).toBe("has_notes");
  });
});

describe("resolveHistorySearchFromQuery", () => {
  it("returns empty string when q is missing", () => {
    expect(
      resolveHistorySearchFromQuery({
        attemptId: null,
        fromAttemptId: null,
        toAttemptId: null,
        tab: null,
        filter: null,
        query: null,
        preset: null,
      }),
    ).toBe("");
  });

  it("returns trimmed query text", () => {
    expect(
      resolveHistorySearchFromQuery({
        attemptId: null,
        fromAttemptId: null,
        toAttemptId: null,
        tab: null,
        filter: null,
        query: "grounding",
        preset: null,
      }),
    ).toBe("grounding");
  });
});

describe("buildAttemptQuery", () => {
  it("sets attempt/from/to/tab/filter/q/preset while preserving unrelated params", () => {
    const next = buildAttemptQuery("foo=bar&other=1", {
      attemptId: "attempt_001",
      fromAttemptId: "attempt_001",
      toAttemptId: "attempt_003",
      tab: "diff",
      filter: "needs_review",
      query: "cap reason",
      preset: "selected_latest",
    });
    expect(next.get("foo")).toBe("bar");
    expect(next.get("other")).toBe("1");
    expect(next.get("attempt")).toBe("attempt_001");
    expect(next.get("from")).toBe("attempt_001");
    expect(next.get("to")).toBe("attempt_003");
    expect(next.get("tab")).toBe("diff");
    expect(next.get("filter")).toBe("needs_review");
    expect(next.get("q")).toBe("cap reason");
    expect(next.get("preset")).toBe("selected_latest");
  });

  it("removes params when set to null", () => {
    const next = buildAttemptQuery(
      "attempt=a&from=b&to=c&tab=history&filter=passed&q=note&preset=first_latest",
      {
        attemptId: null,
        fromAttemptId: null,
        toAttemptId: null,
        tab: null,
        filter: null,
        query: null,
        preset: null,
      },
    );
    expect(next.has("attempt")).toBe(false);
    expect(next.has("from")).toBe(false);
    expect(next.has("to")).toBe(false);
    expect(next.has("tab")).toBe(false);
    expect(next.has("filter")).toBe(false);
    expect(next.has("q")).toBe(false);
    expect(next.has("preset")).toBe(false);
  });

  it("omits filter=all and empty q from the query string", () => {
    const next = buildAttemptQuery("", { filter: "all", query: "   " });
    expect(next.has("filter")).toBe(false);
    expect(next.has("q")).toBe(false);
  });

  it("leaves omitted fields unchanged", () => {
    const next = buildAttemptQuery("attempt=a&from=b&to=c&tab=history&q=notes", {
      toAttemptId: "attempt_002",
    });
    expect(next.get("attempt")).toBe("a");
    expect(next.get("from")).toBe("b");
    expect(next.get("to")).toBe("attempt_002");
    expect(next.get("tab")).toBe("history");
    expect(next.get("q")).toBe("notes");
  });
});

describe("clearAttemptQuery", () => {
  it("clears attempt/compare params and preserves tab/filter/q and others", () => {
    const next = clearAttemptQuery(
      "attempt=a&from=b&to=c&tab=diff&filter=needs_review&q=search&preset=first_latest&mode=forensic",
    );
    expect(next.has("attempt")).toBe(false);
    expect(next.has("from")).toBe(false);
    expect(next.has("to")).toBe(false);
    expect(next.has("preset")).toBe(false);
    expect(next.get("tab")).toBe("diff");
    expect(next.get("filter")).toBe("needs_review");
    expect(next.get("q")).toBe("search");
    expect(next.get("mode")).toBe("forensic");
  });
});

describe("deriveComparePairFromPreset", () => {
  const attempts = [
    {
      attempt_id: "attempt_001",
      created_at: "2026-01-01T00:00:00Z",
      overall_score: 0.4,
      uncapped_score: 0.4,
      rubric_alignment_score: 0.4,
      needs_review: false,
      cap_reason: "",
      next_task_focus: "",
    },
    {
      attempt_id: "attempt_002",
      created_at: "2026-01-02T00:00:00Z",
      overall_score: 0.7,
      uncapped_score: 0.7,
      rubric_alignment_score: 0.7,
      needs_review: false,
      cap_reason: "",
      next_task_focus: "",
    },
    {
      attempt_id: "attempt_003",
      created_at: "2026-01-03T00:00:00Z",
      overall_score: 0.55,
      uncapped_score: 0.55,
      rubric_alignment_score: 0.55,
      needs_review: false,
      cap_reason: "",
      next_task_focus: "",
    },
  ];

  const summary = computeAttemptTimelineSummary(attempts, "attempt_001");

  it("derives first_latest", () => {
    expect(deriveComparePairFromPreset("first_latest", summary, "attempt_001")).toEqual({
      fromAttemptId: "attempt_001",
      toAttemptId: "attempt_003",
    });
  });

  it("derives selected_latest", () => {
    expect(deriveComparePairFromPreset("selected_latest", summary, "attempt_001")).toEqual({
      fromAttemptId: "attempt_001",
      toAttemptId: "attempt_003",
    });
  });

  it("derives selected_best", () => {
    expect(deriveComparePairFromPreset("selected_best", summary, "attempt_001")).toEqual({
      fromAttemptId: "attempt_001",
      toAttemptId: "attempt_002",
    });
  });

  it("derives previous_selected", () => {
    expect(deriveComparePairFromPreset("previous_selected", summary, "attempt_003")).toEqual({
      fromAttemptId: "attempt_002",
      toAttemptId: "attempt_003",
    });
  });

  it("returns null for invalid or unresolvable preset", () => {
    expect(deriveComparePairFromPreset(null, summary, "attempt_001")).toBeNull();
    expect(deriveComparePairFromPreset("selected_latest", summary, null)).toBeNull();
  });
});

describe("comparePresetForQuickAction", () => {
  const attempts = [
    {
      attempt_id: "attempt_001",
      created_at: "2026-01-01T00:00:00Z",
      overall_score: 0.4,
      uncapped_score: 0.4,
      rubric_alignment_score: 0.4,
      needs_review: false,
      cap_reason: "",
      next_task_focus: "",
    },
    {
      attempt_id: "attempt_002",
      created_at: "2026-01-02T00:00:00Z",
      overall_score: 0.7,
      uncapped_score: 0.7,
      rubric_alignment_score: 0.7,
      needs_review: false,
      cap_reason: "",
      next_task_focus: "",
    },
    {
      attempt_id: "attempt_003",
      created_at: "2026-01-03T00:00:00Z",
      overall_score: 0.55,
      uncapped_score: 0.55,
      rubric_alignment_score: 0.55,
      needs_review: false,
      cap_reason: "",
      next_task_focus: "",
    },
  ];
  const summary = computeAttemptTimelineSummary(attempts, "attempt_001");

  it("maps known quick compare pairs to presets", () => {
    expect(
      comparePresetForQuickAction("attempt_001", "attempt_003", summary, "attempt_002"),
    ).toBe("first_latest");
    expect(
      comparePresetForQuickAction("attempt_002", "attempt_003", summary, "attempt_002"),
    ).toBe("selected_latest");
    expect(
      comparePresetForQuickAction("attempt_001", "attempt_002", summary, "attempt_001"),
    ).toBe("selected_best");
    expect(
      comparePresetForQuickAction("attempt_002", "attempt_001", summary, "attempt_001"),
    ).toBe("previous_selected");
  });

  it("returns null for custom pairs", () => {
    expect(
      comparePresetForQuickAction("attempt_002", "attempt_003", summary, "attempt_001"),
    ).toBeNull();
  });
});

describe("buildWorkspaceDeepLink", () => {
  it("builds a path with workspace params when window is unavailable", () => {
    const link = buildWorkspaceDeepLink(
      "run_demo",
      {
        attemptId: "attempt_001",
        fromAttemptId: "attempt_001",
        toAttemptId: "attempt_002",
        tab: "history",
        filter: "has_notes",
        query: "grounding",
        preset: "selected_latest",
      },
      "",
    );
    expect(link).toContain("/runs/run_demo?");
    expect(link).toContain("attempt=attempt_001");
    expect(link).toContain("from=attempt_001");
    expect(link).toContain("to=attempt_002");
    expect(link).toContain("tab=history");
    expect(link).toContain("filter=has_notes");
    expect(link).toContain("q=grounding");
    expect(link).toContain("preset=selected_latest");
  });
});
