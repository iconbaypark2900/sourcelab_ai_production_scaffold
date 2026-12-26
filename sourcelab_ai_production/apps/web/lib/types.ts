/**
 * TypeScript contracts for the SourceLab FastAPI backend.
 *
 * Every interface here mirrors a verified backend response shape
 * (src/sourcelab/api/schemas.py + src/sourcelab/ui/run_loader.py) or a
 * verified run-artifact JSON shape (artifacts/runs/<id>/*.json). Do not add
 * fields the backend does not actually return.
 */

export type TrustTier = "A" | "B" | "C" | "D" | "E";

export type StageStatus = "PASS" | "REVIEW" | "BLOCKED" | "MISSING";

// ---------------------------------------------------------------------------
// Health / version  (GET /health, /ready, /version)
// ---------------------------------------------------------------------------

export interface HealthResponse {
  status: string;
}

export interface ReadinessResponse {
  status: string;
  components: Record<string, string>;
}

export interface VersionResponse {
  version: string;
  release_label: string;
  api_version: string;
  python_version: string;
  project_root: string;
  artifacts_directory: string;
}

// ---------------------------------------------------------------------------
// Runs  (GET /runs/, /runs/latest, /runs/{id})
// ---------------------------------------------------------------------------

export interface RunSummary {
  run_id: string;
  run_dir: string;
  topic: string;
  harness_passed: boolean | null;
  proof_bundle_status: string;
  answer_score: number | null;
  has_answer: boolean;
  rubric_alignment_score: number | null;
  uncapped_score: number | null;
  overall_score: number | null;
  cap_reason: string;
  needs_review: boolean | null;
  human_review_reason: string;
  source_grounding_score: number | null;
  concept_overlap_grounding_score: number | null;
  citation_resolution_rate: number | null;
  unsupported_high_risk_claims: number;
  human_review_count: number;
  artifact_count: number;
  created_at: string;
  next_task_focus: string;
}

export interface RunListResponse {
  runs: RunSummary[];
  total: number;
}

// ---------------------------------------------------------------------------
// Artifacts  (GET /runs/{id}/artifacts and /runs/{id}/artifacts/{name})
// ---------------------------------------------------------------------------

export interface ArtifactRow {
  name: string;
  artifact_type: string;
  required: boolean;
  exists: boolean;
  validated: boolean;
  sha256: string;
  size: number;
}

export interface ArtifactListResponse {
  artifacts: ArtifactRow[];
  total: number;
}

export interface RunArtifactContentResponse<T = unknown> {
  run_id: string;
  artifact_name: string;
  exists: boolean;
  artifact_type: "json" | "markdown" | "text" | "unknown";
  content_json: T | null;
  content_text: string | null;
}

// ---------------------------------------------------------------------------
// Proof bundle  (GET /runs/{id}/proof)
// ---------------------------------------------------------------------------

export interface ProofSummary {
  run_id?: string;
  created_at?: string;
  topic?: string;
  harness_passed?: boolean;
  citation_resolution_rate?: number;
  unsupported_high_risk_claims?: number;
  human_review_items?: number;
  conflicts_detected?: number;
  release_gate_status?: string;
  answer_score?: number;
  artifact_count?: number;
  artifacts?: string[];
  [key: string]: unknown;
}

export interface ProofBundleResponse {
  run_id: string;
  status: string;
  manifest: Record<string, unknown>;
  summary: ProofSummary;
}

// ---------------------------------------------------------------------------
// Harness  (GET /runs/{id}/harness)
// ---------------------------------------------------------------------------

export interface HarnessCheck {
  check_name: string;
  passed: boolean;
  severity: string;
  message: string;
  details: Record<string, unknown>;
}

export interface HarnessReportResponse {
  run_id: string;
  passed: boolean;
  checks: HarnessCheck[];
  blocking_failures: string[];
  warnings: string[];
  artifact_count: number;
}

// ---------------------------------------------------------------------------
// Learning  (GET /learning/reports/{id}, /learning/next-task/{id})
// ---------------------------------------------------------------------------

export interface LearningReportJson {
  overall_score?: number;
  rubric_alignment_score?: number;
  uncapped_score?: number;
  final_score?: number;
  cap_reason?: string;
  human_review_reason?: string;
  rubric_breakdown?: Record<string, number>;
  strengths?: string[];
  weaknesses?: string[];
  topic_mastery_before?: number;
  topic_mastery_after?: number;
  recommended_focus?: string;
  human_review_flag?: boolean;
  [key: string]: unknown;
}

