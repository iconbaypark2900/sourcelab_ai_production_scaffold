import { describe, expect, it } from "vitest";

import {
  complianceLabel,
  complianceTone,
  failingChecks,
  formatThresholdCheckValue,
  passingChecks,
  thresholdSummary,
} from "@/lib/eval-thresholds";
import type {
  PackThresholdCheck,
  PackThresholdResponse,
} from "@/lib/types";

function makeResponse(
  meets: boolean,
  checks: PackThresholdCheck[],
  required: string[] = [],
): PackThresholdResponse {
  return {
    pack_name: "ml_safety_v1",
    thresholds: { min_pass_rate: 0.9, min_cases: 10, required_evals: required },
    overall_pass_rate: 1.0,
    total_cases: 12,
    total_failed: 0,
    eval_names: ["retrieval_gold"],
    checks,
    meets_thresholds: meets,
  };
}

function check(name: string, passed: boolean): PackThresholdCheck {
  return { name, passed, actual: null, required: null, message: "" };
}

describe("eval-thresholds", () => {
  describe("complianceTone", () => {
    it("returns pass when meets_thresholds is true", () => {
      expect(
        complianceTone(makeResponse(true, [check("x", true)])),
      ).toBe("pass");
    });

    it("returns review when some checks fail but at least one passes", () => {
      const response = makeResponse(false, [
        check("x", true),
        check("y", false),
      ]);
      expect(complianceTone(response)).toBe("review");
    });

    it("returns blocked when all checks fail", () => {
      const response = makeResponse(false, [
        check("x", false),
        check("y", false),
      ]);
      expect(complianceTone(response)).toBe("blocked");
    });

    it("returns missing for null", () => {
      expect(complianceTone(null)).toBe("missing");
    });
  });

  describe("complianceLabel", () => {
    it("returns Meets thresholds when passing", () => {
      expect(complianceLabel(makeResponse(true, []))).toBe("Meets thresholds");
    });

    it("returns Partial compliance when some pass", () => {
      const response = makeResponse(false, [
        check("x", true),
        check("y", false),
      ]);
      expect(complianceLabel(response)).toBe("Partial compliance");
    });

    it("returns Below thresholds when none pass", () => {
      const response = makeResponse(false, [
        check("x", false),
      ]);
      expect(complianceLabel(response)).toBe("Below thresholds");
    });

    it("returns No thresholds for null", () => {
      expect(complianceLabel(null)).toBe("No thresholds");
    });
  });

  describe("failingChecks and passingChecks", () => {
    const checks: PackThresholdCheck[] = [
      check("a", true),
      check("b", false),
      check("c", true),
      check("d", false),
    ];
    it("filters failing checks", () => {
      expect(failingChecks(makeResponse(false, checks))).toHaveLength(2);
      expect(failingChecks(makeResponse(false, checks)).map((c) => c.name)).toEqual([
        "b",
        "d",
      ]);
    });
    it("filters passing checks", () => {
      expect(passingChecks(makeResponse(true, checks))).toHaveLength(2);
      expect(passingChecks(makeResponse(true, checks)).map((c) => c.name)).toEqual([
        "a",
        "c",
      ]);
    });
    it("returns empty arrays for null", () => {
      expect(failingChecks(null)).toEqual([]);
      expect(passingChecks(null)).toEqual([]);
    });
  });

  describe("thresholdSummary", () => {
    it("formats pass rate and min cases", () => {
      const response = makeResponse(true, []);
      expect(thresholdSummary(response)).toBe("90% pass / 10+ cases");
    });

    it("includes required evals count when present", () => {
      const response = makeResponse(true, [], ["a", "b"]);
      expect(thresholdSummary(response)).toBe("90% pass / 10+ cases, 2 required");
    });

    it("returns em-dash for null", () => {
      expect(thresholdSummary(null)).toBe("—");
    });
  });

  describe("formatThresholdCheckValue", () => {
    it("formats 0-1 values as percentages", () => {
      expect(formatThresholdCheckValue(0.5)).toBe("50.0%");
      expect(formatThresholdCheckValue(1.0)).toBe("100.0%");
    });
    it("returns em-dash for null", () => {
      expect(formatThresholdCheckValue(null)).toBe("—");
    });
    it("passes through strings", () => {
      expect(formatThresholdCheckValue("retrieval_gold")).toBe("retrieval_gold");
    });
    it("passes through integers as strings", () => {
      expect(formatThresholdCheckValue(12)).toBe("12");
    });
  });
});
