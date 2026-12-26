/** Query params for Run Studio attempt selection and diff comparison. */
import type { AttemptTimelineSummary } from "@/lib/attempt-summary";
import type { HistoryFilter } from "@/lib/attempt-summary";

export type AttemptsTab = "submit" | "history" | "diff";

export type ComparePreset =
  | "first_latest"
  | "selected_best"
  | "selected_latest"
  | "previous_selected";

export interface AttemptQueryState {
  attemptId: string | null;
  fromAttemptId: string | null;
  toAttemptId: string | null;
  tab: AttemptsTab | null;
  filter: HistoryFilter | null;
  query: string | null;
  preset: ComparePreset | null;
}

export interface BuildAttemptQueryOptions {
  attemptId?: string | null;
  fromAttemptId?: string | null;
  toAttemptId?: string | null;
  tab?: AttemptsTab | null;
  filter?: HistoryFilter | null;
  query?: string | null;
  preset?: ComparePreset | null;
}

const VALID_TABS: AttemptsTab[] = ["submit", "history", "diff"];
const VALID_FILTERS: HistoryFilter[] = [
  "all",
  "needs_review",
  "passed",
  "capped",
  "has_notes",
  "no_notes",
];
const VALID_PRESETS: ComparePreset[] = [
  "first_latest",
  "selected_best",
  "selected_latest",
  "previous_selected",
];

type SearchParamsLike = URLSearchParams | { get: (key: string) => string | null; toString?: () => string };

function toURLSearchParams(currentParams: URLSearchParams | string): URLSearchParams {
  if (typeof currentParams === "string") {
    return new URLSearchParams(currentParams);
  }
  return new URLSearchParams(currentParams.toString());
}

function parseTabParam(value: string | null): AttemptsTab | null {
  if (!value || !VALID_TABS.includes(value as AttemptsTab)) {
    return null;
  }
  return value as AttemptsTab;
}

function parseFilterParam(value: string | null): HistoryFilter | null {
  if (!value || !VALID_FILTERS.includes(value as HistoryFilter)) {
    return null;
  }
  return value as HistoryFilter;
}

function parsePresetParam(value: string | null): ComparePreset | null {
  if (!value || !VALID_PRESETS.includes(value as ComparePreset)) {
    return null;
  }
  return value as ComparePreset;
}

