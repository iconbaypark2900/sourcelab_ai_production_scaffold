import { describe, expect, it } from "vitest";

import {
  attemptNotesStorageKey,
  clearAttemptNotesStore,
  exportAttemptNotes,
  exportFilteredAttemptNotes,
  hasAttemptNote,
  importAttemptNotes,
  mergeAttemptNotes,
  parseAttemptNotes,
  serializeAttemptNotes,
  validateAttemptNotesPayload,
} from "@/lib/use-attempt-notes";

describe("attemptNotesStorageKey", () => {
  it("uses run-scoped localStorage key", () => {
    expect(attemptNotesStorageKey("run_abc")).toBe("sourcelab:run:run_abc:attempt-notes");
  });
});

describe("parseAttemptNotes", () => {
  it("returns empty object for null or invalid JSON", () => {
    expect(parseAttemptNotes(null)).toEqual({});
    expect(parseAttemptNotes("not-json")).toEqual({});
    expect(parseAttemptNotes("[]")).toEqual({});
  });

  it("parses valid note store", () => {
    const raw = JSON.stringify({
      attempt_001: { note: "check grounding", updated_at: "2026-01-01T00:00:00Z" },
    });
    expect(parseAttemptNotes(raw)).toEqual({
      attempt_001: { note: "check grounding", updated_at: "2026-01-01T00:00:00Z" },
    });
  });

  it("parses versioned export payload from localStorage", () => {
    const raw = exportAttemptNotes({
      attempt_001: { note: "saved", updated_at: "2026-01-01T00:00:00Z" },
    });
    expect(parseAttemptNotes(raw)).toEqual({
      attempt_001: { note: "saved", updated_at: "2026-01-01T00:00:00Z" },
    });
  });
});

describe("serializeAttemptNotes", () => {
  it("round-trips through parse", () => {
    const store = {
      attempt_002: { note: "review cap", updated_at: "2026-02-01T12:00:00Z" },
    };
    expect(parseAttemptNotes(serializeAttemptNotes(store))).toEqual(store);
  });
});

describe("hasAttemptNote", () => {
  it("detects non-empty notes only", () => {
    const store = {
      attempt_001: { note: "  hello ", updated_at: "2026-01-01T00:00:00Z" },
      attempt_002: { note: "   ", updated_at: "2026-01-01T00:00:00Z" },
    };
    expect(hasAttemptNote(store, "attempt_001")).toBe(true);
    expect(hasAttemptNote(store, "attempt_002")).toBe(false);
    expect(hasAttemptNote(store, "attempt_999")).toBe(false);
  });
});

describe("exportAttemptNotes", () => {
  it("exports versioned payload shape", () => {
    const store = {
      attempt_001: { note: "note", updated_at: "2026-01-01T00:00:00Z" },
    };
    const parsed: unknown = JSON.parse(exportAttemptNotes(store));
    expect(validateAttemptNotesPayload(parsed)).toBe(true);
    if (validateAttemptNotesPayload(parsed)) {
      expect(parsed.notes).toEqual(store);
      expect(parsed.version).toBe(1);
      expect(typeof parsed.exported_at).toBe("string");
    }
  });
});

describe("exportFilteredAttemptNotes", () => {
  it("exports only visible attempt notes with metadata", () => {
    const store = {
      attempt_001: { note: "visible note", updated_at: "2026-01-01T00:00:00Z" },
      attempt_002: { note: "hidden note", updated_at: "2026-01-02T00:00:00Z" },
      attempt_003: { note: "   ", updated_at: "2026-01-03T00:00:00Z" },
    };
    const json = exportFilteredAttemptNotes(store, ["attempt_001", "attempt_003"], {
      runId: "run_demo",
      filter: "has_notes",
      query: "visible",
    });
    const parsed = JSON.parse(json) as Record<string, unknown>;
    expect(parsed.run_id).toBe("run_demo");
    expect(parsed.filter).toBe("has_notes");
    expect(parsed.query).toBe("visible");
    expect(parsed.total_notes_exported).toBe(1);
    expect(parsed.source).toBe("localStorage");
    expect(parsed.notes).toEqual({
      attempt_001: { note: "visible note", updated_at: "2026-01-01T00:00:00Z" },
    });
  });
});

describe("importAttemptNotes", () => {
  it("imports valid export payload", () => {
    const store = {
      attempt_001: { note: "imported", updated_at: "2026-03-01T00:00:00Z" },
    };
    const result = importAttemptNotes(exportAttemptNotes(store));
    expect(result).toEqual(store);
  });

  it("imports raw store for backward compatibility", () => {
    const store = {
      attempt_002: { note: "legacy", updated_at: "2026-02-01T00:00:00Z" },
    };
    expect(importAttemptNotes(JSON.stringify(store))).toEqual(store);
  });

  it("rejects invalid payload", () => {
    expect(() => importAttemptNotes('{"version":99}')).toThrow(/Invalid attempt notes export format/);
    expect(() => importAttemptNotes("not-json")).toThrow();
  });
});

describe("mergeAttemptNotes", () => {
  it("keeps newer updated_at per attempt id", () => {
    const existing = {
      attempt_001: { note: "old", updated_at: "2026-01-01T00:00:00Z" },
      attempt_002: { note: "keep", updated_at: "2026-06-01T00:00:00Z" },
    };
    const imported = {
      attempt_001: { note: "newer", updated_at: "2026-06-01T00:00:00Z" },
      attempt_002: { note: "stale", updated_at: "2026-01-01T00:00:00Z" },
      attempt_003: { note: "added", updated_at: "2026-06-01T00:00:00Z" },
    };
    expect(mergeAttemptNotes(existing, imported)).toEqual({
      attempt_001: { note: "newer", updated_at: "2026-06-01T00:00:00Z" },
      attempt_002: { note: "keep", updated_at: "2026-06-01T00:00:00Z" },
      attempt_003: { note: "added", updated_at: "2026-06-01T00:00:00Z" },
    });
  });
});

describe("clearAttemptNotesStore", () => {
  it("returns an empty store", () => {
    expect(clearAttemptNotesStore()).toEqual({});
  });
});

describe("validateAttemptNotesPayload", () => {
  it("rejects malformed payloads", () => {
    expect(validateAttemptNotesPayload(null)).toBe(false);
    expect(validateAttemptNotesPayload({ version: 1 })).toBe(false);
    expect(
      validateAttemptNotesPayload({
        version: 1,
        exported_at: "2026-01-01T00:00:00Z",
        notes: { bad: { note: 1, updated_at: "x" } },
      }),
    ).toBe(false);
  });
});