export interface LearningReportResponse {
  run_id: string;
  topic: string;
  report_markdown: string;
  report_json: LearningReportJson;
}

export interface NextTaskResponse {
  topic: string;
  focus: string;
  task_format: string;
  difficulty: number;
  guidance_level: number;
  reason: string;
}

// ---------------------------------------------------------------------------
// Answer submission  (POST /learning/answers)
// ---------------------------------------------------------------------------

/** Request body for POST /learning/answers. */
export interface AnswerSubmitRequest {
  /** Concrete run id, the literal "latest", or null for the most recent run. */
  run_id?: string | null;
  answer_text: string;
  /** Optional; resolved from the run manifest server-side when omitted. */
  topic?: string | null;
  /** Accepted for forward-compat; local mode is single-user (local_user). */
  user_id?: string;
}

/** Response for POST /learning/answers — the transparent v1.0.2 metrics. */
export interface AnswerSubmitResponse {
  run_id: string;
  topic: string;
  attempt_id?: string | null;
  attempt_manifest_path?: string | null;
  overall_score: number | null;
  rubric_alignment_score: number | null;
  uncapped_score: number | null;
  source_grounding_score: number | null;
  concept_overlap_grounding_score: number | null;
  needs_review: boolean | null;
  cap_reason: string;
  human_review_reason: string;
  next_task_focus: string;
  next_task_decision: Record<string, unknown>;
  learning_report_path: string | null;
  // Legacy / backward-compatible fields.
  score: number;
  feedback: string;
  next_task_id: string | null;
  breakdown: Record<string, number>;
}

/** Summary row from GET /learning/answers/{run_id}. */
export interface AnswerAttemptSummary {
  attempt_id: string;
  created_at: string;
  overall_score: number;
  uncapped_score: number;
  rubric_alignment_score: number;
  needs_review: boolean;
  cap_reason: string;
  next_task_focus: string;
}

/** Response from GET /learning/answers/{run_id}. */
export interface AnswerHistoryResponse {
  run_id: string;
  attempts: AnswerAttemptSummary[];
  total: number;
}

/** Manifest embedded in attempt detail. */
export interface AnswerAttemptManifest {
  attempt_id: string;
  run_id: string;
  created_at: string;
  user_id: string;
  answer_preview: string;
  overall_score: number;
  rubric_alignment_score: number;
  uncapped_score: number;
  needs_review: boolean;
  cap_reason: string;
  human_review_reason: string;
  next_task_focus: string;
}

/** Response from GET /learning/answers/{run_id}/{attempt_id}. */
export interface AnswerAttemptDetail {
  run_id: string;
  attempt_id: string;
  manifest: AnswerAttemptManifest;
  answer_submission: AnswerSubmissionArtifact;
  answer_review: AnswerReview;
  source_grounding_review: SourceGroundingReview;
  mastery_update: Record<string, unknown>;
  learning_report: LearningReportJson;
  learning_report_md: string;
  next_task_decision: NextTaskDecisionArtifact;
  artifact_names: string[];
}

/** answer_submission.json shape inside attempt detail. */
export interface AnswerSubmissionArtifact {
  answer_id?: string;
  topic?: string;
  run_id?: string;
  lesson_id?: string;
  answer_text?: string;
  submitted_at?: string;
  [key: string]: unknown;
}

/** next_task_decision.json shape inside attempt detail. */
export interface NextTaskDecisionArtifact {
  topic?: string;
  focus?: string;
  task_format?: string;
  difficulty?: number;
  guidance_level?: number;
  reason?: string;
  score?: number;
  [key: string]: unknown;
}

/** Response from GET /learning/answers/{run_id}/diff. */
export interface AnswerDiffResponse {
  run_id: string;
  from_attempt_id: string;
  to_attempt_id: string;
  score_delta: number;
  rubric_alignment_delta: number;
  uncapped_delta: number;
  grounding_delta: number;
  needs_review_changed: boolean;
  cap_reason_changed: boolean;
  strengths_added: string[];
  strengths_removed: string[];
  weaknesses_added: string[];
  weaknesses_removed: string[];
  next_task_changed: boolean;
  from_next_task_focus: string;
  to_next_task_focus: string;
  from_overall_score: number;
  to_overall_score: number;
  from_needs_review: boolean;
  to_needs_review: boolean;
  from_cap_reason: string;
  to_cap_reason: string;
}

