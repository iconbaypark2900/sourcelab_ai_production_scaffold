import { describe, expect, it, vi } from "vitest";

import {
  BATCH_PROGRESS_STAGES,
  BATCH_TEMPLATES,
  answerMatrixExportFilename,
  applyQuickMissingPreset,
  batchDemoBundleFilename,
  batchReportExportFilename,
  buildAnswerMatrixExportJson,
  buildAnswerMatrixExportMarkdown,
  buildAnswerRecommendations,
  buildAttemptSelectOptions,
  buildBatchAnswerText,
  buildBatchDemoBundle,
  buildBestVsBestPreset,
  buildComparePagePath,
  buildGroupedAnswerRecommendations,
  buildLatestVsBestRunPreset,
  buildLatestVsLatestPreset,
  buildPerRunSubmitPlan,
  buildSubmitProfileSummary,
  combineLastUpdated,
  computeCrossRunAnswerDiff,
  estimateBatchProgressStage,
  findEmptyPerRunCustomRunIds,
  formatAttemptOptionLabel,
  formatJaccard,
  getAnswerRowLabels,
  hasValidSubmitPlan,
  normalizeBatchRequest,
  parseCompareRunIds,
  parseCompareTab,
  resolveRunAttemptId,
  runAttemptUrl,
  selectMissingAttemptRunIds,
  validateBatchForm,
  validateCompareRunIds,
  newBatchRow,
} from "@/lib/batch-run";
import { BUILTIN_BATCH_PRESETS } from "@/lib/use-batch-presets";

describe("validateBatchForm", () => {
  it("requires batch name and rows", () => {
    expect(validateBatchForm("", [newBatchRow()])).toMatchObject({ ok: false });
    expect(validateBatchForm("Test", [])).toMatchObject({ ok: false });
  });

  it("passes valid form", () => {
    const row = newBatchRow({ topic: "PQC", sourcePack: "pqc_v1" });
    expect(validateBatchForm("My batch", [row]).ok).toBe(true);
  });
});

describe("normalizeBatchRequest", () => {
  it("maps rows to API payload", () => {
    const row = newBatchRow({
      topic: "  topic  ",
      sourcePack: "pqc_v1",
      difficulty: 3,
      lessonFormat: "architecture_review",
    });
    expect(normalizeBatchRequest("Batch", [row])).toEqual({
      batch_name: "Batch",
      items: [
        {
          topic: "topic",
          source_pack: "pqc_v1",
          difficulty: 3,
          lesson_format: "architecture_review",
          retrieval_mode: "hybrid",
          model_mode: "deterministic",
        },
      ],
    });
  });
});

describe("compare helpers", () => {
  it("parses comma-separated run ids", () => {
    expect(parseCompareRunIds("a, b  c")).toEqual(["a", "b", "c"]);
  });

  it("requires at least two ids", () => {
    expect(validateCompareRunIds(["a"]).ok).toBe(false);
    expect(validateCompareRunIds(["a", "b"]).ok).toBe(true);
  });

  it("formats jaccard", () => {
    expect(formatJaccard(0.5)).toBe("50.0%");
  });
});

describe("BATCH_TEMPLATES", () => {
  it("includes pqc migration template with three rows", () => {
    expect(BATCH_TEMPLATES.pqc_migration.rows).toHaveLength(3);
  });
});

describe("batch progress helpers", () => {
  it("maps elapsed time to a stage index", () => {
    const early = estimateBatchProgressStage(1000, 3);
    const late = estimateBatchProgressStage(60000, 3);
    expect(early.stageIndex).toBeLessThanOrEqual(late.stageIndex);
    expect(BATCH_PROGRESS_STAGES[early.stageIndex]).toBeDefined();
  });

  it("builds run attempt deep links", () => {
    expect(runAttemptUrl("run_a", "attempt_001")).toBe(
      "/runs/run_a?attempt=attempt_001&tab=history",
    );
  });
});

