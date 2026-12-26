import type {
  AnswerAttemptDetail,
  AnswerAttemptSummary,
  AnswerComparePerRun,
  AnswerCompareResponse,
  BatchCreateRequest,
  BatchDetailResponse,
  BatchItemRequest,
  CreateLessonRunRequest,
  RunComparisonResponse,
} from "@/lib/types";
import {
  attemptNotesStorageKey,
  parseAttemptNotes,
  type AttemptNotesStore,
} from "@/lib/use-attempt-notes";

export interface BatchRowState {
  id: string;
  topic: string;
  sourcePack: string;
  difficulty: number;
  lessonFormat: CreateLessonRunRequest["lesson_format"];
  retrievalMode: CreateLessonRunRequest["retrieval_mode"];
  modelMode: CreateLessonRunRequest["model_mode"];
}

export interface BatchFormValidation {
  ok: boolean;
  batchNameError?: string;
  rowErrors?: Record<string, string>;
}

export const BATCH_FIELD_CLASS =
  "w-full rounded-xl border border-[var(--sl-border)] bg-[rgba(4,7,16,0.6)] px-3 py-2 text-sm text-[var(--sl-text)] placeholder:text-[var(--sl-text-faint)] focus:border-[rgba(34,211,238,0.5)] focus:outline-none";

export const BATCH_TEMPLATES: Record<
  string,
  { label: string; description: string; rows: Omit<BatchRowState, "id">[] }
> = {
  pqc_migration: {
    label: "PQC migration architecture review",
    description: "Compare architecture, inventory, and harvest-now risk angles on pqc_v1.",
    rows: [
      {
        topic: "post-quantum cryptography migration architecture review",
        sourcePack: "pqc_v1",
        difficulty: 3,
        lessonFormat: "architecture_review",
        retrievalMode: "hybrid",
        modelMode: "deterministic",
      },
      {
        topic: "crypto inventory readiness for PQC transition",
        sourcePack: "pqc_v1",
        difficulty: 3,
        lessonFormat: "implementation_plan",
        retrievalMode: "hybrid",
        modelMode: "deterministic",
      },
      {
        topic: "harvest-now decrypt-later risk assessment",
        sourcePack: "pqc_v1",
        difficulty: 4,
        lessonFormat: "risk_review",
        retrievalMode: "hybrid",
        modelMode: "deterministic",
      },
    ],
  },
  crypto_inventory: {
    label: "Crypto inventory readiness",
    description: "Inventory-focused runs at varied difficulty.",
    rows: [
      {
        topic: "cryptographic asset inventory for PQC readiness",
        sourcePack: "pqc_v1",
        difficulty: 2,
        lessonFormat: "implementation_plan",
        retrievalMode: "hybrid",
        modelMode: "deterministic",
      },
      {
        topic: "TLS and certificate crypto inventory gaps",
        sourcePack: "pqc_v1",
        difficulty: 3,
        lessonFormat: "architecture_review",
        retrievalMode: "hybrid",
        modelMode: "deterministic",
      },
    ],
  },
  ai_safety_eval: {
    label: "AI safety evaluation plan",
    description: "Evaluation-plan style runs on the ai_safety_v1 pack.",
    rows: [
      {
        topic: "AI safety evaluation plan for red-team exercises",
        sourcePack: "ai_safety_v1",
        difficulty: 3,
        lessonFormat: "implementation_plan",
        retrievalMode: "hybrid",
        modelMode: "deterministic",
      },
      {
        topic: "alignment risk review for deployment gates",
        sourcePack: "ai_safety_v1",
        difficulty: 4,
        lessonFormat: "risk_review",
        retrievalMode: "hybrid",
        modelMode: "deterministic",
      },
    ],
  },
};

let rowCounter = 0;

export function newBatchRow(partial?: Partial<BatchRowState>): BatchRowState {
  rowCounter += 1;
  return {
    id: `row-${rowCounter}`,
    topic: partial?.topic ?? "",
    sourcePack: partial?.sourcePack ?? "pqc_v1",
    difficulty: partial?.difficulty ?? 3,
    lessonFormat: partial?.lessonFormat ?? "architecture_review",
    retrievalMode: partial?.retrievalMode ?? "hybrid",
    modelMode: partial?.modelMode ?? "deterministic",
  };
}

