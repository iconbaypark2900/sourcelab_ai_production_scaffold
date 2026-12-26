/**
 * Pure helpers for displaying per-pack eval threshold compliance.
 *
 * Kept dependency-free and deterministic so they are trivially unit-testable.
 */

import type {
  PackThresholdCheck,
  PackThresholdResponse,
} from "@/lib/types";

export type ComplianceTone = "pass" | "blocked" | "review" | "missing";

export function complianceTone(
  response: PackThresholdResponse | null,
): ComplianceTone {
  if (!response) {
    return "missing";
  }
  if (response.meets_thresholds) {
    return "pass";
  }
  // Meets-thresholds false but at least one check passed -> review
  if (response.checks.some((c) => c.passed)) {
    return "review";
  }
  return "blocked";
}

export function complianceLabel(
  response: PackThresholdResponse | null,
): string {
  const tone = complianceTone(response);
  if (tone === "pass") return "Meets thresholds";
  if (tone === "review") return "Partial compliance";
  if (tone === "blocked") return "Below thresholds";
  return "No thresholds";
}

export function failingChecks(
  response: PackThresholdResponse | null,
): PackThresholdCheck[] {
  if (!response) return [];
  return response.checks.filter((c) => !c.passed);
}

export function passingChecks(
  response: PackThresholdResponse | null,
): PackThresholdCheck[] {
  if (!response) return [];
  return response.checks.filter((c) => c.passed);
}

export function thresholdSummary(
  response: PackThresholdResponse | null,
): string {
  if (!response) return "—";
  const t = response.thresholds;
  const req = t.required_evals.length > 0 ? `, ${t.required_evals.length} required` : "";
  return `${(t.min_pass_rate * 100).toFixed(0)}% pass / ${t.min_cases}+ cases${req}`;
}

export function formatThresholdCheckValue(
  value: number | string | null,
): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number" && value >= 0 && value <= 1) {
    return `${(value * 100).toFixed(1)}%`;
  }
  return String(value);
}
