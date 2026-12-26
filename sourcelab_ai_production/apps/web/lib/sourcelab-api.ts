/**
 * SourceLab API client.
 *
 * Every function targets a VERIFIED FastAPI route (confirmed via
 * `sourcelab api routes` and src/sourcelab/api/*). All requests run from the
 * browser against NEXT_PUBLIC_SOURCELAB_API_URL, so the production build never
 * depends on the backend being up.
 *
 * Endpoint map (verified):
 *   getHealth            -> GET  /health
 *   getReadiness         -> GET  /ready
 *   getVersion           -> GET  /version
 *   listRuns             -> GET  /runs/
 *   getLatestRun         -> GET  /runs/latest
 *   getRun               -> GET  /runs/{run_id}
 *   getRunArtifacts      -> GET  /runs/{run_id}/artifacts
 *   getRunArtifactJson   -> GET  /runs/{run_id}/artifacts/{artifact_name}
 *   getRunProof          -> GET  /runs/{run_id}/proof
 *   getRunHarness        -> GET  /runs/{run_id}/harness
 *   getRunLearning       -> GET  /learning/reports/{run_id}
 *   getNextTask          -> GET  /learning/next-task/{run_id}
 *   submitAnswer         -> POST /learning/answers
 *   getAnswerHistory     -> GET  /learning/answers/{run_id}
 *   getAnswerAttempt     -> GET  /learning/answers/{run_id}/{attempt_id}
 *   getAnswerDiff        -> GET  /learning/answers/{run_id}/diff
 *   getLesson            -> GET  /lessons/{run_id}
 *   createLessonRun      -> POST /lessons/
 *   createBatchLessonRuns -> POST /lessons/batch
 *   listBatches          -> GET  /batches/
 *   getBatch             -> GET  /batches/{batch_id}
 *   compareBatch         -> GET  /batches/{batch_id}/compare
 *   compareBatchAnswers  -> GET  /batches/{batch_id}/answers/compare
 *   getBatchReport       -> GET  /batches/{batch_id}/report
 *   compareRuns          -> GET  /runs/compare?run_ids=
 *   compareRunAnswers    -> GET  /runs/answers/compare?run_ids=
 *   getSourcePacks       -> GET  /source-packs/
 *   getSourcePackStatus  -> GET  /source-packs/{pack_name}/status
 *   validateSourcePack   -> GET  /source-packs/{pack_name}/validate
 *   getLatestEvals       -> GET  /evals/latest/{pack_name}
 *   runEvals             -> POST /evals/run
 *   getEvalsHistory      -> GET  /evals/history/{pack_name}
 *   getEvalsThresholds   -> GET  /evals/thresholds/{pack_name}
 *   getModelConfig       -> GET  /models/config
 *   getModelHealth       -> GET  /models/health
 *   getReleaseManifest   -> (no single endpoint) composed from the routes above
 */

