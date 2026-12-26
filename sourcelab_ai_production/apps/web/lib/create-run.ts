import type { CreateLessonRunRequest } from "@/lib/types";

export interface CreateRunFormState {
  topic: string;
  sourcePack: string;
  difficulty: number;
  lessonFormat: CreateLessonRunRequest["lesson_format"];
  retrievalMode: CreateLessonRunRequest["retrieval_mode"];
  modelMode: CreateLessonRunRequest["model_mode"];
}

export interface PackChoice {
  packName: string;
  installed: boolean;
  valid: boolean;
  passRate: number | null;
  required: boolean;
}

export interface CreateRunFormValidation {
  ok: boolean;
  topicError?: string;
  sourcePackError?: string;
}

const FIELD_CLASS =
  "w-full rounded-xl border border-[var(--sl-border)] bg-[rgba(4,7,16,0.6)] px-3 py-2 text-sm text-[var(--sl-text)] placeholder:text-[var(--sl-text-faint)] focus:border-[rgba(34,211,238,0.5)] focus:outline-none";

export const CREATE_RUN_FIELD_CLASS = FIELD_CLASS;

export const LESSON_FORMAT_OPTIONS: Array<{
  value: CreateLessonRunRequest["lesson_format"];
  label: string;
}> = [
  { value: "architecture_review", label: "Architecture review" },
  { value: "implementation_plan", label: "Implementation plan" },
  { value: "concept_lesson", label: "Concept lesson" },
  { value: "threat_model", label: "Threat model" },
  { value: "quiz", label: "Quiz" },
];

export const RETRIEVAL_MODE_OPTIONS: Array<{
  value: CreateLessonRunRequest["retrieval_mode"];
  label: string;
  supported: boolean;
  note?: string;
}> = [
  { value: "hybrid", label: "Hybrid (local vector index)", supported: true },
  {
    value: "keyword",
    label: "Keyword",
    supported: false,
    note: "Recorded in run manifest; execution uses the local hybrid index today.",
  },
  {
    value: "vector",
    label: "Vector",
    supported: false,
    note: "Recorded in run manifest; execution uses the local hybrid index today.",
  },
];

export const MODEL_MODE_OPTIONS: Array<{
  value: CreateLessonRunRequest["model_mode"];
  label: string;
  supported: boolean;
  note?: string;
}> = [
  { value: "deterministic", label: "Deterministic (default)", supported: true },
  {
    value: "local",
    label: "Local LLM",
    supported: false,
    note: "Requires a configured local model router; use CLI overrides for now.",
  },
  {
    value: "ollama",
    label: "Ollama",
    supported: false,
    note: "Requires Ollama backend availability; not wired in Run Studio v1.9.",
  },
  {
    value: "openai_compatible",
    label: "OpenAI-compatible",
    supported: false,
    note: "Requires compatible endpoint configuration; not wired in Run Studio v1.9.",
  },
];

export const CREATE_RUN_PIPELINE_STAGES = [
  "Source pack",
  "Retrieval",
  "Lesson generation",
  "Verification",
  "Proof bundle",
  "Learning-ready",
] as const;

export function validateCreateRunForm(form: CreateRunFormState): CreateRunFormValidation {
  const topic = form.topic.trim();
  if (!topic) {
    return { ok: false, topicError: "Topic is required." };
  }
  if (!form.sourcePack.trim()) {
    return { ok: false, sourcePackError: "Choose an installed source pack." };
  }
  if (form.difficulty < 1 || form.difficulty > 5) {
    return { ok: false, topicError: "Difficulty must be between 1 and 5." };
  }
  return { ok: true };
}

export function normalizeCreateRunRequest(form: CreateRunFormState): CreateLessonRunRequest {
  return {
    topic: form.topic.trim(),
    source_pack: form.sourcePack.trim(),
    difficulty: form.difficulty,
    lesson_format: form.lessonFormat,
    retrieval_mode: form.retrievalMode,
    model_mode: form.modelMode,
  };
}

export function selectDefaultSourcePack(packs: PackChoice[]): string {
  const pqc = packs.find((pack) => pack.packName === "pqc_v1" && pack.valid);
  if (pqc) {
    return pqc.packName;
  }
  const firstValid = packs.find((pack) => pack.valid);
  return firstValid?.packName ?? packs[0]?.packName ?? "pqc_v1";
}