describe("answer comparison helpers", () => {
  it("labels weak, review, capped, and regression rows", () => {
    const labels = getAnswerRowLabels({
      run_id: "run_a",
      topic: "t",
      attempt_count: 2,
      latest_attempt_id: "a2",
      latest_score: 0.5,
      best_attempt_id: "a1",
      best_score: 0.8,
      needs_review_count: 1,
      capped_count: 1,
      latest_cap_reason: "cap",
      latest_next_task_focus: "focus",
      best_next_task_focus: "focus",
    });
    expect(labels.map((l) => l.key)).toEqual([
      "weak_latest",
      "needs_review",
      "capped",
      "regression",
    ]);
  });

  it("labels no attempts only", () => {
    const labels = getAnswerRowLabels({
      run_id: "run_b",
      topic: "t",
      attempt_count: 0,
      latest_attempt_id: "",
      latest_score: 0,
      best_attempt_id: "",
      best_score: 0,
      needs_review_count: 0,
      capped_count: 0,
      latest_cap_reason: "",
      latest_next_task_focus: "",
      best_next_task_focus: "",
    });
    expect(labels).toEqual([{ key: "no_attempts", text: "No attempts", tone: "missing" }]);
  });

  it("builds deterministic recommendations", () => {
    const recs = buildAnswerRecommendations({
      run_ids: ["run_a", "run_b"],
      compared_at: "",
      recommendation: "",
      per_run: [
        {
          run_id: "run_a",
          topic: "a",
          attempt_count: 1,
          latest_attempt_id: "a1",
          latest_score: 0.5,
          best_attempt_id: "a1",
          best_score: 0.5,
          needs_review_count: 1,
          capped_count: 0,
          latest_cap_reason: "",
          latest_next_task_focus: "",
          best_next_task_focus: "",
        },
        {
          run_id: "run_b",
          topic: "b",
          attempt_count: 0,
          latest_attempt_id: "",
          latest_score: 0,
          best_attempt_id: "",
          best_score: 0,
          needs_review_count: 0,
          capped_count: 0,
          latest_cap_reason: "",
          latest_next_task_focus: "",
          best_next_task_focus: "",
        },
      ],
      summary: {
        total_runs: 2,
        runs_with_attempts: 1,
        runs_without_attempts: 1,
        run_ids_without_attempts: ["run_b"],
        best_run_by_best_score: "run_a",
        weakest_by_latest: "run_a",
        avg_latest_score: 0.5,
        avg_best_score: 0.5,
        review_heavy_runs: ["run_a"],
      },
    });
    expect(recs.some((r) => r.includes("no attempts"))).toBe(true);
    expect(recs.some((r) => r.includes("weakest latest"))).toBe(true);
    expect(recs.some((r) => r.includes("Best score"))).toBe(true);
  });

  it("builds batch answer text from presets and custom", () => {
    expect(buildBatchAnswerText("strong", "")).toContain("post-quantum");
    expect(buildBatchAnswerText("custom", "  hello  ")).toBe("hello");
  });
});

describe("batch presets", () => {
  it("includes built-in starter presets", () => {
    expect(BUILTIN_BATCH_PRESETS).toHaveLength(3);
    expect(BUILTIN_BATCH_PRESETS.map((p) => p.label)).toContain("PQC migration comparison");
  });
});

const sampleComparison = {
  run_ids: ["run_a", "run_b"],
  compared_at: "2026-06-21T00:00:00Z",
  recommendation: "Follow up on weak runs.",
  per_run: [
    {
      run_id: "run_a",
      topic: "a",
      attempt_count: 1,
      latest_attempt_id: "a1",
      latest_score: 0.5,
      best_attempt_id: "a1",
      best_score: 0.8,
      needs_review_count: 1,
      capped_count: 1,
      latest_cap_reason: "cap",
      latest_next_task_focus: "",
      best_next_task_focus: "",
    },
    {
      run_id: "run_b",
      topic: "b",
      attempt_count: 0,
      latest_attempt_id: "",
      latest_score: 0,
      best_attempt_id: "",
      best_score: 0,
      needs_review_count: 0,
      capped_count: 0,
      latest_cap_reason: "",
      latest_next_task_focus: "",
      best_next_task_focus: "",
    },
  ],
  summary: {
    total_runs: 2,
    runs_with_attempts: 1,
    runs_without_attempts: 1,
    run_ids_without_attempts: ["run_b"],
    best_run_by_best_score: "run_a",
    weakest_by_latest: "run_a",
    avg_latest_score: 0.5,
    avg_best_score: 0.8,
    review_heavy_runs: ["run_a"],
  },
};

