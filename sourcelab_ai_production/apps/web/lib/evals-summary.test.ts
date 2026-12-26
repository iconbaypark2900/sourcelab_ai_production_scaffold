import { describe, expect, it } from "vitest";

import {
  aggregateEvals,
  EVAL_TYPE_LABELS,
  groupFailuresByReport,
  hasFailures,
  hasReportFailures,
  isEvaluated,
  isPassing,
  reportFailureCount,
  reportPassRate,
  STRICT_RELEASE_PACK,
  strictReleaseEvalStatus,
  totalFailureCount,
} from "@/lib/evals-summary";
import type {
  EvalsLatestResponse,
  GoldenEvalFailure,
  GoldenEvalReport,
} from "@/lib/types";

function makeEvals(
  packName: string,
  summary: Partial<EvalsLatestResponse["summary"]> = {},
): EvalsLatestResponse {
  return {
    pack_name: packName,
    summary: {
      pack_name: packName,
      total_cases: 10,
      total_passed: 10,
      total_failed: 0,
      overall_pass_rate: 1,
      ...summary,
    },
    markdown: "",
  };
}

function makeReport(
  name: string,
  over: Partial<GoldenEvalReport> = {},
): GoldenEvalReport {
  return {
    eval_name: name,
    pack_name: "pqc_v1",
    total_cases: 5,
    passed_cases: 5,
    failed_cases: 0,
    pass_rate: 1,
    failures: [],
    ...over,
  };
}

function makeFailure(over: Partial<GoldenEvalFailure> = {}): GoldenEvalFailure {
  return {
    case_index: 0,
    case_description: "case description",
    expected: "expected value",
    actual: "actual value",
    details: "",
    ...over,
  };
}

describe("evals-summary", () => {
  describe("isEvaluated", () => {
    it("returns true when total_cases is present", () => {
      expect(isEvaluated(makeEvals("pqc_v1"))).toBe(true);
    });

    it("returns false when summary is empty", () => {
      expect(isEvaluated({ pack_name: "x", summary: {}, markdown: "" })).toBe(false);
    });

    it("returns false for null", () => {
      expect(isEvaluated(null)).toBe(false);
    });
  });

  describe("isPassing", () => {
    it("returns true when overall_pass_rate >= 1", () => {
      expect(isPassing(makeEvals("pqc_v1", { overall_pass_rate: 1 }))).toBe(true);
    });

    it("returns false when pass rate < 1", () => {
      expect(isPassing(makeEvals("pqc_v1", { overall_pass_rate: 0.5 }))).toBe(false);
    });

    it("returns false for null", () => {
      expect(isPassing(null)).toBe(false);
    });
  });

  describe("hasFailures", () => {
    it("returns true when total_failed > 0", () => {
      expect(
        hasFailures(makeEvals("pqc_v1", { total_failed: 2, total_cases: 10 })),
      ).toBe(true);
    });

    it("returns false when total_failed is 0", () => {
      expect(hasFailures(makeEvals("pqc_v1", { total_failed: 0 }))).toBe(false);
    });

    it("returns false for null", () => {
      expect(hasFailures(null)).toBe(false);
    });
  });

  describe("aggregateEvals", () => {
    it("aggregates evaluated and passing counts", () => {
      const packs = [
        { pack_name: "a", evals: makeEvals("a", { overall_pass_rate: 1 }) },
        { pack_name: "b", evals: makeEvals("b", { overall_pass_rate: 0.5 }) },
        { pack_name: "c", evals: null },
      ];
      const result = aggregateEvals(packs);
      expect(result.totalPacks).toBe(3);
      expect(result.evaluatedPacks).toBe(2);
      expect(result.passingPacks).toBe(1);
      expect(result.averagePassRate).toBeCloseTo(0.75, 5);
    });

    it("returns null average when no packs evaluated", () => {
      const result = aggregateEvals([{ pack_name: "a", evals: null }]);
      expect(result.averagePassRate).toBeNull();
      expect(result.evaluatedPacks).toBe(0);
    });

    it("handles empty pack list", () => {
      const result = aggregateEvals([]);
      expect(result.totalPacks).toBe(0);
      expect(result.averagePassRate).toBeNull();
    });
  });

  describe("strictReleaseEvalStatus", () => {
    it("returns PASS when pqc_v1 is evaluated and passing", () => {
      const packs = [
        { pack_name: STRICT_RELEASE_PACK, evals: makeEvals(STRICT_RELEASE_PACK) },
      ];
      expect(strictReleaseEvalStatus(packs)).toBe("PASS");
    });

    it("returns NO_EVALS when pqc_v1 has no evals", () => {
      const packs = [{ pack_name: STRICT_RELEASE_PACK, evals: null }];
      expect(strictReleaseEvalStatus(packs)).toBe("NO_EVALS");
    });

    it("returns NO_EVALS when pqc_v1 is failing", () => {
      const packs = [
        {
          pack_name: STRICT_RELEASE_PACK,
          evals: makeEvals(STRICT_RELEASE_PACK, { overall_pass_rate: 0.5 }),
        },
      ];
      expect(strictReleaseEvalStatus(packs)).toBe("NO_EVALS");
    });

    it("returns NO_EVALS when pqc_v1 is missing from the list", () => {
      const packs = [{ pack_name: "other", evals: makeEvals("other") }];
      expect(strictReleaseEvalStatus(packs)).toBe("NO_EVALS");
    });
  });

  describe("reportPassRate", () => {
    it("returns the pass rate when present", () => {
      expect(reportPassRate(makeReport("retrieval_gold", { pass_rate: 0.8 }))).toBe(0.8);
    });

    it("returns null when report is undefined", () => {
      expect(reportPassRate(undefined)).toBeNull();
    });

    it("returns null when pass_rate is undefined", () => {
      expect(
        reportPassRate(makeReport("retrieval_gold", { pass_rate: undefined })),
      ).toBeNull();
    });
  });

  describe("EVAL_TYPE_LABELS", () => {
    it("maps all four golden eval types", () => {
      expect(EVAL_TYPE_LABELS.retrieval_gold).toBe("Retrieval");
      expect(EVAL_TYPE_LABELS.claim_gold).toBe("Claims");
      expect(EVAL_TYPE_LABELS.answer_gold).toBe("Answers");
      expect(EVAL_TYPE_LABELS.lesson_gold).toBe("Lessons");
    });
  });
});

