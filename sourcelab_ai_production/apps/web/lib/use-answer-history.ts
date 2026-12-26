"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  computeAttemptTimelineSummary,
  type AttemptTimelineSummary,
} from "@/lib/attempt-summary";
import { getAnswerAttempt, getAnswerHistory, SourceLabApiError } from "@/lib/sourcelab-api";
import type { AnswerAttemptDetail, AnswerAttemptSummary } from "@/lib/types";

export interface UseAnswerHistoryOptions {
  /** Bump to force a history reload (e.g. after submit). */
  refreshKey?: number;
  /** Initial attempt from URL deep-link; validated once history loads. */
  initialAttemptId?: string | null;
  /** Called when deep-link attempt id is invalid after history loads. */
  onInvalidAttemptId?: (attemptId: string) => void;
}

export interface UseAnswerHistoryResult {
  attempts: AnswerAttemptSummary[];
  loading: boolean;
  error: SourceLabApiError | null;
  selectedAttemptId: string | null;
  selectedAttemptDetail: AnswerAttemptDetail | null;
  detailLoading: boolean;
  detailError: SourceLabApiError | null;
  summary: AttemptTimelineSummary;
  invalidAttemptWarning: string | null;
  refresh: () => void;
  selectAttempt: (attemptId: string) => void;
  clearSelection: () => void;
  selectNext: () => void;
  selectPrevious: () => void;
  selectFirst: () => void;
  selectLatest: () => void;
}

/** Chronological neighbor for keyboard navigation. */
export function getAdjacentAttemptId(
  attempts: AnswerAttemptSummary[],
  currentId: string | null,
  direction: "next" | "prev",
): string | null {
  return adjacentAttemptId(attempts, currentId, direction);
}

function adjacentAttemptId(
  attempts: AnswerAttemptSummary[],
  currentId: string | null,
  direction: "next" | "prev",
): string | null {
  if (attempts.length === 0) {
    return null;
  }
  const index =
    currentId !== null
      ? attempts.findIndex((a) => a.attempt_id === currentId)
      : -1;
  if (direction === "next") {
    if (index < 0) {
      return attempts[0].attempt_id;
    }
    if (index >= attempts.length - 1) {
      return attempts[attempts.length - 1].attempt_id;
    }
    return attempts[index + 1].attempt_id;
  }
  if (index < 0) {
    return attempts[attempts.length - 1].attempt_id;
  }
  if (index <= 0) {
    return attempts[0].attempt_id;
  }
  return attempts[index - 1].attempt_id;
}

/**
 * Shared answer-history state for Run Studio v1.5.
 * Single fetch for attempt list; detail loaded on selection.
 */
export function useAnswerHistory(
  runId: string,
  options: UseAnswerHistoryOptions = {},
): UseAnswerHistoryResult {
  const { refreshKey = 0, initialAttemptId, onInvalidAttemptId } = options;

  const [attempts, setAttempts] = useState<AnswerAttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SourceLabApiError | null>(null);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [selectedAttemptDetail, setSelectedAttemptDetail] = useState<AnswerAttemptDetail | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<SourceLabApiError | null>(null);
  const [invalidAttemptWarning, setInvalidAttemptWarning] = useState<string | null>(null);
  const [historyNonce, setHistoryNonce] = useState(0);

  const deepLinkApplied = useRef(false);
  const pendingDeepLink = useRef(initialAttemptId ?? null);

  useEffect(() => {
    pendingDeepLink.current = initialAttemptId ?? null;
    deepLinkApplied.current = false;
  }, [runId, initialAttemptId]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const history = await getAnswerHistory(runId);
      setAttempts(history.attempts);

      if (history.attempts.length === 0) {
        setSelectedAttemptId(null);
        setSelectedAttemptDetail(null);
        setInvalidAttemptWarning(null);
        return;
      }

      const latest = history.attempts[history.attempts.length - 1];

      if (!deepLinkApplied.current && pendingDeepLink.current) {
        deepLinkApplied.current = true;
        const deepLinkId = pendingDeepLink.current;
        const valid = history.attempts.some((a) => a.attempt_id === deepLinkId);
        if (valid) {
          setSelectedAttemptId(deepLinkId);
          setInvalidAttemptWarning(null);
        } else {
          setSelectedAttemptId(latest.attempt_id);
          setInvalidAttemptWarning(`Attempt "${deepLinkId}" not found — showing latest.`);
          onInvalidAttemptId?.(deepLinkId);
        }
        return;
      }

      setSelectedAttemptId((prev) => {
        if (prev && history.attempts.some((a) => a.attempt_id === prev)) {
          return prev;
        }
        return latest.attempt_id;
      });
    } catch (err: unknown) {
      setError(
        err instanceof SourceLabApiError
          ? err
          : new SourceLabApiError({
              message: err instanceof Error ? err.message : "Failed to load history",
              status: -1,
            }),
      );
    } finally {
      setLoading(false);
    }
  }, [runId, onInvalidAttemptId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, refreshKey, historyNonce]);

  useEffect(() => {
    if (!selectedAttemptId) {
      setSelectedAttemptDetail(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);

    getAnswerAttempt(runId, selectedAttemptId)
      .then((result) => {
        if (!cancelled) {
          setSelectedAttemptDetail(result);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setSelectedAttemptDetail(null);
          setDetailError(
            err instanceof SourceLabApiError
              ? err
              : new SourceLabApiError({
                  message: err instanceof Error ? err.message : "Failed to load attempt detail",
                  status: -1,
                }),
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [runId, selectedAttemptId]);

  const summary = useMemo(
    () => computeAttemptTimelineSummary(attempts, selectedAttemptId),
    [attempts, selectedAttemptId],
  );

  const refresh = useCallback(() => {
    setHistoryNonce((n) => n + 1);
  }, []);

  const selectAttempt = useCallback((attemptId: string) => {
    setInvalidAttemptWarning(null);
    setSelectedAttemptId(attemptId);
  }, []);

  const clearSelection = useCallback(() => {
    setInvalidAttemptWarning(null);
    if (attempts.length > 0) {
      setSelectedAttemptId(attempts[attempts.length - 1].attempt_id);
    } else {
      setSelectedAttemptId(null);
    }
  }, [attempts]);

  const selectNext = useCallback(() => {
    const next = adjacentAttemptId(attempts, selectedAttemptId, "next");
    if (next) {
      selectAttempt(next);
    }
  }, [attempts, selectedAttemptId, selectAttempt]);

  const selectPrevious = useCallback(() => {
    const prev = adjacentAttemptId(attempts, selectedAttemptId, "prev");
    if (prev) {
      selectAttempt(prev);
    }
  }, [attempts, selectedAttemptId, selectAttempt]);

  const selectFirst = useCallback(() => {
    if (attempts.length > 0) {
      selectAttempt(attempts[0].attempt_id);
    }
  }, [attempts, selectAttempt]);

  const selectLatest = useCallback(() => {
    if (attempts.length > 0) {
      selectAttempt(attempts[attempts.length - 1].attempt_id);
    }
  }, [attempts, selectAttempt]);

  return {
    attempts,
    loading,
    error,
    selectedAttemptId,
    selectedAttemptDetail,
    detailLoading,
    detailError,
    summary,
    invalidAttemptWarning,
    refresh,
    selectAttempt,
    clearSelection,
    selectNext,
    selectPrevious,
    selectFirst,
    selectLatest,
  };
}

/** True when keyboard shortcuts should be ignored (user is typing). */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}
