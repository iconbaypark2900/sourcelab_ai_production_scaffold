import type { PillTone } from "@/components/StatusPill";
import { STRICT_RELEASE_PACK } from "@/lib/sourcelab-api";
import {
  groupClaimsByValidationStatus,
  type ResearchValidationInput,
} from "@/lib/research-validation";
import type {
  AnswerAttemptSummary,
  RetrievedChunk,
  SourcePackInfo,
  SourcePackStatusResponse,
  SourcePackValidationResponse,
} from "@/lib/types";

// ---------------------------------------------------------------------------
// Vocabulary — UI-only; CLI/API names unchanged
// ---------------------------------------------------------------------------

export const STUDY_SET_TERMS = {
  batch: "Study Set",
  batches: "Study Sets",
  newBatch: "Create Study Set",
  batchDetail: "Study Set",
  batchProgress: "Study Progress Matrix",
  exportBundle: "Library Export Bundle",
  batchName: "Study set name",
  startBatch: "Start study set",
} as const;

export const LIBRARY_TERMS = {
  home: "SourceLab Research Library",
  collections: "Collections",
  collection: "Collection",
  shelf: "Shelf",
  shelves: "Shelves",
  readingRoom: "Reading Room",
  sourceDesk: "Source Desk",
  evidenceDrawer: "Evidence Drawer",
  claimReviewDesk: "Claim Review Desk",
  studyJournal: "Study Journal",
  studyPath: "Study Path",
  startSession: "Start Study Session",
  studyDepth: "Study depth",
  lessonStyle: "Lesson style",
} as const;

export const LIBRARY_CREATION_STAGES = [
  "Opening collection…",
  "Searching shelves…",
  "Drafting lesson…",
  "Verifying claims…",
  "Sealing proof bundle…",
  "Ready for study",
] as const;

export type LibraryCreationStage = (typeof LIBRARY_CREATION_STAGES)[number];

export type CollectionBadge =
  | "strict"
  | "validated"
  | "starter"
  | "needs_sources"
  | "template";

export type CollectionSection =
  | "validated"
  | "starter"
  | "strict_release"
  | "collection_health";

export type ReadingRoomTab =
  | "reading-room"
  | "sources"
  | "claims"
  | "proof"
  | "journal"
  | "artifacts";

export const READING_ROOM_TABS: Array<{ id: ReadingRoomTab; label: string }> = [
  { id: "reading-room", label: LIBRARY_TERMS.readingRoom },
  { id: "sources", label: "Sources" },
  { id: "claims", label: "Claims" },
  { id: "proof", label: "Proof" },
  { id: "journal", label: LIBRARY_TERMS.studyJournal },
  { id: "artifacts", label: "Artifacts" },
];

export interface LibraryShelfDefinition {
  id: string;
  label: string;
  description: string;
}

export const LIBRARY_SHELVES: LibraryShelfDefinition[] = [
  {
    id: "quantum_cyber",
    label: "Quantum & Cybersecurity",
    description: "Post-quantum migration, crypto agility, and emerging cyber threats.",
  },
  {
    id: "ai_safety",
    label: "AI Safety",
    description: "Alignment, evaluation, and safety-critical AI governance.",
  },
  {
    id: "agentic_engineering",
    label: "Agentic Engineering",
    description: "Multi-agent workflows, coding agents, and release validation.",
  },
  {
    id: "local_ai_infra",
    label: "Local AI Infrastructure",
    description: "Model routing, inference stacks, and local-first AI ops.",
  },
  {
    id: "domain_research",
    label: "Domain Research",
    description: "Biomedical, materials, finance, trading, and applied research packs.",
  },
  {
    id: "knowledge_ops",
    label: "Knowledge & Operations",
    description: "RAG, grants, logistics, blockchain provenance, and career learning.",
  },
];

/** Static pack → shelf mapping (manifest API does not expose domain). */
const PACK_SHELF_MAP: Record<string, string> = {
  pqc_v1: "quantum_cyber",
  emerging_tech_watchlist_v1: "quantum_cyber",
  ai_safety_v1: "ai_safety",
  agentic_engineering_v1: "agentic_engineering",
  local_ai_infra_v1: "local_ai_infra",
  rag_doc_intelligence_v1: "knowledge_ops",
  grantops_business_v1: "knowledge_ops",
  logistics_earth_v1: "knowledge_ops",
  blockchain_provenance_v1: "knowledge_ops",
  career_learning_v1: "knowledge_ops",
  biomedical_ai_v1: "domain_research",
  materials_ai_v1: "domain_research",
  quantum_finance_v1: "domain_research",
  trading_research_v1: "domain_research",
  TEMPLATE: "knowledge_ops",
};

/** Topics inferred from pack metadata for card display. */
const PACK_TOPICS: Record<string, string[]> = {
  pqc_v1: ["PQC migration", "NIST algorithms", "crypto inventory"],
  ai_safety_v1: ["alignment", "eval harness", "red teaming"],
  agentic_engineering_v1: ["coding agents", "QA gates", "orchestration"],
  local_ai_infra_v1: ["Ollama", "vLLM", "model routing"],
  emerging_tech_watchlist_v1: ["quantum", "fusion", "defense tech"],
};

