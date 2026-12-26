/**
 * History panel filter + search helpers (Run Studio v1.8).
 * Pure functions — no I/O.
 */

import { filterHistoryAttempts, type HistoryFilter } from "@/lib/attempt-summary";
import type { AnswerAttemptSummary } from "@/lib/types";

export interface HistorySearchContext {
  getNote?: (attemptId: string) => string;
  hasNote?: (attemptId: string) => boolean;
}

/** Case-insensitive match against attempt id, cap reason, next-task focus, and note text. */
export function attemptMatchesSearchQuery(
  attempt: AnswerAttemptSummary,
  query: string,
  ctx: HistorySearchContext = {},
): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  const haystacks: string[] = [
    attempt.attempt_id,
    attempt.cap_reason ?? "",
    attempt.next_task_focus ?? "",
  ];

  if (ctx.getNote) {
    haystacks.push(ctx.getNote(attempt.attempt_id));
  }

  return haystacks.some((value) => value.toLowerCase().includes(normalized));
}

/** Apply history filter including note-aware variants. */
export function filterHistoryAttemptsWithNotes(
  attempts: AnswerAttemptSummary[],
  filter: HistoryFilter,
  hasNote?: (attemptId: string) => boolean,
): AnswerAttemptSummary[] {
  switch (filter) {
    case "has_notes":
      return attempts.filter((a) => hasNote?.(a.attempt_id) ?? false);
    case "no_notes":
      return attempts.filter((a) => !(hasNote?.(a.attempt_id) ?? false));
    default:
      return filterHistoryAttempts(attempts, filter);
  }
}

/** Filter then search — the visible attempt list for History keyboard nav and export. */
export function getVisibleHistoryAttempts(
  attempts: AnswerAttemptSummary[],
  filter: HistoryFilter,
  query: string,
  ctx: HistorySearchContext = {},
): AnswerAttemptSummary[] {
  const filtered = filterHistoryAttemptsWithNotes(attempts, filter, ctx.hasNote);
  const normalized = query.trim();
  if (!normalized) {
    return filtered;
  }
  return filtered.filter((attempt) => attemptMatchesSearchQuery(attempt, normalized, ctx));
}

/** Count attempts in the full list that have a non-empty local note. */
export function countAttemptsWithNotes(
  attempts: AnswerAttemptSummary[],
  hasNote?: (attemptId: string) => boolean,
): number {
  if (!hasNote) {
    return 0;
  }
  return attempts.filter((a) => hasNote(a.attempt_id)).length;
}

/** Count notes among visible attempts (for workspace summary / filtered export). */
export function countVisibleNotes(
  visibleAttempts: AnswerAttemptSummary[],
  hasNote?: (attemptId: string) => boolean,
): number {
  if (!hasNote) {
    return 0;
  }
  return visibleAttempts.filter((a) => hasNote(a.attempt_id)).length;
}
