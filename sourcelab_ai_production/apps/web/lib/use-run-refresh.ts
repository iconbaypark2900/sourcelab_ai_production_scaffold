"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { SourceLabApiError } from "@/lib/sourcelab-api";

export interface RunRefreshState<T> {
  /** Latest successfully-loaded data. Retained across failed refreshes. */
  data: T | null;
  /** Most recent error (kept while cached `data` is still shown). */
  error: SourceLabApiError | null;
  /** True during the very first load, before any data is available. */
  loading: boolean;
  /** True while a background refresh runs and data is already on screen. */
  refreshing: boolean;
  /** Timestamp of the last successful load. */
  lastUpdated: Date | null;
  autoRefresh: boolean;
  setAutoRefresh: (on: boolean) => void;
  /** Manual refresh — always runs, even while auto-refresh is paused. */
  refresh: () => void;
  intervalMs: number;
}

interface RunRefreshOptions {
  intervalMs?: number;
  initialAutoRefresh?: boolean;
}

/**
 * Polling loader for the Run Studio.
 *
 * - Manual refresh + an auto-refresh toggle (default interval 5s).
 * - Auto-refresh pauses on error (so we never hammer a down backend) and while
 *   the tab is hidden (visibilitychange); it resumes on a successful manual
 *   refresh or when the tab becomes visible again.
 * - On a failed refresh the previous `data` is retained so the page can keep
 *   cached content on screen instead of blanking out.
 *
 * No WebSockets — HTTP polling only, against the FastAPI source of truth.
 */
export function useRunRefresh<T>(
  loader: () => Promise<T>,
  deps: readonly unknown[] = [],
  options: RunRefreshOptions = {},
): RunRefreshState<T> {
  const intervalMs = options.intervalMs ?? 5000;

  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<SourceLabApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(options.initialAutoRefresh ?? false);
  const [nonce, setNonce] = useState(0);

  const mounted = useRef(true);
  const inFlight = useRef(false);
  const dataRef = useRef<T | null>(null);
  dataRef.current = data;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps);

  const load = useCallback(async () => {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    if (dataRef.current !== null) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const result = await run();
      if (!mounted.current) {
        return;
      }
      setData(result);
      setError(null);
      setLastUpdated(new Date());
    } catch (err: unknown) {
      if (!mounted.current) {
        return;
      }
      setError(
        err instanceof SourceLabApiError
          ? err
          : new SourceLabApiError({
              message: err instanceof Error ? err.message : "Unexpected error",
              status: -1,
            }),
      );
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
      inFlight.current = false;
    }
  }, [run]);

  // Reset and run a fresh initial load whenever the target (deps -> run) changes.
  useEffect(() => {
    setData(null);
    dataRef.current = null;
    setError(null);
    setLastUpdated(null);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  // Manual refresh trigger (skip the initial 0 value handled above).
  useEffect(() => {
    if (nonce === 0) {
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  // Auto-refresh interval — paused on error and while the tab is hidden.
  useEffect(() => {
    if (!autoRefresh) {
      return;
    }

    const tick = () => {
      if (error) {
        return; // pause on error
      }
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return; // pause while tab is inactive
      }
      void load();
    };

    const timer = setInterval(tick, intervalMs);

    const onVisibility = () => {
      if (document.visibilityState === "visible" && !error) {
        void load();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoRefresh, error, intervalMs, load]);

  const refresh = useCallback(() => setNonce((value) => value + 1), []);

  return {
    data,
    error,
    loading,
    refreshing,
    lastUpdated,
    autoRefresh,
    setAutoRefresh,
    refresh,
    intervalMs,
  };
}