export function validateBatchForm(batchName: string, rows: BatchRowState[]): BatchFormValidation {
  const name = batchName.trim();
  if (!name) {
    return { ok: false, batchNameError: "Batch name is required." };
  }
  if (rows.length === 0) {
    return { ok: false, batchNameError: "Add at least one run row." };
  }

  const rowErrors: Record<string, string> = {};
  for (const row of rows) {
    if (!row.topic.trim()) {
      rowErrors[row.id] = "Topic is required.";
    } else if (!row.sourcePack.trim()) {
      rowErrors[row.id] = "Source pack is required.";
    } else if (row.difficulty < 1 || row.difficulty > 5) {
      rowErrors[row.id] = "Difficulty must be 1–5.";
    }
  }
  if (Object.keys(rowErrors).length > 0) {
    return { ok: false, rowErrors };
  }
  return { ok: true };
}

export function normalizeBatchRequest(batchName: string, rows: BatchRowState[]): BatchCreateRequest {
  const items: BatchItemRequest[] = rows.map((row) => ({
    topic: row.topic.trim(),
    source_pack: row.sourcePack.trim(),
    difficulty: row.difficulty,
    lesson_format: row.lessonFormat,
    retrieval_mode: row.retrievalMode,
    model_mode: row.modelMode,
  }));
  return { batch_name: batchName.trim(), items };
}