// ---------------------------------------------------------------------------
// Lessons  (GET /lessons/{id})
// ---------------------------------------------------------------------------

export interface LessonShowResponse {
  run_id: string;
  topic: string;
  lesson_markdown: string;
  answer_key_markdown: string | null;
  sources: string[];
}

/** Request body for POST /lessons/. */
export interface CreateLessonRunRequest {
  topic: string;
  source_pack: string;
  difficulty?: number;
  lesson_format?:
    | "architecture_review"
    | "implementation_plan"
    | "concept_lesson"
    | "threat_model"
    | "quiz"
    | "executive_explanation"
    | "debugging"
    | "hands_on_lab"
    | "risk_review";
  retrieval_mode?: "hybrid" | "keyword" | "vector";
  model_mode?: "deterministic" | "local" | "local_llm" | "ollama" | "openai_compatible";
  level?: "beginner" | "intermediate" | "advanced";
  task_format?: string;
}

/** Response for POST /lessons/. */
export interface CreateLessonRunResponse {
  lesson_id: string;
  run_id: string;
  status: string;
  topic: string;
  source_pack: string;
  harness_status: string;
  proof_status: string;
  artifact_count: number;
  run_url: string;
}

// ---------------------------------------------------------------------------
// Source packs  (GET /source-packs/ and /{name}/status, /{name}/validate)
// ---------------------------------------------------------------------------

export interface SourcePackInfo {
  pack_name: string;
  version: string;
  title: string;
  description: string;
  source_count: number;
  eval_count: number;
}

export interface SourcePackListResponse {
  packs: SourcePackInfo[];
  total: number;
}

export interface SourcePackStatusResponse {
  installed: boolean;
  pack_name: string;
  version: string;
  total_sources: number;
  installed_count: number;
  installed_sources: string[];
  error: string | null;
}

