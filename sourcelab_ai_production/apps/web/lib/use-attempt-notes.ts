"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export interface AttemptNoteEntry {
  note: string;
  updated_at: string;
}

export type AttemptNotesStore = Record<string, AttemptNoteEntry>;

export const ATTEMPT_NOTES_EXPORT_VERSION = 1;

export interface AttemptNotesExportPayload {
  version: number;
  exported_at: string;
  notes: AttemptNotesStore;
}

export interface FilteredAttemptNotesExportPayload extends AttemptNotesExportPayload {
  run_id: string;
  filter: string;
  query: string;
  total_notes_exported: number;
  source: "localStorage";
}

/** localStorage key for private attempt notes on a run. */
export function attemptNotesStorageKey(runId: string): string {
  return `sourcelab:run:${runId}:attempt-notes`;
}

function isValidNoteEntry(value: unknown): value is AttemptNoteEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const entry = value as Record<string, unknown>;
  return typeof entry.note === "string" && typeof entry.updated_at === "string";
}

function isValidNotesStore(value: unknown): value is AttemptNotesStore {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every(isValidNoteEntry);
}

/** Validate an exported notes payload shape. */
export function validateAttemptNotesPayload(payload: unknown): payload is AttemptNotesExportPayload {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return false;
  }
  const record = payload as Record<string, unknown>;
  return (
    record.version === ATTEMPT_NOTES_EXPORT_VERSION &&
    typeof record.exported_at === "string" &&
    isValidNotesStore(record.notes)
  );
}

/** Parse stored JSON safely; returns empty object on missing or invalid data. */
export function parseAttemptNotes(raw: string | null): AttemptNotesStore {
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (validateAttemptNotesPayload(parsed)) {
      return parsed.notes;
    }
    if (isValidNotesStore(parsed)) {
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

export function serializeAttemptNotes(store: AttemptNotesStore): string {
  return JSON.stringify(store);
}

export function hasAttemptNote(store: AttemptNotesStore, attemptId: string): boolean {
  const entry = store[attemptId];
  return Boolean(entry?.note?.trim());
}

/** Export notes as a versioned JSON document (browser-only annotations). */
export function exportAttemptNotes(notes: AttemptNotesStore): string {
  const payload: AttemptNotesExportPayload = {
    version: ATTEMPT_NOTES_EXPORT_VERSION,
    exported_at: new Date().toISOString(),
    notes,
  };
  return JSON.stringify(payload, null, 2);
}

/** Export notes for visible attempts only, with filter/search metadata. */
export function exportFilteredAttemptNotes(
  notes: AttemptNotesStore,
  visibleAttemptIds: string[],
  metadata: {
    runId: string;
    filter: string;
    query: string;
  },
): string {
  const filteredNotes: AttemptNotesStore = {};
  for (const attemptId of visibleAttemptIds) {
    const entry = notes[attemptId];
    if (entry?.note?.trim()) {
      filteredNotes[attemptId] = entry;
    }
  }

  const payload: FilteredAttemptNotesExportPayload = {
    version: ATTEMPT_NOTES_EXPORT_VERSION,
    exported_at: new Date().toISOString(),
    run_id: metadata.runId,
    filter: metadata.filter,
    query: metadata.query,
    total_notes_exported: Object.keys(filteredNotes).length,
    source: "localStorage",
    notes: filteredNotes,
  };
  return JSON.stringify(payload, null, 2);
}

/** Parse and validate an exported notes JSON file; throws on invalid input. */
export function importAttemptNotes(jsonText: string): AttemptNotesStore {
  const parsed: unknown = JSON.parse(jsonText);
  if (validateAttemptNotesPayload(parsed)) {
    return parsed.notes;
  }
  if (isValidNotesStore(parsed)) {
    return parsed;
  }
  throw new Error("Invalid attempt notes export format");
}

/** Merge imported notes; newer `updated_at` wins per attempt id. */
export function mergeAttemptNotes(
  existing: AttemptNotesStore,
  imported: AttemptNotesStore,
): AttemptNotesStore {
  const merged: AttemptNotesStore = { ...existing };
  for (const [attemptId, entry] of Object.entries(imported)) {
    const current = merged[attemptId];
    if (!current || entry.updated_at >= current.updated_at) {
      merged[attemptId] = entry;
    }
  }
  return merged;
}

export function clearAttemptNotesStore(): AttemptNotesStore {
  return {};
}

export interface UseAttemptNotesResult {
  notes: AttemptNotesStore;
  getNote: (attemptId: string) => string;
  saveNote: (attemptId: string, note: string) => void;
  hasNote: (attemptId: string) => boolean;
  lastSavedAt: string | null;
  exportNotesJson: () => string;
  importNotesJson: (jsonText: string) => { ok: true } | { ok: false; error: string };
  clearAllNotes: () => void;
}

/**
 * Browser-only private notes for answer attempts (not synced, not proof artifacts).
 */
export function useAttemptNotes(runId: string): UseAttemptNotesResult {
  const storageKey = attemptNotesStorageKey(runId);
  const [notes, setNotes] = useState<AttemptNotesStore>({});
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const raw = window.localStorage.getItem(storageKey);
    setNotes(parseAttemptNotes(raw));
    setHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") {
      return;
    }
    window.localStorage.setItem(storageKey, serializeAttemptNotes(notes));
  }, [notes, storageKey, hydrated]);

  const getNote = useCallback(
    (attemptId: string) => notes[attemptId]?.note ?? "",
    [notes],
  );

  const saveNote = useCallback((attemptId: string, note: string) => {
    const trimmed = note.trim();
    const updatedAt = new Date().toISOString();
    setNotes((prev) => {
      if (!trimmed) {
        if (!(attemptId in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[attemptId];
        return next;
      }
      return {
        ...prev,
        [attemptId]: { note: trimmed, updated_at: updatedAt },
      };
    });
    setLastSavedAt(updatedAt);
  }, []);

  const hasNoteFn = useCallback(
    (attemptId: string) => hasAttemptNote(notes, attemptId),
    [notes],
  );

  const exportNotesJson = useCallback(() => exportAttemptNotes(notes), [notes]);

  const importNotesJson = useCallback((jsonText: string) => {
    try {
      const imported = importAttemptNotes(jsonText);
      setNotes((prev) => mergeAttemptNotes(prev, imported));
      setLastSavedAt(new Date().toISOString());
      return { ok: true as const };
    } catch (err: unknown) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Import failed",
      };
    }
  }, []);

  const clearAllNotes = useCallback(() => {
    setNotes(clearAttemptNotesStore());
    setLastSavedAt(new Date().toISOString());
  }, []);

  return useMemo(
    () => ({
      notes,
      getNote,
      saveNote,
      hasNote: hasNoteFn,
      lastSavedAt,
      exportNotesJson,
      importNotesJson,
      clearAllNotes,
    }),
    [notes, getNote, saveNote, hasNoteFn, lastSavedAt, exportNotesJson, importNotesJson, clearAllNotes],
  );
}