describe("per-run submit plan", () => {
  it("builds global profile plan for all selected runs", () => {
    const plan = buildPerRunSubmitPlan({
      selectedRunIds: ["run_a", "run_b"],
      mode: "global",
      globalProfile: "weak",
      perRunProfiles: {},
      customText: "",
    });
    expect(plan).toHaveLength(2);
    expect(plan.every((entry) => entry.profile === "weak" && !entry.skipped)).toBe(true);
  });

  it("skips runs with skip profile in per-run mode", () => {
    const plan = buildPerRunSubmitPlan({
      selectedRunIds: ["run_a", "run_b"],
      mode: "per_run",
      globalProfile: "strong",
      perRunProfiles: { run_a: "strong", run_b: "skip" },
      customText: "",
    });
    expect(plan.find((entry) => entry.runId === "run_b")?.skipped).toBe(true);
    expect(buildSubmitProfileSummary(plan).submitCount).toBe(1);
  });

  it("summarizes profile counts and expected submissions", () => {
    const plan = buildPerRunSubmitPlan({
      selectedRunIds: ["run_a", "run_b", "run_c"],
      mode: "per_run",
      globalProfile: "strong",
      perRunProfiles: { run_a: "strong", run_b: "weak", run_c: "skip" },
      customText: "",
    });
    const summary = buildSubmitProfileSummary(plan);
    expect(summary.selectedCount).toBe(3);
    expect(summary.skippedCount).toBe(1);
    expect(summary.submitCount).toBe(2);
    expect(summary.profileCounts.strong).toBe(1);
    expect(summary.profileCounts.weak).toBe(1);
    expect(summary.profileCounts.skip).toBe(1);
  });
});

describe("compare URL helpers", () => {
  it("parses compare tab with safe fallback", () => {
    expect(parseCompareTab("answers")).toBe("answers");
    expect(parseCompareTab("artifacts")).toBe("artifacts");
    expect(parseCompareTab("invalid")).toBe("artifacts");
    expect(parseCompareTab(null)).toBe("artifacts");
  });

  it("builds compare page path with run ids and tab", () => {
    expect(
      buildComparePagePath({ runIds: ["run_a", "run_b"], tab: "answers" }),
    ).toBe("/runs/compare?run_ids=run_a%2Crun_b&tab=answers");
  });
});

describe("answer matrix export helpers", () => {
  it("builds JSON export with batch id and artifact reminder", () => {
    const json = buildAnswerMatrixExportJson(sampleComparison, "batch_123");
    const parsed = JSON.parse(json) as { batch_id: string; artifact_reminder: string };
    expect(parsed.batch_id).toBe("batch_123");
    expect(parsed.artifact_reminder).toContain("answer_attempts");
  });

  it("builds markdown export with grouped recommendations", () => {
    const md = buildAnswerMatrixExportMarkdown(sampleComparison, "batch_123");
    expect(md).toContain("# SourceLab Answer Matrix");
    expect(md).toContain("### Coverage");
    expect(md).toContain("batch_123");
  });

  it("uses sourcelab_batch_answers filename pattern", () => {
    expect(answerMatrixExportFilename("batch_123", "json")).toBe(
      "sourcelab_batch_answers_batch_123.json",
    );
    expect(answerMatrixExportFilename(undefined, "md")).toBe("sourcelab_batch_answers_comparison.md");
  });
});

