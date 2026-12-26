import type { PillTone } from "@/components/StatusPill";
import type {
  AtomicClaim,
  ClaimRecord,
  ClaimStatsPerRun,
  CitationResolution,
  EvidenceMatch,
  GeneratedLessonPackage,
  HumanReviewItem,
  HumanReviewQueue,
  LearningReportResponse,
  LessonComparisonPerRun,
  RetrievalDiagnostics,
  RetrievedChunk,
  RunComparisonResponse,
  RunStudioContext,
  VerificationReport,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// Verdict & labels
// ---------------------------------------------------------------------------

export type ResearchVerdict =
  | "ready_to_study"
  | "needs_source_review"
  | "needs_claim_review"
  | "insufficient_evidence";

export type SourceCoverageLabelKey =
  | "strong"
  | "thin"
  | "single_source"
  | "low_trust"
  | "no_diversity";

export type ClaimValidationGroup =
  | "supported"
  | "needs_review"
  | "unsupported"
  | "conflicting"
  | "uncited";

export type LessonQualityLabel =
  | "complete"
  | "draft"
  | "missing_rubric"
  | "missing_answer_key"
  | "thin_scenario"
  | "insufficient";

export interface SourceCoverageLabel {
  key: SourceCoverageLabelKey;
  text: string;
  tone: PillTone;
}

export interface GroupedClaim {
  claimId: string;
  text: string;
  claimType: string;
  severity: string;
  supportStatus: string;
  sourceId: string | null;
  chunkId: string | null;
  reviewReason: string | null;
  evidenceCount: number;
}

export interface ClaimValidationGroups {
  supported: GroupedClaim[];
  needs_review: GroupedClaim[];
  unsupported: GroupedClaim[];
  conflicting: GroupedClaim[];
  uncited: GroupedClaim[];
}

export interface ResearchGap {
  id: string;
  category: "source" | "claim" | "lesson" | "citation";
  title: string;
  detail: string;
  suggestedQueries: string[];
}

export interface ResearchAction {
  id: string;
  priority: number;
  title: string;
  detail: string;
  anchor: string;
  tab?: "submit" | "history" | "diff";
}

export interface ResearchOverviewMetrics {
  supportRate: number | null;
  citationResolutionRate: number | null;
  sourceCount: number;
  chunkCount: number;
  totalClaims: number;
  supportedClaims: number;
  needsReviewCount: number;
  unsupportedClaims: number;
  conflictingClaims: number;
  lessonQualityLabel: LessonQualityLabel;
  sourceLabels: SourceCoverageLabel[];
}

export interface BatchResearchMatrixRow {
  runId: string;
  topic: string;
  sourceCount: number;
  chunkCount: number;
  supportRate: number | null;
  citationRate: number | null;
  unsupportedClaims: number;
  needsReviewClaims: number;
  lessonQualityLabel: LessonQualityLabel;
  sourceLabels: SourceCoverageLabel[];
}

export interface BatchResearchMatrixRowLabel {
  key: string;
  text: string;
  tone: PillTone;
}

export type ResearchValidationInput = Pick<
  RunStudioContext,
  | "run"
  | "chunks"
  | "atomicClaims"
  | "claimMap"
  | "evidence"
  | "citation"
  | "verification"
  | "humanReviewQueue"
  | "lessonPackage"
  | "learning"
  | "diagnostics"
>;

const LOW_TRUST = new Set(["C", "D", "E"]);

function normalizeStatus(value: string | undefined | null): string {
  return (value ?? "").trim().toLowerCase();
}

function claimStats(input: ResearchValidationInput): {
  total: number;
  supported: number;
  unsupported: number;
  uncertain: number;
  conflicting: number;
  needsReview: number;
  supportRate: number | null;
  citationRate: number | null;
} {
  const citation = input.citation;
  const summary = input.verification?.summary;
  const total =
    citation?.total_claims ??
    summary?.total_claims ??
    input.atomicClaims.length ??
    input.claimMap.length;
  const supported = citation?.supported_claims ?? summary?.supported ?? 0;
  const unsupported = citation?.unsupported_claims ?? summary?.unsupported ?? 0;
  const uncertain = citation?.uncertain_claims ?? summary?.uncertain ?? 0;
  const conflicting = citation?.conflicting_claims ?? summary?.conflicting ?? 0;
  const needsReview =
    citation?.needs_review ??
    summary?.human_review_items ??
    input.humanReviewQueue?.total_items ??
    0;
  const supportRate =
    summary?.support_rate ??
    (total > 0 ? supported / total : null);
  const citationRate =
    citation?.resolution_rate ??
    summary?.citation_resolution_rate ??
    null;
  return {
    total,
    supported,
    unsupported,
    uncertain,
    conflicting,
    needsReview,
    supportRate,
    citationRate,
  };
}

export function computeSourceCoverageLabels(input: ResearchValidationInput): SourceCoverageLabel[] {
  const chunks = input.chunks;
  const labels: SourceCoverageLabel[] = [];
  if (!chunks.length) {
    return [{ key: "thin", text: "Thin", tone: "blocked" }];
  }

  const sourceIds = new Set(chunks.map((chunk) => chunk.source_id));
  const trustTiers = chunks.map((chunk) => String(chunk.trust_tier ?? "").toUpperCase());
  const lowTrustCount = trustTiers.filter((tier) => LOW_TRUST.has(tier)).length;
  const highTrustCount = trustTiers.filter((tier) => tier === "A" || tier === "B").length;

  if (sourceIds.size === 1) {
    labels.push({ key: "single_source", text: "Single-source", tone: "review" });
  }
  if (sourceIds.size <= 1 || chunks.length <= 2) {
    labels.push({ key: "thin", text: "Thin", tone: "review" });
  }
  if (lowTrustCount > 0 && lowTrustCount >= Math.ceil(chunks.length / 2)) {
    labels.push({ key: "low_trust", text: "Low trust", tone: "blocked" });
  }
  if (sourceIds.size >= 2 && chunks.every((chunk) => chunk.source_id === chunks[0]?.source_id)) {
    labels.push({ key: "no_diversity", text: "No diversity", tone: "review" });
  }
  if (
    sourceIds.size >= 3 &&
    chunks.length >= 3 &&
    highTrustCount >= Math.ceil(chunks.length / 2) &&
    !labels.some((label) => label.key === "thin" || label.key === "single_source")
  ) {
    labels.push({ key: "strong", text: "Strong", tone: "pass" });
  }

  return labels.length ? labels : [{ key: "thin", text: "Thin", tone: "review" }];
}

export function computeSourceCoverageDetails(input: ResearchValidationInput): {
  usedSourceIds: string[];
  unusedSourceIds: string[];
  chunkCount: number;
  trustTierCounts: Record<string, number>;
} {
  const usedSourceIds = [...new Set(input.chunks.map((chunk) => chunk.source_id))].sort();
  const packageSources = new Set([
    ...(input.lessonPackage?.source_ids ?? []),
    ...(input.lessonPackage?.scenario?.source_ids ?? []),
    ...(input.lessonPackage?.lesson?.source_ids ?? []),
  ]);
  const retrieved = new Set(usedSourceIds);
  const unusedSourceIds = [...packageSources].filter((id) => !retrieved.has(id)).sort();
  const trustTierCounts: Record<string, number> = {};
  for (const chunk of input.chunks) {
    const tier = String(chunk.trust_tier ?? "unknown");
    trustTierCounts[tier] = (trustTierCounts[tier] ?? 0) + 1;
  }
  return {
    usedSourceIds,
    unusedSourceIds,
    chunkCount: input.chunks.length,
    trustTierCounts,
  };
}

function buildGroupedClaim(
  claimId: string,
  text: string,
  claimType: string,
  severity: string,
  supportStatus: string,
  sourceId: string | null,
  chunkId: string | null,
  reviewReason: string | null,
  evidenceCount: number,
): GroupedClaim {
  return {
    claimId,
    text,
    claimType,
    severity,
    supportStatus,
    sourceId,
    chunkId,
    reviewReason,
    evidenceCount,
  };
}

function groupFromVerification(
  verification: VerificationReport,
  humanReview: HumanReviewQueue | null,
): ClaimValidationGroups {
  const reviewByClaim = new Map<string, HumanReviewItem>();
  for (const item of [...verification.human_review_items, ...(humanReview?.items ?? [])]) {
    reviewByClaim.set(item.claim_id, item);
  }

  const groups: ClaimValidationGroups = {
    supported: [],
    needs_review: [],
    unsupported: [],
    conflicting: [],
    uncited: [],
  };

  for (const claim of verification.claims) {
    const status = normalizeStatus(claim.support_status);
    const atomic = claim as unknown as { source_id?: string | null; chunk_id?: string | null };
    const sourceId = atomic.source_id ?? null;
    const chunkId = atomic.chunk_id ?? null;
    const reviewItem = reviewByClaim.get(claim.claim_id);
    const grouped = buildGroupedClaim(
      claim.claim_id,
      claim.claim_text,
      claim.claim_type,
      claim.severity,
      claim.support_status,
      sourceId,
      chunkId,
      claim.review_reason ?? reviewItem?.reason ?? null,
      claim.evidence_matches.length,
    );

    if (status === "supported") {
      groups.supported.push(grouped);
    } else if (status === "conflicting") {
      groups.conflicting.push(grouped);
    } else if (
      claim.requires_human_review ||
      reviewItem ||
      status === "uncertain"
    ) {
      groups.needs_review.push(grouped);
    } else if (status === "unsupported" && !sourceId && !chunkId && claim.evidence_matches.length === 0) {
      groups.uncited.push(grouped);
    } else if (status === "unsupported") {
      groups.unsupported.push(grouped);
    } else {
      groups.needs_review.push(grouped);
    }
  }

  return groups;
}

function groupFromArtifacts(
  atomicClaims: AtomicClaim[],
  claimMap: ClaimRecord[],
  evidence: EvidenceMatch[],
  humanReview: HumanReviewQueue | null,
): ClaimValidationGroups {
  const evidenceByClaim = new Map<string, number>();
  for (const match of evidence) {
    evidenceByClaim.set(match.claim_id, (evidenceByClaim.get(match.claim_id) ?? 0) + 1);
  }
  const statusByClaim = new Map(claimMap.map((row) => [row.claim, row.support_status]));
  const reviewByClaim = new Map((humanReview?.items ?? []).map((item) => [item.claim_id, item]));

  const groups: ClaimValidationGroups = {
    supported: [],
    needs_review: [],
    unsupported: [],
    conflicting: [],
    uncited: [],
  };

  for (const claim of atomicClaims) {
    const mapStatus = [...statusByClaim.entries()].find(([text]) => text === claim.text)?.[1];
    const status = normalizeStatus(mapStatus ?? "unsupported");
    const reviewItem = reviewByClaim.get(claim.claim_id);
    const grouped = buildGroupedClaim(
      claim.claim_id,
      claim.text,
      claim.claim_type,
      claim.severity,
      mapStatus ?? status,
      claim.source_id,
      claim.chunk_id,
      reviewItem?.reason ?? null,
      evidenceByClaim.get(claim.claim_id) ?? 0,
    );

    if (status === "supported") {
      groups.supported.push(grouped);
    } else if (status === "conflicting") {
      groups.conflicting.push(grouped);
    } else if (reviewItem || status === "uncertain") {
      groups.needs_review.push(grouped);
    } else if (status === "unsupported" && !claim.source_id && !claim.chunk_id) {
      groups.uncited.push(grouped);
    } else if (status === "unsupported") {
      groups.unsupported.push(grouped);
    } else {
      groups.needs_review.push(grouped);
    }
  }

  return groups;
}

export function groupClaimsByValidationStatus(input: ResearchValidationInput): ClaimValidationGroups {
  if (input.verification?.claims?.length) {
    return groupFromVerification(input.verification, input.humanReviewQueue);
  }
  if (input.atomicClaims.length) {
    return groupFromArtifacts(
      input.atomicClaims,
      input.claimMap,
      input.evidence,
      input.humanReviewQueue,
    );
  }
  return {
    supported: [],
    needs_review: [],
    unsupported: [],
    conflicting: [],
    uncited: [],
  };
}

export function computeLessonQualityLabel(
  lessonPackage: GeneratedLessonPackage | null,
  learning: LearningReportResponse | null,
): LessonQualityLabel {
  if (!lessonPackage) {
    return "insufficient";
  }
  const scenario = lessonPackage.scenario;
  const lesson = lessonPackage.lesson;
  const hasScenario = Boolean(scenario?.title && scenario?.context);
  const hasObjectives = Boolean(lesson?.learning_objectives?.length);
  const hasInstructions = Boolean(lesson?.task_instructions);
  const hasRubric = lessonPackage.rubric != null;
  const hasAnswerKey = lessonPackage.answer_key != null;
  const learningScore = learning?.report_json?.overall_score;

  if (!hasScenario || !hasObjectives) {
    return "thin_scenario";
  }
  if (!hasRubric) {
    return "missing_rubric";
  }
  if (!hasAnswerKey) {
    return "missing_answer_key";
  }
  if (!hasInstructions) {
    return "draft";
  }
  if (learningScore != null && learningScore < 0.5) {
    return "draft";
  }
  return "complete";
}

export function lessonQualityLabelText(label: LessonQualityLabel): string {
  switch (label) {
    case "complete":
      return "Complete";
    case "draft":
      return "Draft";
    case "missing_rubric":
      return "Missing rubric";
    case "missing_answer_key":
      return "Missing answer key";
    case "thin_scenario":
      return "Thin scenario";
    case "insufficient":
      return "Insufficient";
    default: {
      const neverLabel: never = label;
      return neverLabel;
    }
  }
}

export function lessonQualityLabelTone(label: LessonQualityLabel): PillTone {
  switch (label) {
    case "complete":
      return "pass";
    case "draft":
    case "missing_rubric":
    case "missing_answer_key":
      return "review";
    case "thin_scenario":
    case "insufficient":
      return "blocked";
    default: {
      const neverLabel: never = label;
      return neverLabel;
    }
  }
}

export function computeResearchVerdict(input: ResearchValidationInput): ResearchVerdict {
  const stats = claimStats(input);
  const sourceLabels = computeSourceCoverageLabels(input);
  const lessonLabel = computeLessonQualityLabel(input.lessonPackage, input.learning);
  const hasEvidence = input.chunks.length > 0 || stats.total > 0;

  if (!hasEvidence || (stats.total > 0 && (stats.supportRate ?? 0) < 0.4)) {
    return "insufficient_evidence";
  }
  if (
    stats.conflicting > 0 ||
    stats.needsReview > 0 ||
    (input.verification?.summary.high_risk_unsupported ?? 0) > 0 ||
    (input.citation?.unsupported_high_risk ?? 0) > 0 ||
    (stats.total > 0 && stats.unsupported / stats.total > 0.35)
  ) {
    return "needs_claim_review";
  }
  if (
    sourceLabels.some((label) =>
      ["thin", "single_source", "low_trust", "no_diversity"].includes(label.key),
    ) ||
    computeSourceCoverageDetails(input).unusedSourceIds.length > 0
  ) {
    return "needs_source_review";
  }
  if (lessonLabel === "insufficient" || lessonLabel === "thin_scenario") {
    return "insufficient_evidence";
  }
  if ((stats.supportRate ?? 0) >= 0.7 && (stats.citationRate ?? 0) >= 0.65) {
    return "ready_to_study";
  }
  return "needs_source_review";
}

export function researchVerdictText(verdict: ResearchVerdict): string {
  switch (verdict) {
    case "ready_to_study":
      return "Ready to study";
    case "needs_source_review":
      return "Needs source review";
    case "needs_claim_review":
      return "Needs claim review";
    case "insufficient_evidence":
      return "Insufficient evidence";
    default: {
      const neverVerdict: never = verdict;
      return neverVerdict;
    }
  }
}

export function researchVerdictTone(verdict: ResearchVerdict): PillTone {
  switch (verdict) {
    case "ready_to_study":
      return "pass";
    case "needs_source_review":
      return "review";
    case "needs_claim_review":
      return "blocked";
    case "insufficient_evidence":
      return "blocked";
    default: {
      const neverVerdict: never = verdict;
      return neverVerdict;
    }
  }
}

export function buildResearchOverviewMetrics(input: ResearchValidationInput): ResearchOverviewMetrics {
  const stats = claimStats(input);
  const sourceDetails = computeSourceCoverageDetails(input);
  return {
    supportRate: stats.supportRate,
    citationResolutionRate: stats.citationRate,
    sourceCount: sourceDetails.usedSourceIds.length,
    chunkCount: sourceDetails.chunkCount,
    totalClaims: stats.total,
    supportedClaims: stats.supported,
    needsReviewCount: stats.needsReview,
    unsupportedClaims: stats.unsupported,
    conflictingClaims: stats.conflicting,
    lessonQualityLabel: computeLessonQualityLabel(input.lessonPackage, input.learning),
    sourceLabels: computeSourceCoverageLabels(input),
  };
}

function topicToken(topic: string): string {
  return topic.trim() || "topic";
}

export function generateResearchGaps(input: ResearchValidationInput): ResearchGap[] {
  const gaps: ResearchGap[] = [];
  const stats = claimStats(input);
  const groups = groupClaimsByValidationStatus(input);
  const coverage = computeSourceCoverageDetails(input);
  const topic = topicToken(input.run.topic ?? input.verification?.topic ?? "");
  const diagnostics = input.diagnostics;

  if (coverage.unusedSourceIds.length) {
    gaps.push({
      id: "unused-pack-sources",
      category: "source",
      title: "Pack sources not retrieved",
      detail: `${coverage.unusedSourceIds.length} source(s) referenced in the lesson package were not retrieved.`,
      suggestedQueries: coverage.unusedSourceIds.map((id) => `${topic} ${id.replace(/_/g, " ")}`),
    });
  }
  if (input.chunks.length <= 2) {
    gaps.push({
      id: "thin-retrieval",
      category: "source",
      title: "Thin retrieval field",
      detail: `Only ${input.chunks.length} chunk(s) retrieved${diagnostics?.mode ? ` via ${diagnostics.mode}` : ""}.`,
      suggestedQueries: [
        `${topic} primary sources`,
        `${topic} authoritative references`,
        `${topic} evidence-backed overview`,
      ],
    });
  }
  if (groups.unsupported.length) {
    gaps.push({
      id: "unsupported-claims",
      category: "claim",
      title: "Unsupported lesson claims",
      detail: `${groups.unsupported.length} claim(s) lack approved source evidence.`,
      suggestedQueries: groups.unsupported.slice(0, 3).map((claim) => `${topic} ${claim.text.slice(0, 80)}`),
    });
  }
  if (groups.uncited.length) {
    gaps.push({
      id: "uncited-claims",
      category: "citation",
      title: "Uncited assertions",
      detail: `${groups.uncited.length} claim(s) have no source citation anchor.`,
      suggestedQueries: [
        `${topic} cited definitions`,
        `${topic} source-backed facts`,
      ],
    });
  }
  if (groups.conflicting.length) {
    gaps.push({
      id: "conflicting-claims",
      category: "claim",
      title: "Conflicting claims detected",
      detail: `${groups.conflicting.length} claim(s) conflict with approved sources.`,
      suggestedQueries: [`${topic} contradictions resolution`, `${topic} verified consensus`],
    });
  }
  if ((stats.citationRate ?? 1) < 0.7 && stats.total > 0) {
    gaps.push({
      id: "low-citation-rate",
      category: "citation",
      title: "Low citation resolution",
      detail: `Citation resolution is ${Math.round((stats.citationRate ?? 0) * 100)}% — below study-ready threshold.`,
      suggestedQueries: [`${topic} citation mapping`, `${topic} claim to source alignment`],
    });
  }
  const lessonLabel = computeLessonQualityLabel(input.lessonPackage, input.learning);
  if (lessonLabel === "missing_rubric" || lessonLabel === "missing_answer_key") {
    gaps.push({
      id: "lesson-artifacts",
      category: "lesson",
      title: "Incomplete lesson package",
      detail:
        lessonLabel === "missing_rubric"
          ? "Lesson package is missing a rubric for self-assessment."
          : "Lesson package is missing an answer key for calibration.",
      suggestedQueries: [`${topic} rubric criteria`, `${topic} exemplar answer`],
    });
  }

  return gaps;
}

export function orderResearchActions(
  input: ResearchValidationInput,
  verdict: ResearchVerdict,
): ResearchAction[] {
  const actions: ResearchAction[] = [];
  const groups = groupClaimsByValidationStatus(input);
  const coverage = computeSourceCoverageDetails(input);
  const stats = claimStats(input);

  if (groups.conflicting.length || groups.needs_review.length) {
    actions.push({
      id: "review-claims",
      priority: 1,
      title: "Review flagged claims",
      detail: `${groups.needs_review.length + groups.conflicting.length} claim(s) need human review before study.`,
      anchor: "#research-claim-validation",
    });
  }
  if (groups.unsupported.length || groups.uncited.length) {
    actions.push({
      id: "trace-evidence",
      priority: 2,
      title: "Trace unsupported claims to sources",
      detail: "Cross-check claim denoising and evidence matches for gaps.",
      anchor: "#research-claim-validation",
    });
  }
  if (coverage.unusedSourceIds.length || input.chunks.length <= 2) {
    actions.push({
      id: "expand-sources",
      priority: 3,
      title: "Review source coverage",
      detail: "Compare retrieved chunks against lesson source IDs.",
      anchor: "#research-source-coverage",
    });
  }
  if ((stats.citationRate ?? 1) < 0.75) {
    actions.push({
      id: "citation-lock",
      priority: 4,
      title: "Inspect citation resolution",
      detail: "Open operations view citation locking for resolution breakdown.",
      anchor: "#citation-locking",
    });
  }
  const lessonLabel = computeLessonQualityLabel(input.lessonPackage, input.learning);
  if (lessonLabel !== "complete") {
    actions.push({
      id: "lesson-quality",
      priority: 5,
      title: "Validate lesson plan completeness",
      detail: `Lesson quality: ${lessonQualityLabelText(lessonLabel)}.`,
      anchor: "#research-lesson-quality",
    });
  }
  if (verdict === "ready_to_study") {
    actions.push({
      id: "submit-answer",
      priority: 6,
      title: "Submit a practice answer",
      detail: "Ground your understanding with a scored attempt.",
      anchor: "#attempts-workspace",
      tab: "submit",
    });
  } else {
    actions.push({
      id: "review-gaps",
      priority: 7,
      title: "Work through research gaps",
      detail: "Use suggested queries to plan your next retrieval pass.",
      anchor: "#research-gaps",
    });
  }

  return actions.sort((a, b) => a.priority - b.priority);
}

// ---------------------------------------------------------------------------
// Batch research matrix
// ---------------------------------------------------------------------------

function lessonLabelFromComparison(row: LessonComparisonPerRun): LessonQualityLabel {
  if (row.section_count <= 0 && row.lesson_length_chars <= 0) {
    return "insufficient";
  }
  if (row.section_count < 2) {
    return "thin_scenario";
  }
  if (row.lesson_length_chars < 400) {
    return "draft";
  }
  return "complete";
}

function sourceLabelsFromCounts(sourceCount: number, chunkCount: number): SourceCoverageLabel[] {
  const labels: SourceCoverageLabel[] = [];
  if (sourceCount <= 1) {
    labels.push({ key: "single_source", text: "Single-source", tone: "review" });
  }
  if (chunkCount <= 2) {
    labels.push({ key: "thin", text: "Thin", tone: "review" });
  }
  if (sourceCount >= 3 && chunkCount >= 3) {
    labels.push({ key: "strong", text: "Strong", tone: "pass" });
  }
  return labels.length ? labels : [{ key: "thin", text: "Thin", tone: "review" }];
}

export function buildBatchResearchMatrixRows(
  comparison: RunComparisonResponse,
): BatchResearchMatrixRow[] {
  const overlapByRun = new Map(
    comparison.retrieval_overlap.per_run.map((row) => [row.run_id, row]),
  );
  const claimsByRun = new Map(
    comparison.claim_deltas.per_run.map((row) => [row.run_id, row]),
  );
  const lessonByRun = new Map(
    comparison.lesson_comparison.per_run.map((row) => [row.run_id, row]),
  );

  return comparison.run_ids.map((runId) => {
    const overlap = overlapByRun.get(runId);
    const claims = claimsByRun.get(runId);
    const lesson = lessonByRun.get(runId);
    const sourceCount = overlap?.source_count ?? overlap?.source_ids.length ?? 0;
    const chunkCount = overlap?.chunk_count ?? overlap?.chunk_ids.length ?? 0;
    const supportRate =
      claims && claims.total_claims > 0
        ? claims.supported_claims / claims.total_claims
        : null;
    return {
      runId,
      topic: lesson?.topic ?? runId,
      sourceCount,
      chunkCount,
      supportRate,
      citationRate: claims?.citation_resolution_rate ?? null,
      unsupportedClaims: claims?.unsupported_claims ?? 0,
      needsReviewClaims: claims?.needs_review ?? 0,
      lessonQualityLabel: lesson ? lessonLabelFromComparison(lesson) : "insufficient",
      sourceLabels: sourceLabelsFromCounts(sourceCount, chunkCount),
    };
  });
}

export function getResearchMatrixRowLabels(row: BatchResearchMatrixRow): BatchResearchMatrixRowLabel[] {
  const labels: BatchResearchMatrixRowLabel[] = [];
  if (row.supportRate != null && row.supportRate >= 0.75) {
    labels.push({ key: "strong-support", text: "Strong support", tone: "pass" });
  } else if (row.unsupportedClaims > 0) {
    labels.push({ key: "unsupported", text: "Unsupported claims", tone: "review" });
  }
  if (row.needsReviewClaims > 0) {
    labels.push({ key: "needs-review", text: "Needs review", tone: "blocked" });
  }
  if (row.citationRate != null && row.citationRate < 0.7) {
    labels.push({ key: "low-citation", text: "Low citation", tone: "review" });
  }
  labels.push({
    key: `lesson-${row.lessonQualityLabel}`,
    text: lessonQualityLabelText(row.lessonQualityLabel),
    tone: lessonQualityLabelTone(row.lessonQualityLabel),
  });
  for (const sourceLabel of row.sourceLabels.slice(0, 2)) {
    labels.push({
      key: `source-${sourceLabel.key}`,
      text: sourceLabel.text,
      tone: sourceLabel.tone,
    });
  }
  return labels;
}

export function buildResearchMatrixExportMarkdown(
  comparison: RunComparisonResponse,
  batchId?: string,
): string {
  const rows = buildBatchResearchMatrixRows(comparison);
  const header = batchId ? `# Batch research matrix — ${batchId}\n\n` : "# Batch research matrix\n\n";
  const lines = rows.map((row) => {
    const support = row.supportRate != null ? `${Math.round(row.supportRate * 100)}%` : "—";
    const citation = row.citationRate != null ? `${Math.round(row.citationRate * 100)}%` : "—";
    return `- **${row.runId}** (${row.topic}): sources ${row.sourceCount}, chunks ${row.chunkCount}, support ${support}, citation ${citation}, unsupported ${row.unsupportedClaims}, review ${row.needsReviewClaims}, lesson ${lessonQualityLabelText(row.lessonQualityLabel)}`;
  });
  return `${header}${lines.join("\n")}\n`;
}

export function researchMatrixExportFilename(batchId: string | undefined, ext: "json" | "md"): string {
  const stamp = batchId ?? "comparison";
  return `batch_research_matrix_${stamp}.${ext}`;
}