export interface CollectionCardModel {
  pack: SourcePackInfo;
  status: SourcePackStatusResponse | null;
  validation: SourcePackValidationResponse | null;
  passRate: number | null;
  shelfId: string;
  domain: string;
  topics: string[];
  badge: CollectionBadge;
  badgeLabel: string;
  badgeTone: PillTone;
  section: CollectionSection;
  readyToStudy: boolean;
}

export function isTemplatePack(packName: string): boolean {
  return packName.toUpperCase() === "TEMPLATE";
}

export function shelfIdForPack(packName: string): string {
  return PACK_SHELF_MAP[packName] ?? "domain_research";
}

export function topicsForPack(packName: string, pack?: SourcePackInfo): string[] {
  if (PACK_TOPICS[packName]) {
    return PACK_TOPICS[packName];
  }
  if (pack?.description) {
    const words = pack.description.split(/\s+/).slice(0, 4);
    return words.length ? [words.join(" ").replace(/[.,]$/, "")] : [];
  }
  return [packName.replace(/_v\d+$/, "").replace(/_/g, " ")];
}

export function domainLabelForPack(packName: string): string {
  const shelf = LIBRARY_SHELVES.find((s) => s.id === shelfIdForPack(packName));
  return shelf?.label ?? "General Research";
}

export function computeCollectionBadge(
  packName: string,
  status: SourcePackStatusResponse | null,
  validation: SourcePackValidationResponse | null,
  passRate: number | null,
): { badge: CollectionBadge; label: string; tone: PillTone } {
  if (isTemplatePack(packName)) {
    return { badge: "template", label: "Template", tone: "neutral" };
  }
  if (packName === STRICT_RELEASE_PACK) {
    return { badge: "strict", label: "Strict Release", tone: "info" };
  }
  const installed = status?.installed ?? false;
  const sourcesReady =
    installed &&
    (status?.installed_count ?? 0) >= (status?.total_sources ?? 1) &&
    (status?.total_sources ?? 0) > 0;
  if (!installed || !sourcesReady) {
    return { badge: "needs_sources", label: "Needs sources", tone: "review" };
  }
  if (validation?.valid && passRate !== null && passRate >= 1) {
    return { badge: "validated", label: "Validated", tone: "pass" };
  }
  return { badge: "starter", label: "Starter", tone: "neutral" };
}

export function collectionSection(
  packName: string,
  badge: CollectionBadge,
  validation: SourcePackValidationResponse | null,
): CollectionSection {
  if (isTemplatePack(packName)) {
    return "collection_health";
  }
  if (packName === STRICT_RELEASE_PACK) {
    return "strict_release";
  }
  if (badge === "validated") {
    return "validated";
  }
  if (badge === "needs_sources" || (validation && !validation.valid)) {
    return "collection_health";
  }
  return "starter";
}

export function buildCollectionCardModel(
  pack: SourcePackInfo,
  status: SourcePackStatusResponse | null,
  validation: SourcePackValidationResponse | null,
  passRate: number | null,
): CollectionCardModel {
  const { badge, label, tone } = computeCollectionBadge(
    pack.pack_name,
    status,
    validation,
    passRate,
  );
  const section = collectionSection(pack.pack_name, badge, validation);
  return {
    pack,
    status,
    validation,
    passRate,
    shelfId: shelfIdForPack(pack.pack_name),
    domain: domainLabelForPack(pack.pack_name),
    topics: topicsForPack(pack.pack_name, pack),
    badge,
    badgeLabel: label,
    badgeTone: tone,
    section,
    readyToStudy: !isTemplatePack(pack.pack_name) && badge !== "needs_sources" && (validation?.valid ?? false),
  };
}

export interface ShelfGroup {
  shelf: LibraryShelfDefinition;
  collections: CollectionCardModel[];
}

export function groupCollectionsByShelf(
  collections: CollectionCardModel[],
  options?: { hideTemplate?: boolean },
): ShelfGroup[] {
  const hideTemplate = options?.hideTemplate ?? true;
  const filtered = hideTemplate
    ? collections.filter((c) => !isTemplatePack(c.pack.pack_name))
    : collections;
  return LIBRARY_SHELVES.map((shelf) => ({
    shelf,
    collections: filtered.filter((c) => c.shelfId === shelf.id),
  })).filter((group) => group.collections.length > 0);
}

export function groupCollectionsBySection(
  collections: CollectionCardModel[],
): Record<CollectionSection, CollectionCardModel[]> {
  const sections: Record<CollectionSection, CollectionCardModel[]> = {
    validated: [],
    starter: [],
    strict_release: [],
    collection_health: [],
  };
  for (const item of collections) {
    sections[item.section].push(item);
  }
  return sections;
}

export interface EvidenceDrawerItem {
  chunkId: string;
  sourceId: string;
  trustTier: string;
  score: number;
  preview: string;
  label: string;
}