export interface SourcePackValidationResponse {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Evals  (GET /evals/latest/{pack_name}, POST /evals/run)
// ---------------------------------------------------------------------------

export interface GoldenEvalFailure {
  case_index?: number;
  case_description?: string;
  expected?: string;
  actual?: string;
  details?: string;
}

export interface GoldenEvalReport {
  eval_name?: string;
  pack_name?: string;
  total_cases?: number;
  passed_cases?: number;
  failed_cases?: number;
  pass_rate?: number;
  failures?: GoldenEvalFailure[];
  diagnostics?: unknown[];
  created_at?: string;
}

export interface GoldenEvalSummary {
  pack_name?: string;
  total_evals?: number;
  total_cases?: number;
  total_passed?: number;
  total_failed?: number;
  overall_pass_rate?: number;
  eval_reports?: GoldenEvalReport[];
  created_at?: string;
  [key: string]: unknown;
}

export interface EvalsLatestResponse {
  pack_name: string;
  summary: GoldenEvalSummary;
  markdown: string;
}

export interface EvalsRunResponse {
  status: string;
  pack_name: string;
  summary: GoldenEvalSummary | null;
  results: Record<string, unknown>;
  output_dir: string;
}

export interface EvalsHistoryEntry {
  snapshot_at: string;
  pack_name?: string | null;
  total_evals?: number | null;
  total_cases?: number | null;
  total_passed?: number | null;
  total_failed?: number | null;
  overall_pass_rate?: number | null;
}

export interface EvalsHistoryResponse {
  pack_name: string;
  history: EvalsHistoryEntry[];
  latest_pass_rate: number | null;
  previous_pass_rate: number | null;
  pass_rate_delta: number | null;
  run_count: number;
}

export interface PackThresholdCheck {
  name: string;
  passed: boolean;
  actual: number | string | null;
  required: number | string | null;
  message: string;
}

export interface PackThresholdResponse {
  pack_name: string;
  thresholds: {
    min_pass_rate: number;
    min_cases: number;
    required_evals: string[];
  };
  overall_pass_rate: number | null;
  total_cases: number;
  total_failed: number;
  eval_names: string[];
  checks: PackThresholdCheck[];
  meets_thresholds: boolean;
}

// ---------------------------------------------------------------------------
// Models  (GET /models/config, /models/health)
// ---------------------------------------------------------------------------

export interface ModelConfigResponse {
  mode: string;
  backend: string;
  model_name: string;
  base_url: string;
  timeout_seconds: number;
  fallback: string;
}

export interface ModelHealthResponse {
  backend: string;
  available: boolean;
  model_name: string;
  latency_ms: number;
  error: string | null;
}

// ---------------------------------------------------------------------------
// Run-artifact JSON payloads (content_json shapes)
// ---------------------------------------------------------------------------

/** retrieved_chunks.json -> list[SearchResult] */
export interface RetrievedChunk {
  chunk_id: string;
  source_id: string;
  title: string;
  score: number;
  trust_tier: TrustTier | string;
  text_preview: string;
}

/** claim_map.json -> list[ClaimRecord] */
export interface ClaimRecord {
  claim: string;
  support_status: string;
  source_id: string | null;
  chunk_id: string | null;
  trust_tier: TrustTier | string | null;
  severity: string;
}

/** atomic_claims.json -> list[AtomicClaim] */
export interface AtomicClaim {
  claim_id: string;
  text: string;
  claim_type: string;
  severity: string;
  source_id: string | null;
  chunk_id: string | null;
  trust_tier: TrustTier | string | null;
  origin: string;
  confidence: number;
}

/** evidence_matches.json -> list[EvidenceMatch] */
export interface EvidenceMatch {
  claim_id: string;
  chunk_id: string;
  source_id: string;
  trust_tier: TrustTier | string;
  overlap_score: number;
  phrase_matches: string[];
  match_quality: string;
}

/** citation_resolution.json -> CitationResolutionResult */
export interface CitationResolution {
  total_claims: number;
  supported_claims: number;
  unsupported_claims: number;
  uncertain_claims: number;
  conflicting_claims: number;
  resolution_rate: number;
  unsupported_high_risk: number;
  needs_review: number;
  has_blocking_issues: boolean;
}

/** source_grounding_review.json -> SourceGroundingReview */
export interface SourceGroundingReview {
  answer_id: string;
  topic: string;
  matched_source_ids: string[];
  matched_chunk_ids: string[];
  matched_terms: string[];
  unsupported_phrases: string[];
  source_grounding_score: number;
  total_source_concepts: number;
  matched_source_concepts: number;
  created_at: string;
}

/** answer_review.json -> AnswerReviewV2 */
export interface AnswerCriterionScore {
  criterion_name: string;
  weight: number;
  score: number;
  evidence: string;
  feedback: string;
}

export interface AnswerReview {
  answer_id: string;
  topic: string;
  overall_score: number;
  criterion_scores: AnswerCriterionScore[];
  source_grounding_score: number;
  rubric_alignment_score: number;
  uncapped_score: number;
  cap_reason: string;
  strengths: string[];
  weaknesses: string[];
  recommended_focus: string;
  needs_review: boolean;
  review_reason: string;
  created_at: string;
}

/** verification_report.json -> VerificationReport */
export interface ClaimVerificationResult {
  claim_id: string;
  claim_text: string;
  claim_type: string;
  support_status: string;
  severity: string;
  evidence_matches: EvidenceMatch[];
  best_match_score: number;
  requires_human_review: boolean;
  review_reason: string | null;
  llm_entailment_used?: boolean;
  llm_entailment_score?: number | null;
  llm_entailment_label?: string | null;
  llm_entailment_reasoning?: string | null;
  llm_entailment_warnings?: string[];
  blended_score?: number | null;
}

export interface VerificationSummary {
  total_claims: number;
  supported: number;
  unsupported: number;
  uncertain: number;
  conflicting: number;
  support_rate: number;
  high_risk_unsupported: number;
  citation_resolution_rate: number;
  human_review_items: number;
  conflicts_detected: number;
  release_gate_status: string;
}

export interface VerificationReport {
  run_id: string;
  timestamp: string;
  topic: string;
  summary: VerificationSummary;
  claims: ClaimVerificationResult[];
  citation_resolution: CitationResolution;
  conflicts: Array<{
    conflict_id: string;
    claim_id_1: string;
    claim_id_2: string;
    claim_text_1: string;
    claim_text_2: string;
    conflict_type: string;
    severity: string;
    requires_resolution: boolean;
  }>;
  human_review_items: HumanReviewItem[];
  release_gate_passed?: boolean;
  blocking_reasons?: string[];
}

/** human_review_queue.json */
export interface HumanReviewItem {
  item_id: string;
  claim_id: string;
  claim_text: string;
  reason: string;
  priority: "low" | "medium" | "high" | string;
  evidence_summary: string;
  recommended_action: string;
}

export interface HumanReviewQueue {
  total_items: number;
  high_priority: number;
  medium_priority: number;
  low_priority: number;
  items: HumanReviewItem[];
}

/** generated_lesson_package.json -> GeneratedLessonPackage (subset) */
export interface GeneratedLessonPackage {
  topic: string;
  level?: string;
  scenario?: {
    title?: string;
    context?: string;
    audience?: string;
    task_format?: string;
    difficulty?: number;
    source_ids?: string[];
    chunk_ids?: string[];
  };
  lesson?: {
    title?: string;
    learning_objectives?: string[];
    required_source_concepts?: string[];
    task_instructions?: string;
    expected_answer_qualities?: string[];
    failure_traps?: string[];
    source_ids?: string[];
    chunk_ids?: string[];
  };
  rubric?: unknown;
  answer_key?: unknown;
  source_ids?: string[];
  chunk_ids?: string[];
  generation_trace?: Record<string, unknown>;
}

/** run_manifest.json -> RunManifest (subset we use) */
export interface RunManifest {
  run_id?: string;
  created_at?: string;
  topic?: string;
  source_policy?: string;
  retrieval_mode?: string;
  generation_backend?: string;
  verification_version?: string;
  artifact_count?: number;
  status?: string;
  [key: string]: unknown;
}

/** retrieval_diagnostics.json -> RetrievalDiagnostics (subset we use) */
export interface RetrievalDiagnostics {
  query?: string;
  mode?: string;
  backend?: string;
  store?: string;
  result_count?: number;
  total_chunks?: number;
  source_ids?: string[];
  chunk_ids?: string[];
  trust_tiers?: string[];
  final_scores?: number[];
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Library-Aware Research Engine v1 artifacts
// ---------------------------------------------------------------------------

export type EvidenceOrigin = "source_pack" | "library_silver" | "promoted_candidate";
export type WeakLabel = "insufficient_evidence" | "thin_lesson" | "needs_source_expansion";
export type GenericnessVerdict = "specific" | "somewhat_generic" | "too_generic";
export type EvidenceStrength = "strong" | "moderate" | "weak" | "missing";

export interface ResearchPlanArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  subtopics?: Array<{ subtopic_id: string; title: string; rationale?: string; priority?: string }>;
  research_questions?: string[];
  target_domains?: string[];
  pack_focus_areas?: string[];
  methodology_notes?: string[];
  profile_context_used?: boolean;
  profile_weak_concepts?: string[];
  profile_known_gaps?: string[];
  profile_source_expansion_suggestions?: string[];
  follow_up_focus?: string[];
}

export interface RetrievalStrategyArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  queries?: Array<{ query_id: string; text: string; rationale?: string; priority?: string }>;
  origins_enabled?: EvidenceOrigin[];
  source_pack_source_count?: number;
  library_silver_card_count?: number;
  promoted_candidate_count?: number;
  hits?: Array<{
    chunk_id: string;
    source_id: string;
    library_card_id?: string | null;
    title: string;
    score: number;
    trust_tier: string;
    text_preview: string;
    origin: EvidenceOrigin;
    query_id: string;
  }>;
  selected_chunk_ids?: string[];
}