import type {
  AnswerAttemptDetail,
  AnswerCompareResponse,
  AnswerDiffResponse,
  AnswerHistoryResponse,
  AnswerReview,
  AnswerSubmitResponse,
  ArtifactListResponse,
  AtomicClaim,
  BatchCreateRequest,
  BatchCreateResponse,
  BatchDetailResponse,
  BatchListResponse,
  BatchReportResponse,
  CitationResolution,
  ClaimRecord,
  CreateLessonRunRequest,
  CreateLessonRunResponse,
  CurriculumResponse,
  EvalsLatestResponse,
  EvalsRunResponse,
  EvalsHistoryResponse,
  PackThresholdResponse,
  EvidenceMatch,
  GeneratedLessonPackage,
  HumanReviewQueue,
  VerificationReport,
  HarnessReportResponse,
  HealthResponse,
  LearningReportResponse,
  LessonShowResponse,
  ModelConfigResponse,
  ModelHealthResponse,
  NextTaskResponse,
  ProofBundleResponse,
  ReadinessResponse,
  RetrievalDiagnostics,
  RetrievedChunk,
  RunArtifactContentResponse,
  RunListResponse,
  RunComparisonResponse,
  RunManifest,
  RunStudioContext,
  RunSummary,
  SourceCoverageReportArtifact,
  SourceExpansionSuggestionsArtifact,
  SourceGroundingReview,
  EvidenceBoundLessonPlanArtifact,
  GenericnessReportArtifact,
  LessonEvolutionReportArtifact,
  LibraryExpansionPlanArtifact,
  LibraryExpansionExecutionArtifact,
  LibraryImprovementReportArtifact,
  SourcePromotionReportArtifact,
  GapClosureReportArtifact,
  GapClosureOrchestrationArtifact,
  ResearchPlanArtifact,
  RetrievalStrategyArtifact,
  TopicProfileUpdateArtifact,
  TopicProfileArtifact,
  SourcePackListResponse,
  SourcePackStatusResponse,
  SourcePackValidationResponse,
  VersionResponse,
} from "@/lib/types";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_SOURCELAB_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/+$/, "");

/** The source pack required for strict release verification (per AGENTS.md). */
export const STRICT_RELEASE_PACK = "pqc_v1";

export class SourceLabApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly isConnectionError: boolean;
  readonly detail: string;

  constructor(params: {
    message: string;
    status: number;
    code?: string;
    detail?: string;
    isConnectionError?: boolean;
  }) {
    super(params.message);
    this.name = "SourceLabApiError";
    this.status = params.status;
    this.code = params.code ?? "";
    this.detail = params.detail ?? "";
    this.isConnectionError = params.isConnectionError ?? false;
  }
}

interface ErrorBody {
  error?: string;
  detail?: string;
  code?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch (cause) {
    // A network-level failure (backend down, DNS, CORS preflight refused, ...).
    throw new SourceLabApiError({
      message: `Cannot reach the SourceLab API at ${API_BASE_URL}.`,
      status: 0,
      code: "CONNECTION_ERROR",
      detail: cause instanceof Error ? cause.message : String(cause),
      isConnectionError: true,
    });
  }

  if (!response.ok) {
    let body: ErrorBody = {};
    try {
      body = (await response.json()) as ErrorBody;
    } catch {
      // Non-JSON error body; fall back to status text.
    }
    throw new SourceLabApiError({
      message: body.error || `Request failed (${response.status} ${response.statusText}).`,
      status: response.status,
      code: body.code || "",
      detail: body.detail || "",
    });
  }

  return (await response.json()) as T;
}

function seg(value: string): string {
  return encodeURIComponent(value);
}

// ---------------------------------------------------------------------------
// Health / version
// ---------------------------------------------------------------------------

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/health");
}

export function getReadiness(): Promise<ReadinessResponse> {
  return request<ReadinessResponse>("/ready");
}

export function getVersion(): Promise<VersionResponse> {
  return request<VersionResponse>("/version");
}

// ---------------------------------------------------------------------------
// Runs
// ---------------------------------------------------------------------------

export function listRuns(): Promise<RunListResponse> {
  return request<RunListResponse>("/runs/");
}

export function getLatestRun(): Promise<RunSummary> {
  return request<RunSummary>("/runs/latest");
}

export function getRun(runId: string): Promise<RunSummary> {
  return request<RunSummary>(`/runs/${seg(runId)}`);
}

export function getRunArtifacts(runId: string): Promise<ArtifactListResponse> {
  return request<ArtifactListResponse>(`/runs/${seg(runId)}/artifacts`);
}

export function getRunArtifactJson<T = unknown>(
  runId: string,
  artifactName: string,
): Promise<RunArtifactContentResponse<T>> {
  return request<RunArtifactContentResponse<T>>(
    `/runs/${seg(runId)}/artifacts/${seg(artifactName)}`,
  );
}