describe("evals-summary failures", () => {
  describe("hasReportFailures", () => {
    it("returns true when failures array is non-empty", () => {
      expect(
        hasReportFailures(makeReport("r", { failures: [makeFailure()] })),
      ).toBe(true);
    });

    it("returns false when failures array is empty", () => {
      expect(hasReportFailures(makeReport("r", { failures: [] }))).toBe(false);
    });

    it("returns false when failures is undefined", () => {
      expect(hasReportFailures(makeReport("r", { failures: undefined }))).toBe(false);
    });

    it("returns false for undefined report", () => {
      expect(hasReportFailures(undefined)).toBe(false);
    });
  });

  describe("reportFailureCount", () => {
    it("counts failures in a report", () => {
      expect(
        reportFailureCount(
          makeReport("r", { failures: [makeFailure(), makeFailure()] }),
        ),
      ).toBe(2);
    });

    it("returns 0 for a passing report", () => {
      expect(reportFailureCount(makeReport("r", { failures: [] }))).toBe(0);
    });

    it("returns 0 for an undefined report", () => {
      expect(reportFailureCount(undefined)).toBe(0);
    });
  });

  describe("groupFailuresByReport", () => {
    it("returns only reports with failures", () => {
      const evals = makeEvals("pqc_v1", {
        total_cases: 10,
        total_passed: 7,
        total_failed: 3,
        overall_pass_rate: 0.7,
        eval_reports: [
          makeReport("retrieval_gold", { failures: [] }),
          makeReport("claim_gold", {
            failures: [makeFailure({ case_index: 1 })],
          }),
          makeReport("answer_gold", { failures: [] }),
          makeReport("lesson_gold", {
            failures: [makeFailure({ case_index: 2 }), makeFailure({ case_index: 3 })],
          }),
        ],
      });
      const groups = groupFailuresByReport(evals);
      expect(groups).toHaveLength(2);
      expect(groups[0].report.eval_name).toBe("claim_gold");
      expect(groups[0].failures).toHaveLength(1);
      expect(groups[1].report.eval_name).toBe("lesson_gold");
      expect(groups[1].failures).toHaveLength(2);
    });

    it("returns empty array when no reports have failures", () => {
      const evals = makeEvals("pqc_v1", {
        eval_reports: [
          makeReport("retrieval_gold", { failures: [] }),
          makeReport("claim_gold", { failures: [] }),
        ],
      });
      expect(groupFailuresByReport(evals)).toEqual([]);
    });

    it("returns empty array when eval_reports is missing", () => {
      const evals = makeEvals("pqc_v1", { eval_reports: undefined });
      expect(groupFailuresByReport(evals)).toEqual([]);
    });

    it("returns empty array for null evals", () => {
      expect(groupFailuresByReport(null)).toEqual([]);
    });
  });

  describe("totalFailureCount", () => {
    it("prefers summary.total_failed when present", () => {
      const evals = makeEvals("pqc_v1", {
        total_failed: 5,
        eval_reports: [
          makeReport("r", { failures: [makeFailure()] }),
        ],
      });
      expect(totalFailureCount(evals)).toBe(5);
    });

    it("sums per-report failure counts when total_failed is missing", () => {
      const evals = makeEvals("pqc_v1", {
        total_failed: undefined,
        eval_reports: [
          makeReport("r1", { failures: [makeFailure(), makeFailure()] }),
          makeReport("r2", { failures: [makeFailure()] }),
          makeReport("r3", { failures: [] }),
        ],
      });
      expect(totalFailureCount(evals)).toBe(3);
    });

    it("returns 0 for null evals", () => {
      expect(totalFailureCount(null)).toBe(0);
    });

    it("returns 0 when no reports and no total_failed", () => {
      const evals = makeEvals("pqc_v1", {
        total_failed: undefined,
        eval_reports: [],
      });
      expect(totalFailureCount(evals)).toBe(0);
    });
  });
});