export function mapEvidenceForDrawer(chunks: RetrievedChunk[]): EvidenceDrawerItem[] {
  return chunks.map((chunk, index) => ({
    chunkId: chunk.chunk_id,
    sourceId: chunk.source_id,
    trustTier: chunk.trust_tier,
    score: chunk.score,
    preview: chunk.text_preview ?? "",
    label: `Excerpt ${index + 1}`,
  }));
}

export interface StudyJournalSummary {
  totalAttempts: number;
  latestScore: number | null;
  bestScore: number | null;
  needsReviewCount: number;
  headline: string;
}

export function buildStudyJournalSummary(
  attempts: AnswerAttemptSummary[],
  timeline?: {
    totalAttempts: number;
    latestScore: number | null;
    bestScore: number | null;
    needsReviewCount: number;
  },
): StudyJournalSummary {
  const totalAttempts = timeline?.totalAttempts ?? attempts.length;
  const latestScore =
    timeline?.latestScore ??
    (attempts.length ? attempts[attempts.length - 1].overall_score : null);
  const bestScore =
    timeline?.bestScore ??
    (attempts.length
      ? Math.max(...attempts.map((a) => a.overall_score ?? 0))
      : null);
  const needsReviewCount =
    timeline?.needsReviewCount ??
    attempts.filter((a) => a.needs_review).length;
  let headline = "No journal entries yet — submit your first answer.";
  if (totalAttempts === 1) {
    headline = "One journal entry recorded.";
  } else if (totalAttempts > 1) {
    headline = `${totalAttempts} journal entries — compare progress in the Study Journal.`;
  }
  return { totalAttempts, latestScore, bestScore, needsReviewCount, headline };
}

export interface StudyPathStep {
  id: string;
  label: string;
  status: "complete" | "active" | "pending" | "blocked";
  hint?: string;
}

export function buildStudyPathSteps(input: {
  hasLesson: boolean;
  hasChunks: boolean;
  claimGroups?: ReturnType<typeof groupClaimsByValidationStatus>;
  proofPassed?: boolean;
  hasAttempts: boolean;
}): StudyPathStep[] {
  const supported = input.claimGroups?.supported.length ?? 0;
  const needsReview =
    (input.claimGroups?.needs_review.length ?? 0) +
    (input.claimGroups?.unsupported.length ?? 0);
  return [
    {
      id: "sources",
      label: "Source Desk",
      status: input.hasChunks ? "complete" : "pending",
      hint: input.hasChunks ? "Sources retrieved" : "Awaiting retrieval",
    },
    {
      id: "lesson",
      label: "Reading Room",
      status: input.hasLesson ? "complete" : input.hasChunks ? "active" : "pending",
    },
    {
      id: "claims",
      label: "Claim Review",
      status: supported > 0 ? "complete" : needsReview > 0 ? "active" : "pending",
      hint: needsReview > 0 ? `${needsReview} need review` : undefined,
    },
    {
      id: "proof",
      label: "Proof seal",
      status: input.proofPassed ? "complete" : input.hasLesson ? "active" : "pending",
    },
    {
      id: "journal",
      label: "Study Journal",
      status: input.hasAttempts ? "complete" : input.proofPassed ? "active" : "pending",
    },
  ];
}

export function buildStudyPathFromResearchInput(
  input: ResearchValidationInput,
  hasAttempts: boolean,
  hasLessonMarkdown = false,
  proofPassed = false,
): StudyPathStep[] {
  const claimGroups = groupClaimsByValidationStatus(input);
  return buildStudyPathSteps({
    hasLesson: hasLessonMarkdown || Boolean(input.lessonPackage?.lesson?.title),
    hasChunks: (input.chunks?.length ?? 0) > 0,
    claimGroups,
    proofPassed,
    hasAttempts,
  });
}

export const COLLECTION_SECTION_LABELS: Record<CollectionSection, string> = {
  validated: "Validated",
  starter: "Starter",
  strict_release: "Strict Release",
  collection_health: "Collection Health",
};

export const LIBRARY_EMPTY_STATES = {
  noCollections: {
    title: "The shelves are empty",
    message:
      "Bootstrap collections with scripts/bootstrap_sourcelab_source_packs.py, then install packs via sourcelab source-pack install.",
  },
  noRuns: {
    title: "No study sessions yet",
    message: "Start a study session or run sourcelab local-demo to populate the Reading Room.",
  },
  noLesson: {
    title: "Lesson not yet on the shelf",
    message: "The pipeline has not produced a readable lesson for this session.",
  },
  noEvidence: {
    title: "Evidence drawer is empty",
    message: "No source excerpts were retrieved. Check collection installation and topic fit.",
  },
  noClaims: {
    title: "No claims to review",
    message: "Claim extraction has not produced atomic claims for this session.",
  },
  noJournal: {
    title: "Study journal is blank",
    message: "Submit a source-grounded answer to begin your study journal.",
  },
} as const;