/**
 * Fetch a single run artifact's parsed content (JSON or markdown/text) via the
 * read-only artifact-content endpoint. Used by the forensic artifact viewer.
 * Never reads local files from the browser.
 */
export function getRunArtifact(
  runId: string,
  artifactName: string,
): Promise<RunArtifactContentResponse> {
  return request<RunArtifactContentResponse>(
    `/runs/${seg(runId)}/artifacts/${seg(artifactName)}`,
  );
}

export function getRunProof(runId: string): Promise<ProofBundleResponse> {
  return request<ProofBundleResponse>(`/runs/${seg(runId)}/proof`);
}

export function getRunHarness(runId: string): Promise<HarnessReportResponse> {
  return request<HarnessReportResponse>(`/runs/${seg(runId)}/harness`);
}

// ---------------------------------------------------------------------------
// Learning / lessons
// ---------------------------------------------------------------------------

export function getRunLearning(runId: string): Promise<LearningReportResponse> {
  return request<LearningReportResponse>(`/learning/reports/${seg(runId)}`);
}

export function getNextTask(runId: string): Promise<NextTaskResponse> {
  return request<NextTaskResponse>(`/learning/next-task/${seg(runId)}`);
}

export function getCurriculum(): Promise<CurriculumResponse> {
  return request<CurriculumResponse>("/learning/curriculum");
}

export function getLesson(runId: string): Promise<LessonShowResponse> {
  return request<LessonShowResponse>(`/lessons/${seg(runId)}`);
}

/**
 * Create a new source-grounded run synchronously via POST /lessons/.
 * Wraps the same pipeline as `sourcelab lesson create`.
 */
export function createLessonRun(
  body: CreateLessonRunRequest,
): Promise<CreateLessonRunResponse> {
  return request<CreateLessonRunResponse>("/lessons/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function createBatchLessonRuns(
  body: BatchCreateRequest,
): Promise<BatchCreateResponse> {
  return request<BatchCreateResponse>("/lessons/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function listBatches(): Promise<BatchListResponse> {
  return request<BatchListResponse>("/batches/");
}

export function getBatch(batchId: string): Promise<BatchDetailResponse> {
  return request<BatchDetailResponse>(`/batches/${seg(batchId)}`);
}

export function compareBatch(batchId: string): Promise<RunComparisonResponse> {
  return request<RunComparisonResponse>(`/batches/${seg(batchId)}/compare`);
}

export function compareBatchAnswers(batchId: string): Promise<AnswerCompareResponse> {
  return request<AnswerCompareResponse>(`/batches/${seg(batchId)}/answers/compare`);
}

export function getBatchReport(batchId: string): Promise<BatchReportResponse> {
  return request<BatchReportResponse>(`/batches/${seg(batchId)}/report`);
}

export function compareRuns(runIds: string[]): Promise<RunComparisonResponse> {
  const params = new URLSearchParams({ run_ids: runIds.join(",") });
  return request<RunComparisonResponse>(`/runs/compare?${params.toString()}`);
}

export function compareRunAnswers(runIds: string[]): Promise<AnswerCompareResponse> {
  const params = new URLSearchParams({ run_ids: runIds.join(",") });
  return request<AnswerCompareResponse>(`/runs/answers/compare?${params.toString()}`);
}

/**
 * Submit a learner answer for scoring against a run via POST /learning/answers.
 *
 * `runId` may be a concrete id or the literal "latest". The backend resolves it
 * to a concrete run, scores deterministically (the same path as the
 * `answer submit` CLI), and returns the transparent learning metrics. Errors
 * surface as a typed SourceLabApiError (e.g. 404 for an unknown run, 422 for an
 * empty answer).
 */
export function submitAnswer(
  runId: string,
  answerText: string,
  userId = "local_user",
): Promise<AnswerSubmitResponse> {
  return request<AnswerSubmitResponse>("/learning/answers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      run_id: runId,
      answer_text: answerText,
      user_id: userId,
    }),
  });
}