function parseQueryParam(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Parse attempt / from / to / tab / filter / q / preset query params from the current URL. */
export function parseAttemptQuery(searchParams: SearchParamsLike): AttemptQueryState {
  return {
    attemptId: searchParams.get("attempt"),
    fromAttemptId: searchParams.get("from"),
    toAttemptId: searchParams.get("to"),
    tab: parseTabParam(searchParams.get("tab")),
    filter: parseFilterParam(searchParams.get("filter")),
    query: parseQueryParam(searchParams.get("q")),
    preset: parsePresetParam(searchParams.get("preset")),
  };
}

/**
 * Resolve the Attempts tab from URL state.
 * Explicit `tab` wins; otherwise from+to → diff, attempt only → history, else submit.
 */
export function resolveAttemptsTabFromQuery(state: AttemptQueryState): AttemptsTab {
  if (state.tab) {
    return state.tab;
  }
  if (state.fromAttemptId && state.toAttemptId) {
    return "diff";
  }
  if (state.preset) {
    return "diff";
  }
  if (state.attemptId) {
    return "history";
  }
  return "submit";
}

/** Resolve History filter from URL state; invalid/missing values fall back to `all`. */
export function resolveHistoryFilterFromQuery(state: AttemptQueryState): HistoryFilter {
  return state.filter ?? "all";
}

/** Resolve History search query from URL state; empty/missing → empty string. */
export function resolveHistorySearchFromQuery(state: AttemptQueryState): string {
  return state.query ?? "";
}

export interface ComparePair {
  fromAttemptId: string;
  toAttemptId: string;
}

/**
 * Derive a compare pair from a preset when explicit from/to are absent.
 * Returns null when the preset cannot be resolved (missing ids, invalid preset).
 */
export function deriveComparePairFromPreset(
  preset: ComparePreset | null,
  summary: AttemptTimelineSummary,
  selectedAttemptId: string | null,
): ComparePair | null {
  if (!preset) {
    return null;
  }

  switch (preset) {
    case "first_latest": {
      if (!summary.firstAttemptId || !summary.latestAttemptId) {
        return null;
      }
      return {
        fromAttemptId: summary.firstAttemptId,
        toAttemptId: summary.latestAttemptId,
      };
    }
    case "selected_latest": {
      if (!selectedAttemptId || !summary.latestAttemptId) {
        return null;
      }
      return {
        fromAttemptId: selectedAttemptId,
        toAttemptId: summary.latestAttemptId,
      };
    }
    case "selected_best": {
      if (!selectedAttemptId || !summary.bestAttemptId) {
        return null;
      }
      return {
        fromAttemptId: selectedAttemptId,
        toAttemptId: summary.bestAttemptId,
      };
    }
    case "previous_selected": {
      if (!summary.previousAttemptId || !selectedAttemptId) {
        return null;
      }
      return {
        fromAttemptId: summary.previousAttemptId,
        toAttemptId: selectedAttemptId,
      };
    }
    default: {
      const _exhaustive: never = preset;
      return _exhaustive;
    }
  }
}

/**
 * Merge attempt-related query params into existing params.
 * Pass `null` for a field to remove it; omit a field to leave it unchanged.
 */
export function buildAttemptQuery(
  currentParams: URLSearchParams | string,
  options: BuildAttemptQueryOptions,
): URLSearchParams {
  const params = toURLSearchParams(currentParams);

  if ("attemptId" in options) {
    if (options.attemptId) {
      params.set("attempt", options.attemptId);
    } else {
      params.delete("attempt");
    }
  }
  if ("fromAttemptId" in options) {
    if (options.fromAttemptId) {
      params.set("from", options.fromAttemptId);
    } else {
      params.delete("from");
    }
  }
  if ("toAttemptId" in options) {
    if (options.toAttemptId) {
      params.set("to", options.toAttemptId);
    } else {
      params.delete("to");
    }
  }
  if ("tab" in options) {
    if (options.tab) {
      params.set("tab", options.tab);
    } else {
      params.delete("tab");
    }
  }
  if ("filter" in options) {
    if (options.filter && options.filter !== "all") {
      params.set("filter", options.filter);
    } else {
      params.delete("filter");
    }
  }
  if ("query" in options) {
    const trimmed = options.query?.trim() ?? "";
    if (trimmed) {
      params.set("q", trimmed);
    } else {
      params.delete("q");
    }
  }
  if ("preset" in options) {
    if (options.preset) {
      params.set("preset", options.preset);
    } else {
      params.delete("preset");
    }
  }

  return params;
}

/** Remove attempt selection/compare params while preserving unrelated params (incl. tab/filter/q). */
export function clearAttemptQuery(currentParams: URLSearchParams | string): URLSearchParams {
  const params = toURLSearchParams(currentParams);
  params.delete("attempt");
  params.delete("from");
  params.delete("to");
  params.delete("preset");
  return params;
}

function buildRunStudioPath(runId: string, params: URLSearchParams): string {
  const query = params.toString();
  return `/runs/${encodeURIComponent(runId)}${query ? `?${query}` : ""}`;
}

function buildRunStudioUrl(runId: string, params: URLSearchParams): string {
  if (typeof window === "undefined") {
    return buildRunStudioPath(runId, params);
  }
  const url = new URL(window.location.href);
  url.pathname = `/runs/${runId}`;
  url.search = params.toString();
  return url.toString();
}

/** Build a shareable Run Studio URL for a specific attempt (optional compare pins). */
export function buildAttemptDeepLink(
  runId: string,
  attemptId: string,
  options?: {
    fromAttemptId?: string | null;
    toAttemptId?: string | null;
    tab?: AttemptsTab | null;
    filter?: HistoryFilter | null;
    query?: string | null;
    preset?: ComparePreset | null;
  },
): string {
  const base = typeof window === "undefined" ? "" : window.location.search;
  const params = buildAttemptQuery(base, {
    attemptId,
    fromAttemptId: options?.fromAttemptId ?? undefined,
    toAttemptId: options?.toAttemptId ?? undefined,
    tab: options?.tab ?? "history",
    filter: options?.filter ?? undefined,
    query: options?.query ?? undefined,
    preset: options?.preset ?? undefined,
  });
  return buildRunStudioUrl(runId, params);
}

/** Build a shareable compare URL (from/to pins; attempt optional). */
export function buildCompareDeepLink(
  runId: string,
  fromAttemptId: string,
  toAttemptId: string,
  options?: {
    attemptId?: string | null;
    tab?: AttemptsTab | null;
    filter?: HistoryFilter | null;
    query?: string | null;
    preset?: ComparePreset | null;
  },
): string {
  const base = typeof window === "undefined" ? "" : window.location.search;
  const params = buildAttemptQuery(base, {
    attemptId: options?.attemptId ?? undefined,
    fromAttemptId,
    toAttemptId,
    tab: options?.tab ?? "diff",
    filter: options?.filter ?? undefined,
    query: options?.query ?? undefined,
    preset: options?.preset ?? undefined,
  });
  return buildRunStudioUrl(runId, params);
}

/** Build a shareable workspace URL including attempt, compare, tab, filter, search, and preset state. */
export function buildWorkspaceDeepLink(
  runId: string,
  state: {
    attemptId?: string | null;
    fromAttemptId?: string | null;
    toAttemptId?: string | null;
    tab?: AttemptsTab | null;
    filter?: HistoryFilter | null;
    query?: string | null;
    preset?: ComparePreset | null;
  },
  currentParams?: URLSearchParams | string,
): string {
  const base =
    currentParams !== undefined
      ? currentParams
      : typeof window === "undefined"
        ? ""
        : window.location.search;

  const params = buildAttemptQuery(base, {
    attemptId: state.attemptId ?? undefined,
    fromAttemptId: state.fromAttemptId ?? undefined,
    toAttemptId: state.toAttemptId ?? undefined,
    tab: state.tab ?? undefined,
    filter: state.filter ?? undefined,
    query: state.query ?? undefined,
    preset: state.preset ?? undefined,
  });
  return buildRunStudioUrl(runId, params);
}

/** Map quick-compare UI actions to URL preset tokens. */
export function comparePresetForQuickAction(
  fromId: string | null,
  toId: string | null,
  summary: AttemptTimelineSummary,
  selectedAttemptId: string | null,
): ComparePreset | null {
  if (!fromId || !toId) {
    return null;
  }
  if (fromId === summary.firstAttemptId && toId === summary.latestAttemptId) {
    return "first_latest";
  }
  if (fromId === selectedAttemptId && toId === summary.latestAttemptId) {
    return "selected_latest";
  }
  if (fromId === selectedAttemptId && toId === summary.bestAttemptId) {
    return "selected_best";
  }
  if (fromId === summary.previousAttemptId && toId === selectedAttemptId) {
    return "previous_selected";
  }
  return null;
}