describe("grouped recommendations", () => {
  it("groups recommendations into coverage, weak, review, and next action", () => {
    const groups = buildGroupedAnswerRecommendations(sampleComparison);
    const keys = groups.map((group) => group.key);
    expect(keys).toContain("coverage");
    expect(keys).toContain("weak_latest");
    expect(keys).toContain("review_cap");
    expect(keys).toContain("next_action");
    expect(buildAnswerRecommendations(sampleComparison).length).toBeGreaterThan(0);
  });
});

describe("combined last updated", () => {
  it("returns the most recent timestamp", () => {
    const older = new Date("2026-06-20T00:00:00Z");
    const newer = new Date("2026-06-21T00:00:00Z");
    expect(combineLastUpdated([older, newer])?.getTime()).toBe(newer.getTime());
    expect(combineLastUpdated([null, undefined])).toBeNull();
  });
});

describe("v2.4 batch report helpers", () => {
  it("uses batch report export filename pattern", () => {
    expect(batchReportExportFilename("batch_abc")).toBe("batch_batch_abc_comparison.md");
  });
});

describe("v2.4 submit missing only", () => {
  it("selects runs without attempts from answer matrix", () => {
    expect(selectMissingAttemptRunIds(sampleComparison)).toEqual(["run_b"]);
  });
});

describe("v2.4 per-run custom submit plan", () => {
  it("uses per-run custom text in per-run mode", () => {
    const plan = buildPerRunSubmitPlan({
      selectedRunIds: ["run_a", "run_b"],
      mode: "per_run",
      globalProfile: "strong",
      perRunProfiles: { run_a: "custom", run_b: "strong" },
      customText: "global ignored",
      perRunCustomTexts: { run_a: "  per-run custom  " },
    });
    expect(plan.find((entry) => entry.runId === "run_a")?.answerText).toBe("per-run custom");
    expect(plan.find((entry) => entry.runId === "run_b")?.profile).toBe("strong");
  });

  it("finds empty custom rows and blocks invalid submit plans", () => {
    const plan = buildPerRunSubmitPlan({
      selectedRunIds: ["run_a"],
      mode: "per_run",
      globalProfile: "strong",
      perRunProfiles: { run_a: "custom" },
      customText: "",
      perRunCustomTexts: { run_a: "   " },
    });
    expect(findEmptyPerRunCustomRunIds(plan)).toEqual(["run_a"]);
    expect(hasValidSubmitPlan(plan)).toBe(false);
  });

  it("counts custom rows in pre-submit summary", () => {
    const plan = buildPerRunSubmitPlan({
      selectedRunIds: ["run_a", "run_b"],
      mode: "per_run",
      globalProfile: "strong",
      perRunProfiles: { run_a: "custom", run_b: "weak" },
      customText: "",
      perRunCustomTexts: { run_a: "custom answer" },
    });
    const summary = buildSubmitProfileSummary(plan);
    expect(summary.profileCounts.custom).toBe(1);
    expect(summary.profileCounts.weak).toBe(1);
  });
});