export interface SourceCoverageReportArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  coverage_score: number;
  retrieval_hit_count?: number;
  unique_source_count?: number;
  unique_library_card_count?: number;
  by_origin?: Array<{ origin: EvidenceOrigin; source_count?: number; chunk_count?: number; hit_count?: number }>;
  weak_labels?: WeakLabel[];
  gaps?: string[];
  notes?: string[];
}

export interface EvidenceBoundLessonPlanArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  sections?: Array<{
    section_id: string;
    title: string;
    objective?: string;
    source_ids?: string[];
    chunk_ids?: string[];
    library_card_ids?: string[];
    evidence_strength?: EvidenceStrength;
    gaps?: string[];
  }>;
  overall_evidence_strength?: EvidenceStrength;
  uncovered_objectives?: string[];
}

export interface GenericnessReportArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  verdict: GenericnessVerdict;
  genericness_score: number;
  signals?: Array<{ signal_id: string; description: string; weight?: number; triggered?: boolean }>;
  recommendations?: string[];
}

export interface TopicProfileUpdateArtifact {
  run_id: string;
  topic: string;
  topic_slug: string;
  source_pack: string;
  generated_at?: string;
  coverage_score?: number;
  weak_labels?: WeakLabel[];
  genericness_verdict?: GenericnessVerdict;
  new_gaps?: string[];
  applied?: boolean;
}

