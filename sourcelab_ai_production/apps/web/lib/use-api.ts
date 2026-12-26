"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { SourceLabApiError } from "@/lib/sourcelab-api";

export interface AsyncState<T> {
  data: T | null;
  error: SourceLabApiError | null;
  loading: boolean;
  reload: () => void;
}

/**
 * Run an async API call on mount (and whenever `deps` change), tracking
 * loading/error/data and exposing a manual `reload`. Errors are normalized to
 * SourceLabApiError so callers can distinguish connection failures.
 */
export function useApi<T>(loader: () => Promise<T>, deps: readonly unknown[] = []): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<SourceLabApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [nonce, setNonce] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    run()
      .then((result) => {
        if (active && mounted.current) {
          setData(result);
        }
      })
      .catch((err: unknown) => {
        if (!active || !mounted.current) {
          return;
        }
        if (err instanceof SourceLabApiError) {
          setError(err);
        } else {
          setError(
            new SourceLabApiError({
              message: err instanceof Error ? err.message : "Unexpected error",
              status: -1,
            }),
          );
        }
      })
      .finally(() => {
        if (active && mounted.current) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [run, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  return { data, error, loading, reload };
}
