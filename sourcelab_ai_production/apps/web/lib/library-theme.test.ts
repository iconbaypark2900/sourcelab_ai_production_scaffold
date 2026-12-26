import { describe, expect, it } from "vitest";

import {
  buildCollectionCardModel,
  buildStudyJournalSummary,
  buildStudyPathSteps,
  groupCollectionsBySection,
  groupCollectionsByShelf,
  isTemplatePack,
  LIBRARY_CREATION_STAGES,
  mapEvidenceForDrawer,
  shelfIdForPack,
  STUDY_SET_TERMS,
} from "@/lib/library-theme";
import type { SourcePackInfo } from "@/lib/types";

function mockPack(overrides: Partial<SourcePackInfo> = {}): SourcePackInfo {
  return {
    pack_name: "pqc_v1",
    version: "1.0.0",
    title: "Post-Quantum Cryptography Migration Pack",
    description: "Curated sources for PQC migration",
    source_count: 7,
    eval_count: 4,
    ...overrides,
  };
}

describe("library-theme", () => {
  it("maps pqc_v1 to quantum_cyber shelf", () => {
    expect(shelfIdForPack("pqc_v1")).toBe("quantum_cyber");
    expect(shelfIdForPack("ai_safety_v1")).toBe("ai_safety");
  });

  it("detects template packs", () => {
    expect(isTemplatePack("TEMPLATE")).toBe(true);
    expect(isTemplatePack("pqc_v1")).toBe(false);
  });

  it("assigns strict badge to pqc_v1", () => {
    const model = buildCollectionCardModel(
      mockPack(),
      { installed: true, pack_name: "pqc_v1", version: "1", total_sources: 7, installed_count: 7, installed_sources: [], error: null },
      { valid: true, errors: [], warnings: [] },
      1,
    );
    expect(model.badge).toBe("strict");
    expect(model.section).toBe("strict_release");
    expect(model.readyToStudy).toBe(true);
  });

  it("assigns needs_sources when not installed", () => {
    const model = buildCollectionCardModel(
      mockPack({ pack_name: "ai_safety_v1" }),
      null,
      { valid: false, errors: ["missing"], warnings: [] },
      null,
    );
    expect(model.badge).toBe("needs_sources");
    expect(model.section).toBe("collection_health");
  });

  it("groups collections by shelf hiding template", () => {
    const pqc = buildCollectionCardModel(
      mockPack(),
      { installed: true, pack_name: "pqc_v1", version: "1", total_sources: 7, installed_count: 7, installed_sources: [], error: null },
      { valid: true, errors: [], warnings: [] },
      1,
    );
    const template = buildCollectionCardModel(
      mockPack({ pack_name: "TEMPLATE", title: "Template" }),
      null,
      { valid: false, errors: [], warnings: [] },
      null,
    );
    const shelves = groupCollectionsByShelf([pqc, template]);
    expect(shelves.some((s) => s.shelf.id === "quantum_cyber")).toBe(true);
    expect(shelves.flatMap((s) => s.collections).some((c) => c.pack.pack_name === "TEMPLATE")).toBe(
      false,
    );
  });

  it("groups by section", () => {
    const pqc = buildCollectionCardModel(
      mockPack(),
      { installed: true, pack_name: "pqc_v1", version: "1", total_sources: 7, installed_count: 7, installed_sources: [], error: null },
      { valid: true, errors: [], warnings: [] },
      1,
    );
    const sections = groupCollectionsBySection([pqc]);
    expect(sections.strict_release).toHaveLength(1);
  });

  it("maps evidence chunks for drawer", () => {
    const items = mapEvidenceForDrawer([
      {
        chunk_id: "c1",
        source_id: "nist_pqc",
        title: "NIST PQC overview",
        trust_tier: "A",
        score: 0.9,
        text_preview: "Preview text",
      },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0].label).toBe("Excerpt 1");
    expect(items[0].preview).toBe("Preview text");
  });

  it("builds study journal summary", () => {
    const summary = buildStudyJournalSummary([], {
      totalAttempts: 0,
      latestScore: null,
      bestScore: null,
      needsReviewCount: 0,
    });
    expect(summary.headline).toMatch(/first answer/i);

    const withAttempts = buildStudyJournalSummary(
      [
        {
          attempt_id: "a1",
          created_at: "2026-01-01",
          overall_score: 0.8,
          uncapped_score: 0.8,
          rubric_alignment_score: 0.9,
          needs_review: false,
          cap_reason: "",
          next_task_focus: "",
        },
      ],
      { totalAttempts: 1, latestScore: 0.8, bestScore: 0.8, needsReviewCount: 0 },
    );
    expect(withAttempts.totalAttempts).toBe(1);
  });

  it("builds study path steps", () => {
    const steps = buildStudyPathSteps({
      hasLesson: true,
      hasChunks: true,
      proofPassed: true,
      hasAttempts: false,
    });
    expect(steps.find((s) => s.id === "journal")?.status).toBe("active");
    expect(steps.find((s) => s.id === "proof")?.status).toBe("complete");
  });

  it("exports library creation stages and study set terms", () => {
    expect(LIBRARY_CREATION_STAGES[0]).toMatch(/Opening collection/i);
    expect(STUDY_SET_TERMS.batch).toBe("Study Set");
  });
});