describe("v2.4 cross-run diff helpers", () => {
  it("resolves latest and best attempt ids", () => {
    const row = sampleComparison.per_run[0];
    expect(resolveRunAttemptId(row, "latest")).toBe("a1");
    expect(resolveRunAttemptId(row, "best")).toBe("a1");
    expect(resolveRunAttemptId(sampleComparison.per_run[1], "latest")).toBeNull();
  });

  it("computes score, rubric, uncapped, review, and length deltas", () => {
    const diff = computeCrossRunAnswerDiff(
      {
        run_id: "run_a",
        attempt_id: "a1",
        manifest: {
          attempt_id: "a1",
          run_id: "run_a",
          created_at: "",
          user_id: "local_user",
          answer_preview: "",
          overall_score: 0.5,
          rubric_alignment_score: 0.4,
          uncapped_score: 0.6,
          needs_review: true,
          cap_reason: "cap_a",
          human_review_reason: "",
          next_task_focus: "focus_a",
        },
        answer_submission: { answer_text: "short" },
        answer_review: {
          answer_id: "a1",
          topic: "a",
          overall_score: 0.5,
          criterion_scores: [],
          source_grounding_score: 0.5,
          rubric_alignment_score: 0.4,
          uncapped_score: 0.6,
          cap_reason: "cap_a",
          strengths: ["s1"],
          weaknesses: ["w1"],
          recommended_focus: "focus_a",
          needs_review: true,
          review_reason: "",
          created_at: "",
        },
        source_grounding_review: {
          answer_id: "a1",
          topic: "a",
          matched_source_ids: [],
          matched_chunk_ids: [],
          matched_terms: [],
          unsupported_phrases: [],
          source_grounding_score: 0.5,
          total_source_concepts: 0,
          matched_source_concepts: 0,
          created_at: "",
        },
        mastery_update: {},
        learning_report: {},
        learning_report_md: "",
        next_task_decision: {},
        artifact_names: [],
      },
      {
        run_id: "run_b",
        attempt_id: "b1",
        manifest: {
          attempt_id: "b1",
          run_id: "run_b",
          created_at: "",
          user_id: "local_user",
          answer_preview: "",
          overall_score: 0.8,
          rubric_alignment_score: 0.7,
          uncapped_score: 0.9,
          needs_review: false,
          cap_reason: "",
          human_review_reason: "",
          next_task_focus: "focus_b",
        },
        answer_submission: { answer_text: "longer answer text" },
        answer_review: {
          answer_id: "b1",
          topic: "b",
          overall_score: 0.8,
          criterion_scores: [],
          source_grounding_score: 0.8,
          rubric_alignment_score: 0.7,
          uncapped_score: 0.9,
          cap_reason: "",
          strengths: ["s2"],
          weaknesses: [],
          recommended_focus: "focus_b",
          needs_review: false,
          review_reason: "",
          created_at: "",
        },
        source_grounding_review: {
          answer_id: "b1",
          topic: "b",
          matched_source_ids: [],
          matched_chunk_ids: [],
          matched_terms: [],
          unsupported_phrases: [],
          source_grounding_score: 0.8,
          total_source_concepts: 0,
          matched_source_concepts: 0,
          created_at: "",
        },
        mastery_update: {},
        learning_report: {},
        learning_report_md: "",
        next_task_decision: {},
        artifact_names: [],
      },
      "short",
      "longer answer text",
    );

    expect(diff.scoreDelta).toBeCloseTo(0.3);
    expect(diff.rubricDelta).toBeCloseTo(0.3);
    expect(diff.uncappedDelta).toBeCloseTo(0.3);
    expect(diff.reviewChanged).toBe(true);
    expect(diff.capReasonChanged).toBe(true);
    expect(diff.answerLengthDelta).toBeGreaterThan(0);
  });
});

describe("v2.5 attempt option helpers", () => {
  it("formats attempt labels with score and review status", () => {
    expect(
      formatAttemptOptionLabel({
        attempt_id: "attempt_001",
        created_at: "",
        overall_score: 0.85,
        uncapped_score: 0.9,
        rubric_alignment_score: 0.8,
        needs_review: false,
        cap_reason: "",
        next_task_focus: "",
      }),
    ).toBe("attempt_001 | score 85.0% | clear");

    expect(
      formatAttemptOptionLabel({
        attempt_id: "attempt_002",
        created_at: "",
        overall_score: 0.45,
        uncapped_score: 0.5,
        rubric_alignment_score: 0.4,
        needs_review: true,
        cap_reason: "cap",
        next_task_focus: "",
      }),
    ).toBe("attempt_002 | score 45.0% | review");
  });

  it("builds attempt select options with shortcuts and history rows", () => {
    const options = buildAttemptSelectOptions([
      {
        attempt_id: "attempt_001",
        created_at: "",
        overall_score: 0.7,
        uncapped_score: 0.7,
        rubric_alignment_score: 0.7,
        needs_review: false,
        cap_reason: "",
        next_task_focus: "",
      },
    ]);
    expect(options.map((option) => option.value)).toEqual([
      "latest",
      "best",
      "attempt_001",
    ]);
    expect(options[2]?.label).toContain("attempt_001");
  });

  it("resolves concrete attempt ids", () => {
    const row = sampleComparison.per_run[0];
    expect(resolveRunAttemptId(row, "attempt_custom")).toBe("attempt_custom");
  });
});