export interface TopicProfileArtifact {
  topic: string;
  topic_slug: string;
  source_pack: string;
  run_count?: number;
  answer_submit_count?: number;
  avg_coverage_score?: number;
  last_coverage_score?: number | null;
  weak_label_counts?: Record<string, number>;
  genericness_history?: GenericnessVerdict[];
  frequent_gaps?: string[];
  last_run_id?: string | null;
  orchestration_runs?: string[];
  followup_chain?: string[];
  last_gap_closure_verdict?: GapClosureVerdict | null;
  updated_at?: string;
}

export interface SourceExpansionSuggestionsArtifact {
  run_id: string;
  generated_at?: string;
  thin_evidence?: boolean;
  triggers?: string[];
  suggestions?: Array<{
    suggestion_id: string;
    reason: string;
    collector: string;
    query_hint?: string;
    domain_tags?: string[];
    priority?: string;
  }>;
}

export type EvolutionVerdict = "improved" | "unchanged" | "worse" | "insufficient_history";

export interface LessonEvolutionReportArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  previous_run_ids?: string[];
  profile_used?: boolean;
  changes_from_previous?: Array<{ area: string; description: string }>;
  quality_delta?: {
    coverage_delta?: number | null;
    genericness_score_delta?: number | null;
    gaps_closed?: string[];
    gaps_new?: string[];
    weak_concepts_addressed?: string[];
  };
  verdict: EvolutionVerdict;
}

export interface LibraryExpansionPlanArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  recommended_collectors?: string[];
  collector_queries?: Array<{
    collector: string;
    query: string;
    example_command: string;
    priority?: string;
  }>;
  promotion_targets?: string[];
  manual_source_requests?: string[];
}

export interface LibraryExpansionExecutionArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  mode?: "dry_run" | "execute";
  baseline_run_id?: string | null;
  baseline_topic?: string | null;
  baseline_source_pack?: string | null;
  collector_commands?: string[];
  executed_collectors?: Array<{
    collector: string;
    query: string;
    command: string;
    status: string;
    priority?: string;
    message?: string;
  }>;
  manual_collectors?: Array<{
    collector: string;
    query: string;
    command: string;
    status: string;
    message?: string;
  }>;
  errors?: string[];
}

export interface LibraryImprovementReportArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  raw_sources_before?: number;
  raw_sources_after?: number;
  source_cards_before?: number;
  source_cards_after?: number;
  chunks_before?: number;
  chunks_after?: number;
  new_source_cards?: number;
  new_chunks?: number;
  quality_before?: number;
  quality_after?: number;
  promotion_candidates_before?: number;
  promotion_candidates_after?: number;
  executed_collectors?: string[];
  manual_collectors?: string[];
  errors?: string[];
}

export interface SourcePromotionReportArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  mode?: "dry_run" | "force";
  min_quality?: number;
  missing_evidence_terms?: string[];
  target_domains?: string[];
  candidates?: Array<{
    source_id: string;
    title: string;
    domain_tags?: string[];
    quality_score?: number;
    match_reasons?: string[];
    proposed_filename?: string;
    status?: string;
    reason?: string;
  }>;
  promoted_count?: number;
  skipped_count?: number;
}

export type GapClosureVerdict = "improved" | "unchanged" | "worse" | "insufficient_data";

export interface GapClosureReportArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  baseline_run_id?: string | null;
  follow_up_run_id?: string | null;
  coverage_score_before?: number | null;
  coverage_score_after?: number | null;
  genericness_before?: number | null;
  genericness_after?: number | null;
  missing_evidence_before?: string[];
  missing_evidence_after?: string[];
  new_sources_used?: string[];
  new_library_cards_used?: string[];
  gaps_closed?: string[];
  gaps_remaining?: string[];
  verdict: GapClosureVerdict;
}

export interface GapClosureOrchestrationArtifact {
  run_id: string;
  topic: string;
  source_pack: string;
  generated_at?: string;
  mode?: "dry_run" | "execute";
  steps?: Array<{
    step_id: string;
    name: string;
    status: string;
    message?: string;
  }>;
  commands_planned?: string[];
  commands_executed?: string[];
  reports_written?: string[];
  promotion_status?: string;
  manifest_repair_status?: string;
  followup_lesson_command?: string;
  followup_run_id?: string | null;
  gap_closure_verdict?: GapClosureVerdict | null;
  answer_submit_status?: string;
  answer_source?: string | null;
  answer_submission_run_id?: string | null;
  answer_score?: number | null;
  answer_review_required?: boolean;
  topic_profile_updated?: boolean;
  answer_artifacts_written?: string[];
  errors?: string[];
  warnings?: string[];
}

