import { describe, expect, it } from "vitest";

import {
  normalizeCreateRunRequest,
  selectDefaultSourcePack,
  validateCreateRunForm,
  type PackChoice,
} from "@/lib/create-run";

describe("validateCreateRunForm", () => {
  it("requires a non-empty topic", () => {
    const result = validateCreateRunForm({
      topic: "   ",
      sourcePack: "pqc_v1",
      difficulty: 2,
      lessonFormat: "architecture_review",
      retrievalMode: "hybrid",
      modelMode: "deterministic",
    });
    expect(result.ok).toBe(false);
    expect(result.topicError).toMatch(/topic/i);
  });

  it("requires a source pack", () => {
    const result = validateCreateRunForm({
      topic: "PQC migration",
      sourcePack: "",
      difficulty: 2,
      lessonFormat: "architecture_review",
      retrievalMode: "hybrid",
      modelMode: "deterministic",
    });
    expect(result.ok).toBe(false);
    expect(result.sourcePackError).toMatch(/source pack/i);
  });
});

describe("normalizeCreateRunRequest", () => {
  it("trims topic and maps form fields to API request", () => {
    const request = normalizeCreateRunRequest({
      topic: "  harvest-now risk  ",
      sourcePack: "pqc_v1",
      difficulty: 4,
      lessonFormat: "threat_model",
      retrievalMode: "hybrid",
      modelMode: "deterministic",
    });
    expect(request).toEqual({
      topic: "harvest-now risk",
      source_pack: "pqc_v1",
      difficulty: 4,
      lesson_format: "threat_model",
      retrieval_mode: "hybrid",
      model_mode: "deterministic",
    });
  });
});

describe("selectDefaultSourcePack", () => {
  const packs: PackChoice[] = [
    { packName: "ai_safety_v1", installed: true, valid: true, passRate: 1, required: false },
    { packName: "pqc_v1", installed: true, valid: true, passRate: 1, required: true },
  ];

  it("prefers pqc_v1 when valid", () => {
    expect(selectDefaultSourcePack(packs)).toBe("pqc_v1");
  });

  it("falls back to first valid pack when pqc_v1 is invalid", () => {
    const withoutPqc: PackChoice[] = [
      { packName: "pqc_v1", installed: false, valid: false, passRate: null, required: true },
      { packName: "ai_safety_v1", installed: true, valid: true, passRate: 0.9, required: false },
    ];
    expect(selectDefaultSourcePack(withoutPqc)).toBe("ai_safety_v1");
  });
});
