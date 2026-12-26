/**
 * Pure helpers for the eval history page.
 *
 * Kept dependency-free and deterministic so they are trivially unit-testable,
 * matching the pattern of the other lib/* helpers.
 */

import type { EvalsHistoryEntry, EvalsHistoryResponse } from "@/lib/types";

export type TrendDirection = "up" | "down" | "flat" | "unknown";

export interface PassRatePoint {
  snapshotAt: string;
  passRate: number;
  totalCases: number | null;
  totalFailed: number | null;
}

export interface TrendSummary {
  direction: TrendDirection;
  delta: number | null;
  deltaPercent: number | null;
  latest: number | null;
  previous: number | null;
  runCount: number;
}

const FLAT_THRESHOLD = 0.001;

export function passRatePoints(
  history: EvalsHistoryEntry[] | undefined,
): PassRatePoint[] {
  if (!history || history.length === 0) {
    return [];
  }
  return history
    .filter((entry) => entry.overall_pass_rate !== undefined && entry.overall_pass_rate !== null)
    .map((entry) => ({
      snapshotAt: entry.snapshot_at,
      passRate: entry.overall_pass_rate ?? 0,
      totalCases: entry.total_cases ?? null,
      totalFailed: entry.total_failed ?? null,
    }));
}

export function computeTrend(response: EvalsHistoryResponse | null): TrendSummary {
  if (!response) {
    return {
      direction: "unknown",
      delta: null,
      deltaPercent: null,
      latest: null,
      previous: null,
      runCount: 0,
    };
  }
  const latest = response.latest_pass_rate;
  const previous = response.previous_pass_rate;
  const delta = response.pass_rate_delta;
  const runCount = response.run_count;

  if (latest === null || latest === undefined) {
    return {
      direction: "unknown",
      delta: null,
      deltaPercent: null,
      latest: null,
      previous,
      runCount,
    };
  }

  if (previous === null || previous === undefined || delta === null) {
    return {
      direction: "unknown",
      delta: null,
      deltaPercent: null,
      latest,
      previous,
      runCount,
    };
  }

  const direction: TrendDirection =
    Math.abs(delta) < FLAT_THRESHOLD
      ? "flat"
      : delta > 0
        ? "up"
        : "down";

  const deltaPercent =
    previous !== 0 ? Math.round((delta / previous) * 1000) / 10 : null;

  return { direction, delta, deltaPercent, latest, previous, runCount };
}

export function formatDelta(delta: number | null | undefined, digits = 1): string {
  if (delta === null || delta === undefined || Number.isNaN(delta)) {
    return "—";
  }
  const sign = delta > 0 ? "+" : "";
  return `${sign}${(delta * 100).toFixed(digits)}%`;
}

export function trendArrow(direction: TrendDirection): string {
  switch (direction) {
    case "up":
      return "↗";
    case "down":
      return "↘";
    case "flat":
      return "→";
    default:
      return "—";
  }
}

export function trendLabel(direction: TrendDirection): string {
  switch (direction) {
    case "up":
      return "Improving";
    case "down":
      return "Regressing";
    case "flat":
      return "Stable";
    default:
      return "No prior run";
  }
}

export function bestPassRate(history: EvalsHistoryEntry[]): number | null {
  const points = passRatePoints(history);
  if (points.length === 0) {
    return null;
  }
  return points.reduce((best, point) => Math.max(best, point.passRate), 0);
}

export function worstPassRate(history: EvalsHistoryEntry[]): number | null {
  const points = passRatePoints(history);
  if (points.length === 0) {
    return null;
  }
  return points.reduce((worst, point) => Math.min(worst, point.passRate), 1);
}

export function failureCountTrend(
  history: EvalsHistoryEntry[],
): { latest: number | null; previous: number | null; delta: number | null } {
  if (history.length === 0) {
    return { latest: null, previous: null, delta: null };
  }
  const latest = history[0]?.total_failed ?? null;
  const previous = history[1]?.total_failed ?? null;
  if (latest === null || previous === null) {
    return { latest, previous, delta: null };
  }
  return { latest, previous, delta: latest - previous };
}
