/**
 * Frontend-only attempt timeline summary derived from answer history.
 *
 * Keeps Run Studio v1.4 additive — no backend changes required.
 */

import type { AnswerAttemptDetail, AnswerAttemptSummary } from "@/lib/types";

export type ScoreTrend = "improving" | "regressing" | "flat" | "unknown";

export interface AttemptTimelineSummary {
  totalAttempts: number;
  firstAttemptId: string | null;
  latestAttemptId: string | null;
  bestAttemptId: string | null;
  previousAttemptId: string | null;
  latestScore: number | null;
  bestScore: number | null;
  firstScore: number | null;
  selectedScore: number | null;
  firstToLatestDelta: number | null;
  latestToBestDelta: number | null;
  selectedToLatestDelta: number | null;
  needsReviewCount: number;
  cappedCount: number;
  scoreTrend: ScoreTrend;
}

const DELTA_EPSILON = 0.005;

function scoreForAttempt(
  attempts: AnswerAttemptSummary[],
  attemptId: string | null,
): number | null {
  if (!attemptId) {
    return null;
  }
  const match = attempts.find((a) => a.attempt_id === attemptId);
  return match?.overall_score ?? null;
}

function delta(from: number | null, to: number | null): number | null {
  if (from === null || to === null) {
    return null;
  }
  return to - from;
}

function trendFromDelta(value: number | null): ScoreTrend {
  if (value === null) {
    return "unknown";
  }
  if (value > DELTA_EPSILON) {
    return "improving";
  }
  if (value < -DELTA_EPSILON) {
    return "regressing";
  }
  return "flat";
}

/** Derive timeline summary from chronologically ordered attempt rows. */
export function computeAttemptTimelineSummary(
  attempts: AnswerAttemptSummary[],
  selectedAttemptId?: string | null,
): AttemptTimelineSummary {
  if (attempts.length === 0) {
    return {
      totalAttempts: 0,
      firstAttemptId: null,
      latestAttemptId: null,
      bestAttemptId: null,
      previousAttemptId: null,
      latestScore: null,
      bestScore: null,
      firstScore: null,
      selectedScore: null,
      firstToLatestDelta: null,
      latestToBestDelta: null,
      selectedToLatestDelta: null,
      needsReviewCount: 0,
      cappedCount: 0,
      scoreTrend: "unknown",
    };
  }

  const first = attempts[0];
  const latest = attempts[attempts.length - 1];
  const previous = attempts.length >= 2 ? attempts[attempts.length - 2] : null;

  let best = attempts[0];
  for (const attempt of attempts) {
    if (attempt.overall_score > best.overall_score + 1e-9) {
      best = attempt;
    } else if (
      Math.abs(attempt.overall_score - best.overall_score) <= 1e-9 &&
      attempt.attempt_id < best.attempt_id
    ) {
      // Tie-break toward earliest best for stable UI.
      best = attempt;
    }
  }

  const firstScore = first.overall_score;
  const latestScore = latest.overall_score;
  const bestScore = best.overall_score;
  const firstToLatestDelta = delta(firstScore, latestScore);
  const latestToBestDelta = delta(latestScore, bestScore);
  const selectedScore = scoreForAttempt(attempts, selectedAttemptId ?? null);
  const selectedToLatestDelta = delta(selectedScore, latestScore);

  return {
    totalAttempts: attempts.length,
    firstAttemptId: first.attempt_id,
    latestAttemptId: latest.attempt_id,
    bestAttemptId: best.attempt_id,
    previousAttemptId: previous?.attempt_id ?? null,
    latestScore,
    bestScore,
    firstScore,
    selectedScore,
    firstToLatestDelta,
    latestToBestDelta,
    selectedToLatestDelta,
    needsReviewCount: attempts.filter((a) => a.needs_review).length,
    cappedCount: attempts.filter((a) => Boolean(a.cap_reason)).length,
    scoreTrend: trendFromDelta(firstToLatestDelta),
  };
}

/** CSS tone class for a score delta (green improvement, red regression). */
export function deltaToneClass(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return "text-[var(--sl-text-dim)]";
  }
  if (value > DELTA_EPSILON) {
    return "text-[var(--sl-emerald)]";
  }
  if (value < -DELTA_EPSILON) {
    return "text-[var(--sl-rose)]";
  }
  return "text-[var(--sl-text-dim)]";
}

/** Attempt immediately before `attemptId` in chronological order, if any. */
export function findPreviousAttemptId(
  attempts: AnswerAttemptSummary[],
  attemptId: string | null,
): string | null {
  if (!attemptId || attempts.length < 2) {
    return null;
  }
  const index = attempts.findIndex((a) => a.attempt_id === attemptId);
  if (index <= 0) {
    return null;
  }
  return attempts[index - 1].attempt_id;
}

/** Format a 0..1 delta as a signed percent string. */
export function formatScoreDelta(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  const sign = value > 0 ? "+" : "";
  return `${sign}${(value * 100).toFixed(1)}%`;
}

export type HistoryFilter =
  | "all"
  | "needs_review"
  | "passed"
  | "capped"
  | "has_notes"
  | "no_notes";

/** Extract learner answer text from attempt detail for side-by-side diff preview. */
export function extractAttemptAnswerText(detail: AnswerAttemptDetail | null | undefined): string | null {
  const text = detail?.answer_submission?.answer_text;
  if (typeof text !== "string") {
    return null;
  }
  const trimmed = text.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Filter attempt rows for History panel display. */
export function filterHistoryAttempts(
  attempts: AnswerAttemptSummary[],
  filter: HistoryFilter,
): AnswerAttemptSummary[] {
  switch (filter) {
    case "needs_review":
      return attempts.filter((a) => a.needs_review);
    case "passed":
      return attempts.filter((a) => !a.needs_review);
    case "capped":
      return attempts.filter((a) => Boolean(a.cap_reason));
    default:
      return attempts;
  }
}

/** Chronological neighbor within a (possibly filtered) visible attempt list. */
export function getAdjacentFilteredAttemptId(
  visibleAttempts: AnswerAttemptSummary[],
  currentId: string | null,
  direction: "next" | "prev",
): string | null {
  if (visibleAttempts.length === 0) {
    return null;
  }
  const index =
    currentId !== null
      ? visibleAttempts.findIndex((a) => a.attempt_id === currentId)
      : -1;
  if (direction === "next") {
    if (index < 0) {
      return visibleAttempts[0].attempt_id;
    }
    if (index >= visibleAttempts.length - 1) {
      return visibleAttempts[visibleAttempts.length - 1].attempt_id;
    }
    return visibleAttempts[index + 1].attempt_id;
  }
  if (index < 0) {
    return visibleAttempts[visibleAttempts.length - 1].attempt_id;
  }
  if (index <= 0) {
    return visibleAttempts[0].attempt_id;
  }
  return visibleAttempts[index - 1].attempt_id;
}