export function getAnswerHistory(runId: string): Promise<AnswerHistoryResponse> {
  return request<AnswerHistoryResponse>(`/learning/answers/${seg(runId)}`);
}

export function getAnswerAttempt(
  runId: string,
  attemptId: string,
): Promise<AnswerAttemptDetail> {
  return request<AnswerAttemptDetail>(
    `/learning/answers/${seg(runId)}/${seg(attemptId)}`,
  );
}

export function getAnswerDiff(
  runId: string,
  fromAttempt: string,
  toAttempt: string,
): Promise<AnswerDiffResponse> {
  const params = new URLSearchParams({
    from_attempt: fromAttempt,
    to_attempt: toAttempt,
  });
  return request<AnswerDiffResponse>(
    `/learning/answers/${seg(runId)}/diff?${params.toString()}`,
  );
}

// ---------------------------------------------------------------------------
// Source packs
// ---------------------------------------------------------------------------

export function getSourcePacks(): Promise<SourcePackListResponse> {
  return request<SourcePackListResponse>("/source-packs/");
}

export function getSourcePackStatus(packName: string): Promise<SourcePackStatusResponse> {
  return request<SourcePackStatusResponse>(`/source-packs/${seg(packName)}/status`);
}

export function validateSourcePack(packName: string): Promise<SourcePackValidationResponse> {
  return request<SourcePackValidationResponse>(`/source-packs/${seg(packName)}/validate`);
}

// ---------------------------------------------------------------------------
// Evals
// ---------------------------------------------------------------------------

export function getLatestEvals(packName: string): Promise<EvalsLatestResponse> {
  return request<EvalsLatestResponse>(`/evals/latest/${seg(packName)}`);
}

export function runEvals(
  packName: string,
  evalType?: "retrieval" | "claims" | "answers" | "lessons",
): Promise<EvalsRunResponse> {
  const body: Record<string, unknown> = { pack_name: packName };
  if (evalType) {
    body.eval_type = evalType;
  }
  return request<EvalsRunResponse>("/evals/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function getEvalsHistory(
  packName: string,
  limit = 50,
): Promise<EvalsHistoryResponse> {
  return request<EvalsHistoryResponse>(
    `/evals/history/${seg(packName)}?limit=${limit}`,
  );
}

export function getEvalsThresholds(
  packName: string,
): Promise<PackThresholdResponse> {
  return request<PackThresholdResponse>(`/evals/thresholds/${seg(packName)}`);
}

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------

export function getModelConfig(): Promise<ModelConfigResponse> {
  return request<ModelConfigResponse>("/models/config");
}

export function getModelHealth(): Promise<ModelHealthResponse> {
  return request<ModelHealthResponse>("/models/health");
}

// ---------------------------------------------------------------------------
// Release manifest (composed — no dedicated HTTP endpoint exists)
// ---------------------------------------------------------------------------

export interface ReleaseManifestView {
  /** Marks this as a client-side composition rather than a single endpoint. */
  composed: true;
  version: VersionResponse;
  latestRun: RunSummary | null;
  proof: ProofBundleResponse | null;
  harness: HarnessReportResponse | null;
  evals: EvalsLatestResponse | null;
  pqcPack: SourcePackStatusResponse | null;
  strictReleaseStatus: "PASS" | "FAIL" | "UNKNOWN";
  goldenEvalStatus: "PASS" | "FAIL" | "UNKNOWN";
}

async function settle<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch {
    return null;
  }
}

/**
 * There is no `/release` route in the backend; the rich ReleaseManifest is a
 * CLI/filesystem artifact (`sourcelab release manifest`). This composes the
 * closest real, HTTP-exposed signals into a release-readiness view.
 */