// ---------------------------------------------------------------------------
// Composed Run Studio context (what `refreshRunContext` resolves)
// ---------------------------------------------------------------------------

/**
 * The full bundle the Run Studio page renders. Composed client-side from the
 * run summary plus the read-only artifact-content endpoint. Optional artifacts
 * resolve to null/[] (settled) so a partial run never breaks the page.
 */
export interface RunStudioContext {
  run: RunSummary;
  artifacts: ArtifactRow[];
  proof: ProofBundleResponse | null;
  harness: HarnessReportResponse | null;
  learning: LearningReportResponse | null;
  lesson: LessonShowResponse | null;
  nextTask: NextTaskResponse | null;
  modelConfig: ModelConfigResponse | null;
  chunks: RetrievedChunk[];
  claimMap: ClaimRecord[];
  atomicClaims: AtomicClaim[];
  evidence: EvidenceMatch[];
  citation: CitationResolution | null;
  grounding: SourceGroundingReview | null;
  diagnostics: RetrievalDiagnostics | null;
  manifest: RunManifest | null;
  answerReview: AnswerReview | null;
  verification: VerificationReport | null;
  humanReviewQueue: HumanReviewQueue | null;
  lessonPackage: GeneratedLessonPackage | null;
  researchPlan: ResearchPlanArtifact | null;
  retrievalStrategy: RetrievalStrategyArtifact | null;
  sourceCoverageReport: SourceCoverageReportArtifact | null;
  evidenceBoundLessonPlan: EvidenceBoundLessonPlanArtifact | null;
  genericnessReport: GenericnessReportArtifact | null;
  topicProfileUpdate: TopicProfileUpdateArtifact | null;
  sourceExpansionSuggestions: SourceExpansionSuggestionsArtifact | null;
  lessonEvolutionReport: LessonEvolutionReportArtifact | null;
  libraryExpansionPlan: LibraryExpansionPlanArtifact | null;
  libraryExpansionExecution: LibraryExpansionExecutionArtifact | null;
  libraryImprovementReport: LibraryImprovementReportArtifact | null;
  sourcePromotionReport: SourcePromotionReportArtifact | null;
  gapClosureReport: GapClosureReportArtifact | null;
  gapClosureOrchestration: GapClosureOrchestrationArtifact | null;
}

// ---------------------------------------------------------------------------
// Batch runs & comparison (v2.0)
// ---------------------------------------------------------------------------

export interface BatchItemRequest {
  topic: string;
  source_pack: string;
  difficulty?: number;
  lesson_format?: CreateLessonRunRequest["lesson_format"];
  retrieval_mode?: CreateLessonRunRequest["retrieval_mode"];
  model_mode?: CreateLessonRunRequest["model_mode"];
}

export interface BatchCreateRequest {
  batch_name: string;
  items: BatchItemRequest[];
}

export interface BatchRunResult {
  index: number;
  run_id: string;
  topic: string;
  source_pack: string;
  status: string;
  harness_status: string;
  proof_status: string;
  artifact_count: number;
  run_url: string;
}

export interface BatchFailure {
  index: number;
  topic: string;
  source_pack: string;
  error: string;
}

export interface BatchCreateResponse {
  batch_id: string;
  batch_name: string;
  status: string;
  created_at: string;
  runs: BatchRunResult[];
  failures: BatchFailure[];
}

export interface BatchListItem {
  batch_id: string;
  batch_name: string;
  created_at: string;
  status: string;
  run_count: number;
  failure_count: number;
  topics: string[];
  source_packs: string[];
}

export interface BatchListResponse {
  batches: BatchListItem[];
  total: number;
}

export interface BatchDetailResponse {
  batch_id: string;
  batch_name: string;
  created_at: string;
  status: string;
  version: string;
  items: BatchItemRequest[];
  runs: BatchRunResult[];
  failures: BatchFailure[];
  run_ids: string[];
  run_summaries: RunSummary[];
  summary: Record<string, unknown>;
  batch_dir: string;
  has_comparison: boolean;
}

