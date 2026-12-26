/**
 * Pure helpers for the Evals dashboard tab.
 *
 * Kept dependency-free and deterministic so they are trivially unit-testable,
 * matching the pattern of the other lib/* helpers.
 */

import type {
  EvalsLatestResponse,
  GoldenEvalFailure,
  GoldenEvalReport,
} from "@/lib/types";

export interface EvalsAggregate {
  totalPacks: number;
  evaluatedPacks: number;
  passingPacks: number;
  averagePassRate: number | null;
}

export interface EvalReportWithFailures {
  report: GoldenEvalReport;
  failures: GoldenEvalFailure[];
}

export const STRICT_RELEASE_PACK = "pqc_v1";

export const EVAL_TYPE_LABELS: Record<string, string> = {
  retrieval_gold: "Retrieval",
  claim_gold: "Claims",
  answer_gold: "Answers",
  lesson_gold: "Lessons",
};

export function isEvaluated(evals: EvalsLatestResponse | null): boolean {
  return Boolean(evals && evals.summary && evals.summary.total_cases);
}

export function isPassing(evals: EvalsLatestResponse | null): boolean {
  return Boolean(evals && (evals.summary.overall_pass_rate ?? 0) >= 1);
}

export function hasFailures(evals: EvalsLatestResponse | null): boolean {
  return Boolean(evals && (evals.summary.total_failed ?? 0) > 0);
}

export function strictReleaseEvalStatus(
  packs: Array<{ pack_name: string; evals: EvalsLatestResponse | null }>,
): "PASS" | "NO_EVALS" {
  const pqc = packs.find((p) => p.pack_name === STRICT_RELEASE_PACK);
  if (pqc && isEvaluated(pqc.evals) && isPassing(pqc.evals)) {
    return "PASS";
  }
  return "NO_EVALS";
}

export function aggregateEvals(
  packs: Array<{ pack_name: string; evals: EvalsLatestResponse | null }>,
): EvalsAggregate {
  const evaluated = packs.filter((p) => isEvaluated(p.evals));
  const passing = evaluated.filter((p) => isPassing(p.evals));
  const rates = evaluated
    .map((p) => p.evals?.summary?.overall_pass_rate ?? 0)
    .filter((r): r is number => typeof r === "number" && !Number.isNaN(r));
  const average =
    rates.length > 0 ? rates.reduce((sum, r) => sum + r, 0) / rates.length : null;

  return {
    totalPacks: packs.length,
    evaluatedPacks: evaluated.length,
    passingPacks: passing.length,
    averagePassRate: average,
  };
}

export function reportPassRate(report: GoldenEvalReport | undefined): number | null {
  if (!report || report.pass_rate === undefined || report.pass_rate === null) {
    return null;
  }
  return report.pass_rate;
}

export function hasReportFailures(report: GoldenEvalReport | undefined): boolean {
  return Boolean(report && Array.isArray(report.failures) && report.failures.length > 0);
}

export function reportFailureCount(report: GoldenEvalReport | undefined): number {
  if (!hasReportFailures(report)) {
    return 0;
  }
  return report?.failures?.length ?? 0;
}

export function groupFailuresByReport(
  evals: EvalsLatestResponse | null,
): EvalReportWithFailures[] {
  if (!evals || !evals.summary || !Array.isArray(evals.summary.eval_reports)) {
    return [];
  }
  return evals.summary.eval_reports
    .filter(hasReportFailures)
    .map((report) => ({
      report,
      failures: report.failures ?? [],
    }));
}

export function totalFailureCount(evals: EvalsLatestResponse | null): number {
  if (!evals || !evals.summary) {
    return 0;
  }
  if (typeof evals.summary.total_failed === "number") {
    return evals.summary.total_failed;
  }
  return evals.summary.eval_reports?.reduce(
    (sum, report) => sum + reportFailureCount(report),
    0,
  ) ?? 0;
}