export async function getReleaseManifest(): Promise<ReleaseManifestView> {
  // Core signals — if these fail with a connection error, propagate it so the
  // page can render a connection card.
  const version = await getVersion();
  const latestRun = await settle(getLatestRun());

  const runId = latestRun?.run_id || null;
  const [proof, harness, evals, pqcPack] = await Promise.all([
    runId ? settle(getRunProof(runId)) : Promise.resolve(null),
    runId ? settle(getRunHarness(runId)) : Promise.resolve(null),
    settle(getLatestEvals(STRICT_RELEASE_PACK)),
    settle(getSourcePackStatus(STRICT_RELEASE_PACK)),
  ]);

  const passRate = evals?.summary?.overall_pass_rate;
  const goldenEvalStatus: ReleaseManifestView["goldenEvalStatus"] =
    passRate === undefined || passRate === null
      ? "UNKNOWN"
      : passRate >= 1 ? "PASS" : "FAIL";

  const gate = proof?.summary?.release_gate_status;
  let strictReleaseStatus: ReleaseManifestView["strictReleaseStatus"] = "UNKNOWN";
  if (gate) {
    strictReleaseStatus = gate.toUpperCase() === "PASS" ? "PASS" : "FAIL";
  } else if (harness) {
    strictReleaseStatus = harness.passed ? "PASS" : "FAIL";
  }

  return {
    composed: true,
    version,
    latestRun,
    proof,
    harness,
    evals,
    pqcPack,
    strictReleaseStatus,
    goldenEvalStatus,
  };
}

// ---------------------------------------------------------------------------
// Composed Run Studio context (run summary + all forensic artifacts)
// ---------------------------------------------------------------------------

function artifactContent<T>(value: { content_json: T | null } | null): T | null {
  return value?.content_json ?? null;
}

/**
 * Resolve the full Run Studio context for a run. The run summary itself throws
 * on a connection error / 404 (so the page can render a connection card);
 * every other artifact is settled to null/[] so a partial run still renders.
 *
 * This is the single loader the Run Studio page polls via `useRunRefresh`.
 */