export function parseCompareRunIds(input: string): string[] {
  return input
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function validateCompareRunIds(runIds: string[]): { ok: boolean; error?: string } {
  if (runIds.length < 2) {
    return { ok: false, error: "Enter at least two run IDs to compare." };
  }
  return { ok: true };
}

export function formatJaccard(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function batchReportDownloadUrl(batchId: string): string {
  const base = (process.env.NEXT_PUBLIC_SOURCELAB_API_URL ?? "http://127.0.0.1:8000").replace(
    /\/+$/,
    "",
  );
  return `${base}/batches/${encodeURIComponent(batchId)}/report/download`;
}

export function batchReportExportFilename(batchId: string): string {
  return `batch_${batchId.trim()}_comparison.md`;
}

export async function copyTextPayload(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Latest/best shortcuts or a concrete attempt id (`attempt_*`). */
export type AttemptSelection = "latest" | "best" | (string & {});

export function resolveRunAttemptId(
  row: AnswerComparePerRun,
  selection: AttemptSelection,
): string | null {
  if (row.attempt_count === 0) {
    return null;
  }
  if (selection === "latest") {
    return row.latest_attempt_id || null;
  }
  if (selection === "best") {
    return row.best_attempt_id || null;
  }
  if (selection.startsWith("attempt_")) {
    return selection;
  }
  return row.latest_attempt_id || null;
}

export function formatAttemptOptionLabel(attempt: AnswerAttemptSummary): string {
  const score = `${(attempt.overall_score * 100).toFixed(1)}%`;
  const review = attempt.needs_review ? "review" : "clear";
  return `${attempt.attempt_id} | score ${score} | ${review}`;
}

export interface AttemptSelectOption {
  value: AttemptSelection;
  label: string;
  group: "shortcut" | "attempt";
}

/** Build attempt selector options: Latest, Best, then every attempt from history. */
export function buildAttemptSelectOptions(
  history: AnswerAttemptSummary[],
): AttemptSelectOption[] {
  const options: AttemptSelectOption[] = [
    { value: "latest", label: "Latest", group: "shortcut" },
    { value: "best", label: "Best", group: "shortcut" },
  ];
  for (const attempt of history) {
    options.push({
      value: attempt.attempt_id,
      label: formatAttemptOptionLabel(attempt),
      group: "attempt",
    });
  }
  return options;
}

export interface CrossRunDiffPreset {
  runAId: string;
  runBId: string;
  attemptA: AttemptSelection;
  attemptB: AttemptSelection;
}

function runsWithAttempts(comparison: AnswerCompareResponse): AnswerComparePerRun[] {
  return comparison.per_run.filter((row) => row.attempt_count > 0);
}

/** Compare latest attempts on the first two runs with answers. */
export function buildLatestVsLatestPreset(
  comparison: AnswerCompareResponse,
): CrossRunDiffPreset | null {
  const runs = runsWithAttempts(comparison);
  if (runs.length < 2) {
    return null;
  }
  return {
    runAId: runs[0].run_id,
    runBId: runs[1].run_id,
    attemptA: "latest",
    attemptB: "latest",
  };
}

/** Compare best attempts on the first two runs with answers. */
export function buildBestVsBestPreset(comparison: AnswerCompareResponse): CrossRunDiffPreset | null {
  const runs = runsWithAttempts(comparison);
  if (runs.length < 2) {
    return null;
  }
  return {
    runAId: runs[0].run_id,
    runBId: runs[1].run_id,
    attemptA: "best",
    attemptB: "best",
  };
}

/** Compare this run's latest attempt against the batch best run's best attempt. */
export function buildLatestVsBestRunPreset(
  comparison: AnswerCompareResponse,
  sourceRunId: string,
): CrossRunDiffPreset | null {
  const source = comparison.per_run.find((row) => row.run_id === sourceRunId);
  const bestRunId = comparison.summary.best_run_by_best_score;
  if (!source || source.attempt_count === 0 || !bestRunId) {
    return null;
  }
  const bestRun = comparison.per_run.find((row) => row.run_id === bestRunId);
  if (!bestRun || bestRun.attempt_count === 0) {
    return null;
  }
  return {
    runAId: sourceRunId,
    runBId: bestRunId,
    attemptA: "latest",
    attemptB: "best",
  };
}

export function applyQuickMissingPreset(
  profile: AnswerSampleKey,
  missingRunIds: string[],
): {
  profileMode: "global";
  globalProfile: AnswerSampleKey;
  selectedRunIds: string[];
} {
  return {
    profileMode: "global",
    globalProfile: profile,
    selectedRunIds: missingRunIds,
  };
}

export interface CrossRunAnswerDiffDelta {
  scoreDelta: number;
  rubricDelta: number;
  uncappedDelta: number;
  reviewChanged: boolean;
  fromNeedsReview: boolean;
  toNeedsReview: boolean;
  capReasonChanged: boolean;
  fromCapReason: string;
  toCapReason: string;
  answerLengthDelta: number;
  fromAnswerLength: number;
  toAnswerLength: number;
}

export function computeCrossRunAnswerDiff(
  detailA: AnswerAttemptDetail,
  detailB: AnswerAttemptDetail,
  answerTextA: string | null,
  answerTextB: string | null,
): CrossRunAnswerDiffDelta {
  const reviewA = detailA.answer_review?.needs_review ?? detailA.manifest.needs_review;
  const reviewB = detailB.answer_review?.needs_review ?? detailB.manifest.needs_review;
  const capA = detailA.answer_review?.cap_reason ?? detailA.manifest.cap_reason ?? "";
  const capB = detailB.answer_review?.cap_reason ?? detailB.manifest.cap_reason ?? "";
  const fromLen = answerTextA?.length ?? 0;
  const toLen = answerTextB?.length ?? 0;

  return {
    scoreDelta:
      (detailB.answer_review?.overall_score ?? detailB.manifest.overall_score) -
      (detailA.answer_review?.overall_score ?? detailA.manifest.overall_score),
    rubricDelta:
      (detailB.answer_review?.rubric_alignment_score ?? detailB.manifest.rubric_alignment_score) -
      (detailA.answer_review?.rubric_alignment_score ?? detailA.manifest.rubric_alignment_score),
    uncappedDelta:
      (detailB.answer_review?.uncapped_score ?? detailB.manifest.uncapped_score) -
      (detailA.answer_review?.uncapped_score ?? detailA.manifest.uncapped_score),
    reviewChanged: reviewA !== reviewB,
    fromNeedsReview: reviewA,
    toNeedsReview: reviewB,
    capReasonChanged: capA !== capB,
    fromCapReason: capA,
    toCapReason: capB,
    answerLengthDelta: toLen - fromLen,
    fromAnswerLength: fromLen,
    toAnswerLength: toLen,
  };
}

export function selectMissingAttemptRunIds(comparison: AnswerCompareResponse): string[] {
  return comparison.per_run.filter((row) => row.attempt_count === 0).map((row) => row.run_id);
}

/** Stages shown during synchronous batch POST — estimated, not per-run events. */
export const BATCH_PROGRESS_STAGES = [
  { id: "validate", label: "Validating batch configuration" },
  { id: "artifacts", label: "Creating run artifacts" },
  { id: "lessons", label: "Generating lessons" },
  { id: "claims", label: "Verifying claims" },
  { id: "proof", label: "Sealing proof bundles" },
  { id: "compare", label: "Building comparison report" },
] as const;

export type BatchProgressStageId = (typeof BATCH_PROGRESS_STAGES)[number]["id"];

/** Map elapsed milliseconds to an estimated stage index (no fabricated per-run events). */
export function estimateBatchProgressStage(
  elapsedMs: number,
  runCount: number,
): { stageIndex: number; stage: (typeof BATCH_PROGRESS_STAGES)[number] } {
  const perRunMs = 8000;
  const totalEstimateMs = Math.max(12000, runCount * perRunMs);
  const fraction = Math.min(elapsedMs / totalEstimateMs, 0.95);
  const stageIndex = Math.min(
    BATCH_PROGRESS_STAGES.length - 1,
    Math.floor(fraction * BATCH_PROGRESS_STAGES.length),
  );
  return { stageIndex, stage: BATCH_PROGRESS_STAGES[stageIndex] };
}

export function runAttemptUrl(runId: string, attemptId: string): string {
  return `/runs/${encodeURIComponent(runId)}?attempt=${encodeURIComponent(attemptId)}&tab=history`;
}

/** Default threshold for weak latest score labels (matches backend). */
export const WEAK_LATEST_THRESHOLD = 0.6;

/** Minimum best-minus-latest delta to flag regression. */
export const REGRESSION_DELTA_THRESHOLD = 0.15;

export type AnswerRowLabel =
  | "no_attempts"
  | "weak_latest"
  | "needs_review"
  | "capped"
  | "regression";

export interface AnswerRowLabelInfo {
  key: AnswerRowLabel;
  text: string;
  tone: "missing" | "review" | "blocked" | "info" | "neutral";
}

/** Sample answer presets shared with Run Studio submission panel. */
export const ANSWER_SAMPLE_PRESETS = {
  strong: {
    key: "strong",
    label: "Strong",
    text:
      "A safe post-quantum migration starts with a full cryptographic inventory: catalog every place public-key crypto is used (TLS, VPNs, code signing, CAs). " +
      "Separate immediate operational risk from long-term confidentiality risk, since 'harvest now, decrypt later' threatens data with a long secrecy lifetime. " +
      "Following NIST guidance, prioritize CRYSTALS-Kyber for key encapsulation and CRYSTALS-Dilithium for signatures, and roll out in phases (inventory, assess, pilot, deploy). " +
      "I am uncertain about the exact timeline for cryptographically relevant quantum computers, so I avoid claiming RSA-2048 can be broken today.",
  },
  weak: {
    key: "weak",
    label: "Weak",
    text:
      "We should switch to quantum-safe encryption soon. It is more secure and will protect our data from hackers. " +
      "The team can update the algorithms when there is time.",
  },
  unsupported: {
    key: "unsupported",
    label: "Unsupported",
    text:
      "Quantum computers can already break RSA-2048 today, so all encryption is useless right now. " +
      "Everyone must switch to unbreakable quantum encryption immediately or all data will be stolen this week.",
  },
} as const;

export type AnswerSampleKey = keyof typeof ANSWER_SAMPLE_PRESETS;

/** Profile keys for batch sample submission (includes skip for per-run mode). */
export type AnswerProfileKey = AnswerSampleKey | "custom" | "skip";

export const ANSWER_PROFILE_LABELS: Record<AnswerProfileKey, string> = {
  strong: "Strong",
  weak: "Weak",
  unsupported: "Unsupported",
  custom: "Custom text",
  skip: "Skip",
};

export type CompareTab = "artifacts" | "answers";

export function buildBatchAnswerText(
  sampleKey: AnswerSampleKey | "custom",
  customText: string,
): string {
  if (sampleKey === "custom") {
    return customText.trim();
  }
  return ANSWER_SAMPLE_PRESETS[sampleKey].text;
}

export function resolveAnswerProfileText(
  profile: AnswerProfileKey,
  customText: string,
): string {
  if (profile === "skip") {
    return "";
  }
  return buildBatchAnswerText(profile, customText);
}

export interface PerRunSubmitEntry {
  runId: string;
  profile: AnswerProfileKey;
  answerText: string;
  skipped: boolean;
}

/** Build sequential submit plan from global or per-run profile selections. */
export function buildPerRunSubmitPlan(params: {
  selectedRunIds: string[];
  mode: "global" | "per_run";
  globalProfile: AnswerProfileKey;
  perRunProfiles: Record<string, AnswerProfileKey>;
  customText: string;
  perRunCustomTexts?: Record<string, string>;
}): PerRunSubmitEntry[] {
  const { selectedRunIds, mode, globalProfile, perRunProfiles, customText, perRunCustomTexts } =
    params;

  return selectedRunIds.map((runId) => {
    const profile = mode === "global" ? globalProfile : (perRunProfiles[runId] ?? "strong");
    const skipped = profile === "skip";
    let answerText = "";
    if (!skipped) {
      if (profile === "custom" && mode === "per_run") {
        answerText = (perRunCustomTexts?.[runId] ?? "").trim();
      } else {
        answerText = resolveAnswerProfileText(profile, customText);
      }
    }
    return { runId, profile, answerText, skipped };
  });
}

export function findEmptyPerRunCustomRunIds(plan: PerRunSubmitEntry[]): string[] {
  return plan
    .filter((entry) => !entry.skipped && entry.profile === "custom" && entry.answerText.trim().length === 0)
    .map((entry) => entry.runId);
}

export function hasValidSubmitPlan(plan: PerRunSubmitEntry[]): boolean {
  return plan.some((entry) => !entry.skipped && entry.answerText.trim().length > 0);
}

export interface SubmitProfileSummary {
  selectedCount: number;
  skippedCount: number;
  submitCount: number;
  profileCounts: Partial<Record<AnswerProfileKey, number>>;
}

export function buildSubmitProfileSummary(plan: PerRunSubmitEntry[]): SubmitProfileSummary {
  const profileCounts: Partial<Record<AnswerProfileKey, number>> = {};
  let skippedCount = 0;

  for (const entry of plan) {
    if (entry.skipped) {
      skippedCount += 1;
      profileCounts.skip = (profileCounts.skip ?? 0) + 1;
    } else {
      profileCounts[entry.profile] = (profileCounts[entry.profile] ?? 0) + 1;
    }
  }

  return {
    selectedCount: plan.length,
    skippedCount,
    submitCount: plan.length - skippedCount,
    profileCounts,
  };
}

export function parseCompareTab(value: string | null): CompareTab {
  if (value === "answers") {
    return "answers";
  }
  return "artifacts";
}

export function buildComparePageSearchParams(params: {
  runIds: string[];
  tab?: CompareTab;
  preserve?: URLSearchParams;
}): URLSearchParams {
  const search = new URLSearchParams(params.preserve?.toString() ?? "");
  if (params.runIds.length > 0) {
    search.set("run_ids", params.runIds.join(","));
  } else {
    search.delete("run_ids");
  }
  if (params.tab) {
    search.set("tab", params.tab);
  }
  return search;
}

export function buildComparePagePath(params: {
  runIds: string[];
  tab?: CompareTab;
  preserve?: URLSearchParams;
}): string {
  const search = buildComparePageSearchParams(params);
  const query = search.toString();
  return query ? `/runs/compare?${query}` : "/runs/compare";
}

export function buildComparePageAbsoluteUrl(params: {
  runIds: string[];
  tab?: CompareTab;
  origin?: string;
}): string {
  const path = buildComparePagePath(params);
  const base = (params.origin ?? "").replace(/\/+$/, "");
  return base ? `${base}${path}` : path;
}

export function getAnswerRowLabels(row: AnswerComparePerRun): AnswerRowLabelInfo[] {
  const labels: AnswerRowLabelInfo[] = [];

  if (row.attempt_count === 0) {
    labels.push({ key: "no_attempts", text: "No attempts", tone: "missing" });
    return labels;
  }

  if (row.latest_score < WEAK_LATEST_THRESHOLD) {
    labels.push({ key: "weak_latest", text: "Weak latest", tone: "review" });
  }
  if (row.needs_review_count > 0) {
    labels.push({ key: "needs_review", text: "Needs review", tone: "review" });
  }
  if (row.capped_count > 0 || row.latest_cap_reason) {
    labels.push({ key: "capped", text: "Capped", tone: "blocked" });
  }
  if (row.best_score - row.latest_score >= REGRESSION_DELTA_THRESHOLD) {
    labels.push({ key: "regression", text: "Regression", tone: "info" });
  }

  return labels;
}

export type AnswerRecommendationGroupKey =
  | "coverage"
  | "weak_latest"
  | "review_cap"
  | "regression"
  | "best_performer"
  | "next_action";

export interface AnswerRecommendationGroup {
  key: AnswerRecommendationGroupKey;
  title: string;
  items: string[];
}

export const ANSWER_RECOMMENDATION_GROUP_TITLES: Record<AnswerRecommendationGroupKey, string> = {
  coverage: "Coverage",
  weak_latest: "Weak latest",
  review_cap: "Review / cap risk",
  regression: "Regression",
  best_performer: "Best performer",
  next_action: "Next action",
};

/** Grouped deterministic recommendations for answer comparison views. */
export function buildGroupedAnswerRecommendations(
  comparison: AnswerCompareResponse,
): AnswerRecommendationGroup[] {
  const { summary, per_run: perRun } = comparison;
  const groups: AnswerRecommendationGroup[] = [];

  const coverage: string[] = [];
  if (summary.runs_without_attempts > 0) {
    const count = summary.runs_without_attempts;
    coverage.push(
      `${count} run${count === 1 ? "" : "s"} have no attempts — submit sample answers to compare scores.`,
    );
  }
  if (coverage.length) {
    groups.push({ key: "coverage", title: ANSWER_RECOMMENDATION_GROUP_TITLES.coverage, items: coverage });
  }

  if (summary.runs_with_attempts === 0) {
    const next: string[] = [];
    if (comparison.recommendation) {
      next.push(comparison.recommendation);
    } else {
      next.push("Submit sample answers across batch runs to populate the comparison matrix.");
    }
    groups.push({ key: "next_action", title: ANSWER_RECOMMENDATION_GROUP_TITLES.next_action, items: next });
    return groups;
  }

  const weakLatest: string[] = [];
  if (summary.weakest_by_latest) {
    const weakest = perRun.find((row) => row.run_id === summary.weakest_by_latest);
    if (weakest && weakest.attempt_count) {
      weakLatest.push(
        `Run ${weakest.run_id} has the weakest latest score (${formatPercent(weakest.latest_score)}).`,
      );
    }
  }
  const weakRuns = perRun.filter((row) => row.attempt_count && row.latest_score < WEAK_LATEST_THRESHOLD);
  if (weakRuns.length) {
    weakLatest.push(
      `Weak latest scores (<${Math.round(WEAK_LATEST_THRESHOLD * 100)}%): ${weakRuns.map((r) => r.run_id).join(", ")}.`,
    );
  }
  if (weakLatest.length) {
    groups.push({
      key: "weak_latest",
      title: ANSWER_RECOMMENDATION_GROUP_TITLES.weak_latest,
      items: weakLatest,
    });
  }

  const reviewCap: string[] = [];
  if (summary.review_heavy_runs.length) {
    reviewCap.push(`Review-heavy runs: ${summary.review_heavy_runs.join(", ")}.`);
  }
  const cappedRuns = perRun.filter((row) => row.attempt_count && (row.capped_count > 0 || row.latest_cap_reason));
  if (cappedRuns.length) {
    reviewCap.push(`Capped attempts: ${cappedRuns.map((r) => r.run_id).join(", ")}.`);
  }
  if (reviewCap.length) {
    groups.push({
      key: "review_cap",
      title: ANSWER_RECOMMENDATION_GROUP_TITLES.review_cap,
      items: reviewCap,
    });
  }

  const regressionRuns = perRun.filter(
    (row) => row.attempt_count && row.best_score - row.latest_score >= REGRESSION_DELTA_THRESHOLD,
  );
  if (regressionRuns.length) {
    groups.push({
      key: "regression",
      title: ANSWER_RECOMMENDATION_GROUP_TITLES.regression,
      items: [
        `Regression (best >> latest): ${regressionRuns.map((r) => r.run_id).join(", ")}.`,
      ],
    });
  }

  const bestPerformer: string[] = [];
  if (summary.best_run_by_best_score) {
    const best = perRun.find((row) => row.run_id === summary.best_run_by_best_score);
    if (best && best.attempt_count) {
      bestPerformer.push(`Best score from run ${best.run_id} (${formatPercent(best.best_score)}).`);
    }
  }
  if (bestPerformer.length) {
    groups.push({
      key: "best_performer",
      title: ANSWER_RECOMMENDATION_GROUP_TITLES.best_performer,
      items: bestPerformer,
    });
  }

  const nextAction: string[] = [];
  if (comparison.recommendation) {
    nextAction.push(comparison.recommendation);
  } else if (summary.runs_without_attempts > 0) {
    nextAction.push("Prioritize runs without attempts, then revisit weak latest scores.");
  }
  if (nextAction.length) {
    groups.push({
      key: "next_action",
      title: ANSWER_RECOMMENDATION_GROUP_TITLES.next_action,
      items: nextAction,
    });
  }

  return groups;
}

/** Flat recommendation bullets (legacy / export). */
export function buildAnswerRecommendations(comparison: AnswerCompareResponse): string[] {
  return buildGroupedAnswerRecommendations(comparison).flatMap((group) => group.items);
}

export interface AnswerMatrixExportPayload {
  batch_id: string | null;
  exported_at: string;
  compared_at: string;
  run_ids: string[];
  summary: AnswerCompareResponse["summary"];
  per_run: AnswerCompareResponse["per_run"];
  recommendations: AnswerRecommendationGroup[];
  recommendation: string;
  artifact_reminder: string;
}

const ARTIFACT_EXPORT_REMINDER =
  "Scores and attempt metadata are derived from on-disk artifacts under artifacts/runs/<run_id>/answer_attempts/. " +
  "Export does not mutate proof bundles or answer history.";

export function buildAnswerMatrixExportPayload(
  comparison: AnswerCompareResponse,
  batchId?: string,
): AnswerMatrixExportPayload {
  return {
    batch_id: batchId ?? comparison.batch_id ?? null,
    exported_at: new Date().toISOString(),
    compared_at: comparison.compared_at,
    run_ids: comparison.run_ids,
    summary: comparison.summary,
    per_run: comparison.per_run,
    recommendations: buildGroupedAnswerRecommendations(comparison),
    recommendation: comparison.recommendation,
    artifact_reminder: ARTIFACT_EXPORT_REMINDER,
  };
}

export function buildAnswerMatrixExportJson(
  comparison: AnswerCompareResponse,
  batchId?: string,
): string {
  return JSON.stringify(buildAnswerMatrixExportPayload(comparison, batchId), null, 2);
}

export function buildAnswerMatrixExportMarkdown(
  comparison: AnswerCompareResponse,
  batchId?: string,
): string {
  const payload = buildAnswerMatrixExportPayload(comparison, batchId);
  const lines: string[] = [];
  const idLabel = payload.batch_id ? `Batch \`${payload.batch_id}\`` : "Run comparison";

  lines.push(`# SourceLab Answer Matrix — ${idLabel}`);
  lines.push("");
  lines.push(`- **Exported:** ${payload.exported_at}`);
  lines.push(`- **Compared:** ${payload.compared_at}`);
  lines.push(`- **Runs:** ${payload.run_ids.length}`);
  lines.push("");

  const { summary } = payload;
  lines.push("## Summary");
  lines.push("");
  lines.push(`- **Runs with attempts:** ${summary.runs_with_attempts}/${summary.total_runs}`);
  if (summary.runs_without_attempts) {
    lines.push(`- **Runs without attempts:** ${summary.runs_without_attempts}/${summary.total_runs}`);
  }
  if (summary.avg_latest_score != null) {
    lines.push(`- **Average latest score:** ${formatPercent(summary.avg_latest_score)}`);
  }
  if (summary.avg_best_score != null) {
    lines.push(`- **Average best score:** ${formatPercent(summary.avg_best_score)}`);
  }
  lines.push("");

  if (summary.runs_with_attempts > 0) {
    lines.push("## Matrix");
    lines.push("");
    lines.push("| Run ID | Topic | Attempts | Latest | Best | Review | Capped |");
    lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: |");
    for (const row of payload.per_run) {
      const latest = row.attempt_count ? formatPercent(row.latest_score) : "—";
      const best = row.attempt_count ? formatPercent(row.best_score) : "—";
      const topic = row.topic.length > 40 ? `${row.topic.slice(0, 37)}…` : row.topic;
      lines.push(
        `| \`${row.run_id}\` | ${topic} | ${row.attempt_count} | ${latest} | ${best} | ${row.needs_review_count} | ${row.capped_count} |`,
      );
    }
    lines.push("");
  }

  if (payload.recommendations.length) {
    lines.push("## Recommendations");
    lines.push("");
    for (const group of payload.recommendations) {
      lines.push(`### ${group.title}`);
      lines.push("");
      for (const item of group.items) {
        lines.push(`- ${item}`);
      }
      lines.push("");
    }
  }

  lines.push("## Note");
  lines.push("");
  lines.push(payload.artifact_reminder);
  lines.push("");

  return lines.join("\n");
}

export function answerMatrixExportFilename(batchId: string | undefined, ext: "json" | "md"): string {
  const id = batchId?.trim() || "comparison";
  return `sourcelab_batch_answers_${id}.${ext}`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const BATCH_DEMO_BUNDLE_VERSION = "v2.5";

export const LOCAL_NOTES_EXCLUSION_NOTE =
  "Local attempt notes are browser-only annotations stored in localStorage. " +
  "They are excluded from this bundle by default and are not proof artifacts.";

export interface BatchDemoBundleFrontendMetadata {
  version: typeof BATCH_DEMO_BUNDLE_VERSION;
  source: "run_studio_browser";
  includes_local_notes: boolean;
}

export interface BatchDemoBundlePayload {
  batch_id: string;
  exported_at: string;
  batch_summary: BatchDetailResponse | null;
  run_comparison: RunComparisonResponse | null;
  answer_comparison: AnswerCompareResponse | null;
  report_markdown: string | null;
  answer_matrix_markdown: string | null;
  answer_matrix_json: AnswerMatrixExportPayload | null;
  frontend_metadata: BatchDemoBundleFrontendMetadata;
  local_notes: Record<string, AttemptNotesStore> | null;
  notes_exclusion_note: string;
}

export function batchDemoBundleFilename(batchId: string): string {
  return `sourcelab_batch_demo_bundle_${batchId.trim()}.json`;
}

/** Read browser-local attempt notes for batch runs (no-op outside browser). */
export function collectBatchLocalNotes(runIds: string[]): Record<string, AttemptNotesStore> {
  if (typeof window === "undefined") {
    return {};
  }
  const result: Record<string, AttemptNotesStore> = {};
  for (const runId of runIds) {
    const raw = window.localStorage.getItem(attemptNotesStorageKey(runId));
    const notes = parseAttemptNotes(raw);
    if (Object.keys(notes).length > 0) {
      result[runId] = notes;
    }
  }
  return result;
}

export function buildBatchDemoBundle(params: {
  batchId: string;
  batchSummary?: BatchDetailResponse | null;
  runComparison?: RunComparisonResponse | null;
  answerComparison?: AnswerCompareResponse | null;
  reportMarkdown?: string | null;
  includeLocalNotes?: boolean;
}): BatchDemoBundlePayload {
  const {
    batchId,
    batchSummary = null,
    runComparison = null,
    answerComparison = null,
    reportMarkdown = null,
    includeLocalNotes = false,
  } = params;

  const runIds = answerComparison?.run_ids ?? batchSummary?.run_ids ?? [];
  const localNotes = includeLocalNotes ? collectBatchLocalNotes(runIds) : null;

  return {
    batch_id: batchId,
    exported_at: new Date().toISOString(),
    batch_summary: batchSummary,
    run_comparison: runComparison,
    answer_comparison: answerComparison,
    report_markdown: reportMarkdown?.trim() ? reportMarkdown : null,
    answer_matrix_markdown: answerComparison
      ? buildAnswerMatrixExportMarkdown(answerComparison, batchId)
      : null,
    answer_matrix_json: answerComparison
      ? buildAnswerMatrixExportPayload(answerComparison, batchId)
      : null,
    frontend_metadata: {
      version: BATCH_DEMO_BUNDLE_VERSION,
      source: "run_studio_browser",
      includes_local_notes: includeLocalNotes,
    },
    local_notes: includeLocalNotes && Object.keys(localNotes ?? {}).length > 0 ? localNotes : null,
    notes_exclusion_note: includeLocalNotes
      ? "Local attempt notes included from browser localStorage — not proof artifacts."
      : LOCAL_NOTES_EXCLUSION_NOTE,
  };
}

export function buildBatchDemoBundleJson(params: Parameters<typeof buildBatchDemoBundle>[0]): string {
  return JSON.stringify(buildBatchDemoBundle(params), null, 2);
}

export function downloadBatchDemoBundle(params: Parameters<typeof buildBatchDemoBundle>[0]): void {
  const content = buildBatchDemoBundleJson(params);
  downloadTextFile(batchDemoBundleFilename(params.batchId), content, "application/json");
}

export function combineLastUpdated(dates: Array<Date | null | undefined>): Date | null {
  const valid = dates.filter((value): value is Date => value instanceof Date);
  if (!valid.length) {
    return null;
  }
  return new Date(Math.max(...valid.map((date) => date.getTime())));
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}
