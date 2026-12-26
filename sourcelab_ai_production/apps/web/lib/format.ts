/**
 * Pure formatting helpers for the Run Studio UI.
 *
 * Kept dependency-free and deterministic so they are trivially unit-testable.
 */

const EM_DASH = "\u2014";

/** Format a 0..1 score as a percent string, or em-dash when absent. */
export function formatScore(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return EM_DASH;
  }
  return `${(value * 100).toFixed(digits)}%`;
}

/** Format an already-0..100 percentage. */
export function formatPercent(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return EM_DASH;
  }
  return `${value.toFixed(digits)}%`;
}

/** Format a raw number, or em-dash when absent. */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return EM_DASH;
  }
  return new Intl.NumberFormat("en-US").format(value);
}

/** Human-readable byte size. */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) {
    return EM_DASH;
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let size = bytes / 1024;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

/** Shorten a sha256 hash for display. */
export function shortHash(sha: string | null | undefined, length = 10): string {
  if (!sha) {
    return EM_DASH;
  }
  return sha.slice(0, length);
}

/** Format an ISO timestamp into a readable local string. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return EM_DASH;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Relative "time ago" string from an ISO timestamp. */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) {
    return EM_DASH;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 0) {
    return "just now";
  }
  const thresholds: Array<[number, string]> = [
    [60, "s"],
    [60, "m"],
    [24, "h"],
    [7, "d"],
  ];
  let value = seconds;
  let unit = "s";
  for (const [step, label] of thresholds) {
    if (value < step) {
      unit = label;
      break;
    }
    value = Math.floor(value / step);
    unit = label;
  }
  return `${value}${unit} ago`;
}

/** Convert snake_case / kebab-case into Title Case. */
export function humanize(value: string | null | undefined): string {
  if (!value) {
    return EM_DASH;
  }
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/** Truncate a string to a max length with an ellipsis. */
export function truncate(value: string | null | undefined, max = 120): string {
  if (!value) {
    return "";
  }
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, max - 1).trimEnd()}\u2026`;
}

/** Clamp a number into the [min, max] range. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Format a boolean-ish flag into a readable label. */
export function formatBool(
  value: boolean | null | undefined,
  truthy = "Yes",
  falsy = "No",
  unknown = EM_DASH,
): string {
  if (value === null || value === undefined) {
    return unknown;
  }
  return value ? truthy : falsy;
}

export const DASH = EM_DASH;