export async function refreshRunContext(runId: string): Promise<RunStudioContext> {
  const run = await getRun(runId);

  const [
    artifactsRes,
    proof,
    harness,
    learning,
    lesson,
    nextTask,
    modelConfig,
    chunks,
    claimMap,
    atomicClaims,
    evidence,
    citation,
    grounding,
    diagnostics,
    manifest,
    answerReview,
    verification,
    humanReviewQueue,
    lessonPackage,
    researchPlan,
    retrievalStrategy,
    sourceCoverageReport,
    evidenceBoundLessonPlan,
    genericnessReport,
    topicProfileUpdate,
    sourceExpansionSuggestions,
    lessonEvolutionReport,
    libraryExpansionPlan,
    libraryExpansionExecution,
    libraryImprovementReport,
    sourcePromotionReport,
    gapClosureReport,
    gapClosureOrchestration,
  ] = await Promise.all([
    settle(getRunArtifacts(runId)),
    settle(getRunProof(runId)),
    settle(getRunHarness(runId)),
    settle(getRunLearning(runId)),
    settle(getLesson(runId)),
    settle(getNextTask(runId)),
    settle(getModelConfig()),
    settle(getRunArtifactJson<RetrievedChunk[]>(runId, "retrieved_chunks.json")),
    settle(getRunArtifactJson<ClaimRecord[]>(runId, "claim_map.json")),
    settle(getRunArtifactJson<AtomicClaim[]>(runId, "atomic_claims.json")),
    settle(getRunArtifactJson<EvidenceMatch[]>(runId, "evidence_matches.json")),
    settle(getRunArtifactJson<CitationResolution>(runId, "citation_resolution.json")),
    settle(getRunArtifactJson<SourceGroundingReview>(runId, "source_grounding_review.json")),
    settle(getRunArtifactJson<RetrievalDiagnostics>(runId, "retrieval_diagnostics.json")),
    settle(getRunArtifactJson<RunManifest>(runId, "run_manifest.json")),
    settle(getRunArtifactJson<AnswerReview>(runId, "answer_review.json")),
    settle(getRunArtifactJson<VerificationReport>(runId, "verification_report.json")),
    settle(getRunArtifactJson<HumanReviewQueue>(runId, "human_review_queue.json")),
    settle(getRunArtifactJson<GeneratedLessonPackage>(runId, "generated_lesson_package.json")),
    settle(getRunArtifactJson<ResearchPlanArtifact>(runId, "research_plan.json")),
    settle(getRunArtifactJson<RetrievalStrategyArtifact>(runId, "retrieval_strategy.json")),
    settle(getRunArtifactJson<SourceCoverageReportArtifact>(runId, "source_coverage_report.json")),
    settle(getRunArtifactJson<EvidenceBoundLessonPlanArtifact>(runId, "evidence_bound_lesson_plan.json")),
    settle(getRunArtifactJson<GenericnessReportArtifact>(runId, "genericness_report.json")),
    settle(getRunArtifactJson<TopicProfileUpdateArtifact>(runId, "topic_profile_update.json")),
    settle(getRunArtifactJson<SourceExpansionSuggestionsArtifact>(runId, "source_expansion_suggestions.json")),
    settle(getRunArtifactJson<LessonEvolutionReportArtifact>(runId, "lesson_evolution_report.json")),
    settle(getRunArtifactJson<LibraryExpansionPlanArtifact>(runId, "library_expansion_plan.json")),
    settle(getRunArtifactJson<LibraryExpansionExecutionArtifact>(runId, "library_expansion_execution.json")),
    settle(getRunArtifactJson<LibraryImprovementReportArtifact>(runId, "library_improvement_report.json")),
    settle(getRunArtifactJson<SourcePromotionReportArtifact>(runId, "source_promotion_report.json")),
    settle(getRunArtifactJson<GapClosureReportArtifact>(runId, "gap_closure_report.json")),
    settle(getRunArtifactJson<GapClosureOrchestrationArtifact>(runId, "gap_closure_orchestration.json")),
  ]);

  return {
    run,
    artifacts: artifactsRes?.artifacts ?? [],
    proof,
    harness,
    learning,
    lesson,
    nextTask,
    modelConfig,
    chunks: artifactContent(chunks) ?? [],
    claimMap: artifactContent(claimMap) ?? [],
    atomicClaims: artifactContent(atomicClaims) ?? [],
    evidence: artifactContent(evidence) ?? [],
    citation: artifactContent(citation),
    grounding: artifactContent(grounding),
    diagnostics: artifactContent(diagnostics),
    manifest: artifactContent(manifest),
    answerReview: artifactContent(answerReview),
    verification: artifactContent(verification),
    humanReviewQueue: artifactContent(humanReviewQueue),
    lessonPackage: artifactContent(lessonPackage),
    researchPlan: artifactContent(researchPlan),
    retrievalStrategy: artifactContent(retrievalStrategy),
    sourceCoverageReport: artifactContent(sourceCoverageReport),
    evidenceBoundLessonPlan: artifactContent(evidenceBoundLessonPlan),
    genericnessReport: artifactContent(genericnessReport),
    topicProfileUpdate: artifactContent(topicProfileUpdate),
    sourceExpansionSuggestions: artifactContent(sourceExpansionSuggestions),
    lessonEvolutionReport: artifactContent(lessonEvolutionReport),
    libraryExpansionPlan: artifactContent(libraryExpansionPlan),
    libraryExpansionExecution: artifactContent(libraryExpansionExecution),
    libraryImprovementReport: artifactContent(libraryImprovementReport),
    sourcePromotionReport: artifactContent(sourcePromotionReport),
    gapClosureReport: artifactContent(gapClosureReport),
    gapClosureOrchestration: artifactContent(gapClosureOrchestration),
  };
}