export interface RetrievalOverlapPair {
  run_id_a: string;
  run_id_b: string;
  shared_source_ids: string[];
  shared_chunk_ids: string[];
  source_jaccard: number;
  chunk_jaccard: number;
  unique_sources_a: string[];
  unique_sources_b: string[];
  unique_chunks_a: string[];
  unique_chunks_b: string[];
}

export interface ClaimStatsPerRun {
  run_id: string;
  total_claims: number;
  supported_claims: number;
  unsupported_claims: number;
  uncertain_claims: number;
  needs_review: number;
  unsupported_high_risk: number;
  citation_resolution_rate: number | null;
  has_blocking_issues: boolean;
}

export interface ProofGatePerRun {
  run_id: string;
  harness_passed: boolean | null;
  proof_bundle_status: string;
  release_gate_status: string;
  artifact_count: number;
  missing_required: string[];
  failed_validation: string[];
}

export interface LessonComparisonPerRun {
  run_id: string;
  topic: string;
  lesson_format: string;
  source_pack: string;
  difficulty: number | null;
  retrieval_mode: string;
  lesson_length_chars: number;
  section_count: number;
}

export interface RunComparisonResponse {
  run_ids: string[];
  compared_at: string;
  retrieval_overlap: {
    per_run: Array<{
      run_id: string;
      source_ids: string[];
      chunk_ids: string[];
      source_count: number;
      chunk_count: number;
    }>;
    pairwise: RetrievalOverlapPair[];
    all_shared_source_ids: string[];
    all_shared_chunk_ids: string[];
  };
  claim_deltas: {
    per_run: ClaimStatsPerRun[];
    pairwise_deltas: Array<{
      run_id_a: string;
      run_id_b: string;
      total_claims_delta: number;
      supported_delta: number;
      unsupported_delta: number;
      resolution_rate_delta: number | null;
      high_risk_delta: number;
    }>;
  };
  proof_gate_comparison: {
    per_run: ProofGatePerRun[];
    all_passed_harness: boolean;
    all_passed_proof: boolean;
  };
  lesson_comparison: {
    per_run: LessonComparisonPerRun[];
  };
  recommendation: string;
  artifact_paths: Record<string, string>;
}

export interface BatchReportResponse {
  batch_id: string;
  comparison_report_json: RunComparisonResponse;
  comparison_report_md: string;
  batch_summary: Record<string, unknown>;
  report_paths: Record<string, string>;
}

export interface AnswerComparePerRun {
  run_id: string;
  topic: string;
  attempt_count: number;
  latest_attempt_id: string;
  latest_score: number;
  best_attempt_id: string;
  best_score: number;
  needs_review_count: number;
  capped_count: number;
  latest_cap_reason: string;
  latest_next_task_focus: string;
  best_next_task_focus: string;
}

export interface AnswerCompareSummary {
  total_runs: number;
  runs_with_attempts: number;
  runs_without_attempts: number;
  run_ids_without_attempts: string[];
  best_run_by_best_score: string;
  weakest_by_latest: string;
  avg_latest_score: number | null;
  avg_best_score: number | null;
  review_heavy_runs: string[];
}

export interface AnswerCompareResponse {
  run_ids: string[];
  compared_at: string;
  per_run: AnswerComparePerRun[];
  summary: AnswerCompareSummary;
  recommendation: string;
  batch_id?: string;
}

// ---------------------------------------------------------------------------
// Curriculum / Progress  (GET /learning/curriculum)
// ---------------------------------------------------------------------------

export interface SkillAttempt {
  attempt_id: string;
  topic: string;
  run_id: string;
  score: number;
  difficulty: number;
  task_format: string;
  source_grounding_score: number;
  timestamp: string;
}

export interface WeaknessRecord {
  criterion: string;
  topic: string;
  occurrences: number;
  average_score: number;
  first_seen: string;
  last_seen: string;
  recommendation: string;
}

export interface FullSkillProfile {
  profile_id: string;
  topic?: string | null;
  attempts: SkillAttempt[];
  mastery: Record<string, number>;
  criterion_mastery: Record<string, Record<string, number>>;
  strengths: string[];
  weaknesses: WeaknessRecord[];
  source_grounding_history: number[];
  preferred_next_difficulty: number;
  preferred_guidance_level: number;
  last_practiced: string;
}

export interface CurriculumResponse {
  profile: FullSkillProfile;
  latest_report: Record<string, unknown> | null;
  latest_next_task: Record<string, unknown> | null;
}
