import { describe, expect, it } from "vitest";

import {
  bestPassRate,
  computeTrend,
  failureCountTrend,
  formatDelta,
  passRatePoints,
  trendArrow,
  trendLabel,
  worstPassRate,
} from "@/lib/evals-history";
import type { EvalsHistoryEntry, EvalsHistoryResponse } from "@/lib/types";

function makeEntry(
  snapshotAt: string,
  passRate: number | null,
  totalCases = 12,
  totalFailed = 0,
): EvalsHistoryEntry {
  return {
    snapshot_at: snapshotAt,
    overall_pass_rate: passRate,
    total_cases: totalCases,
    total_failed: totalFailed,
    total_passed: totalCases - totalFailed,
  };
}

describe("evals-history", () => {
  describe("passRatePoints", () => {
    it("maps history entries to points, newest first preserved", () => {
      const history = [
        makeEntry("2026-06-24", 1.0),
        makeEntry("2026-06-23", 0.9),
        makeEntry("2026-06-22", 0.8),
      ];
      const points = passRatePoints(history);
      expect(points).toHaveLength(3);
      expect(points[0].passRate).toBe(1.0);
      expect(points[2].passRate).toBe(0.8);
    });

    it("filters out entries without pass rate", () => {
      const history = [
        makeEntry("2026-06-24", 1.0),
        makeEntry("2026-06-23", null),
        makeEntry("2026-06-22", 0.8),
      ];
      const points = passRatePoints(history);
      expect(points).toHaveLength(2);
    });

    it("returns empty array for undefined or empty input", () => {
      expect(passRatePoints(undefined)).toEqual([]);
      expect(passRatePoints([])).toEqual([]);
    });
  });

  describe("computeTrend", () => {
    it("returns up direction when delta is positive", () => {
      const response: EvalsHistoryResponse = {
        pack_name: "pqc_v1",
        history: [],
        latest_pass_rate: 1.0,
        previous_pass_rate: 0.8,
        pass_rate_delta: 0.2,
        run_count: 2,
      };
      const trend = computeTrend(response);
      expect(trend.direction).toBe("up");
      expect(trend.delta).toBe(0.2);
      expect(trend.deltaPercent).toBe(25);
    });

    it("returns down direction when delta is negative", () => {
      const response: EvalsHistoryResponse = {
        pack_name: "pqc_v1",
        history: [],
        latest_pass_rate: 0.7,
        previous_pass_rate: 1.0,
        pass_rate_delta: -0.3,
        run_count: 2,
      };
      expect(computeTrend(response).direction).toBe("down");
    });

    it("returns flat when delta is within threshold", () => {
      const response: EvalsHistoryResponse = {
        pack_name: "pqc_v1",
        history: [],
        latest_pass_rate: 1.0,
        previous_pass_rate: 0.9995,
        pass_rate_delta: 0.0005,
        run_count: 2,
      };
      expect(computeTrend(response).direction).toBe("flat");
    });

    it("returns unknown when only one run exists", () => {
      const response: EvalsHistoryResponse = {
        pack_name: "pqc_v1",
        history: [],
        latest_pass_rate: 1.0,
        previous_pass_rate: null,
        pass_rate_delta: null,
        run_count: 1,
      };
      const trend = computeTrend(response);
      expect(trend.direction).toBe("unknown");
      expect(trend.delta).toBeNull();
    });

    it("returns unknown for null response", () => {
      const trend = computeTrend(null);
      expect(trend.direction).toBe("unknown");
      expect(trend.runCount).toBe(0);
    });

    it("handles zero previous pass rate without division by zero", () => {
      const response: EvalsHistoryResponse = {
        pack_name: "pqc_v1",
        history: [],
        latest_pass_rate: 0.5,
        previous_pass_rate: 0,
        pass_rate_delta: 0.5,
        run_count: 2,
      };
      const trend = computeTrend(response);
      expect(trend.direction).toBe("up");
      expect(trend.deltaPercent).toBeNull();
    });
  });

  describe("formatDelta", () => {
    it("formats positive deltas with plus sign", () => {
      expect(formatDelta(0.05)).toBe("+5.0%");
    });
    it("formats negative deltas with minus sign", () => {
      expect(formatDelta(-0.1)).toBe("-10.0%");
    });
    it("returns em-dash for null", () => {
      expect(formatDelta(null)).toBe("—");
    });
    it("honors digits parameter", () => {
      expect(formatDelta(0.12345, 2)).toBe("+12.35%");
    });
  });

  describe("trendArrow and trendLabel", () => {
    it("maps up direction", () => {
      expect(trendArrow("up")).toBe("↗");
      expect(trendLabel("up")).toBe("Improving");
    });
    it("maps down direction", () => {
      expect(trendArrow("down")).toBe("↘");
      expect(trendLabel("down")).toBe("Regressing");
    });
    it("maps flat direction", () => {
      expect(trendArrow("flat")).toBe("→");
      expect(trendLabel("flat")).toBe("Stable");
    });
    it("maps unknown direction", () => {
      expect(trendArrow("unknown")).toBe("—");
      expect(trendLabel("unknown")).toBe("No prior run");
    });
  });

  describe("bestPassRate and worstPassRate", () => {
    it("returns best and worst pass rates", () => {
      const history = [
        makeEntry("2026-06-24", 0.9),
        makeEntry("2026-06-23", 1.0),
        makeEntry("2026-06-22", 0.7),
      ];
      expect(bestPassRate(history)).toBe(1.0);
      expect(worstPassRate(history)).toBe(0.7);
    });

    it("returns null for empty history", () => {
      expect(bestPassRate([])).toBeNull();
      expect(worstPassRate([])).toBeNull();
    });

    it("ignores entries with null pass rate", () => {
      const history = [makeEntry("2026-06-24", 0.8), makeEntry("2026-06-23", null)];
      expect(bestPassRate(history)).toBe(0.8);
      expect(worstPassRate(history)).toBe(0.8);
    });
  });

  describe("failureCountTrend", () => {
    it("computes latest, previous, and delta", () => {
      const history = [
        makeEntry("2026-06-24", 0.9, 12, 1),
        makeEntry("2026-06-23", 1.0, 12, 0),
      ];
      const trend = failureCountTrend(history);
      expect(trend.latest).toBe(1);
      expect(trend.previous).toBe(0);
      expect(trend.delta).toBe(1);
    });

    it("returns null delta when only one run", () => {
      const history = [makeEntry("2026-06-24", 0.9, 12, 1)];
      const trend = failureCountTrend(history);
      expect(trend.latest).toBe(1);
      expect(trend.previous).toBeNull();
      expect(trend.delta).toBeNull();
    });

    it("returns nulls for empty history", () => {
      expect(failureCountTrend([])).toEqual({
        latest: null,
        previous: null,
        delta: null,
      });
    });
  });
});