describe("v2.5 quick missing preset", () => {
  it("applies global profile to missing runs only", () => {
    const preset = applyQuickMissingPreset("weak", ["run_b"]);
    expect(preset.profileMode).toBe("global");
    expect(preset.globalProfile).toBe("weak");
    expect(preset.selectedRunIds).toEqual(["run_b"]);
  });
});

describe("v2.5 cross-run diff presets", () => {
  const twoRunComparison = {
    ...sampleComparison,
    per_run: [
      sampleComparison.per_run[0],
      {
        ...sampleComparison.per_run[1],
        attempt_count: 1,
        latest_attempt_id: "b1",
        latest_score: 0.6,
        best_attempt_id: "b1",
        best_score: 0.65,
      },
    ],
    summary: {
      ...sampleComparison.summary,
      runs_with_attempts: 2,
      runs_without_attempts: 0,
      run_ids_without_attempts: [],
    },
  };

  it("builds latest vs latest and best vs best presets", () => {
    expect(buildLatestVsLatestPreset(twoRunComparison)).toEqual({
      runAId: "run_a",
      runBId: "run_b",
      attemptA: "latest",
      attemptB: "latest",
    });
    expect(buildBestVsBestPreset(twoRunComparison)).toEqual({
      runAId: "run_a",
      runBId: "run_b",
      attemptA: "best",
      attemptB: "best",
    });
  });

  it("builds latest vs best-run preset for a source run", () => {
    expect(buildLatestVsBestRunPreset(twoRunComparison, "run_b")).toEqual({
      runAId: "run_b",
      runBId: "run_a",
      attemptA: "latest",
      attemptB: "best",
    });
  });
});

describe("v2.5 demo bundle export", () => {
  it("uses sourcelab_batch_demo_bundle filename pattern", () => {
    expect(batchDemoBundleFilename("batch_123")).toBe(
      "sourcelab_batch_demo_bundle_batch_123.json",
    );
  });

  it("builds demo bundle shape with matrix and report when provided", () => {
    const bundle = buildBatchDemoBundle({
      batchId: "batch_123",
      answerComparison: sampleComparison,
      reportMarkdown: "# Report",
    });
    expect(bundle.batch_id).toBe("batch_123");
    expect(bundle.answer_comparison).toEqual(sampleComparison);
    expect(bundle.report_markdown).toBe("# Report");
    expect(bundle.answer_matrix_json?.batch_id).toBe("batch_123");
    expect(bundle.answer_matrix_markdown).toContain("SourceLab Answer Matrix");
    expect(bundle.frontend_metadata.version).toBe("v2.5");
  });

  it("excludes local notes by default", () => {
    const bundle = buildBatchDemoBundle({
      batchId: "batch_123",
      answerComparison: sampleComparison,
    });
    expect(bundle.local_notes).toBeNull();
    expect(bundle.frontend_metadata.includes_local_notes).toBe(false);
    expect(bundle.notes_exclusion_note).toContain("excluded");
  });

  it("includes local notes when enabled", () => {
    const storage = {
      getItem: (key: string) =>
        key.includes("run_a")
          ? JSON.stringify({
              version: 1,
              exported_at: "",
              notes: { attempt_001: { note: "demo note", updated_at: "2026-06-20T00:00:00Z" } },
            })
          : null,
      setItem: () => undefined,
      removeItem: () => undefined,
      clear: () => undefined,
      key: () => null,
      length: 0,
    };
    vi.stubGlobal("window", { localStorage: storage });

    const bundle = buildBatchDemoBundle({
      batchId: "batch_123",
      answerComparison: sampleComparison,
      includeLocalNotes: true,
    });
    expect(bundle.frontend_metadata.includes_local_notes).toBe(true);
    expect(bundle.local_notes?.run_a?.attempt_001?.note).toBe("demo note");

    vi.unstubAllGlobals();
  });
});
