/** Pure helpers for guided gap-closure CLI workflow commands. */

export interface GapClosureWorkflowInput {
  runId: string;
  topic: string;
  sourcePack: string;
  difficulty?: number;
  execute?: boolean;
  promoteForce?: boolean;
  repairManifests?: boolean;
  createFollowup?: boolean;
  answerText?: string;
  answerFile?: string;
  skipAnswerSubmit?: boolean;
}

export interface GapClosureOrchestrationCommandInput {
  runId: string;
  execute?: boolean;
  answerText?: string;
  answerFile?: string;
  skipAnswerSubmit?: boolean;
}

export function buildFollowupLessonCommand(
  topic: string,
  sourcePack: string,
  difficulty = 2,
): string {
  return `sourcelab lesson create --topic "${topic}" --source-pack ${sourcePack} --difficulty ${difficulty}`;
}

export function buildExpansionRunCommand(runId: string, execute = false): string {
  return `sourcelab research expansion run --run ${runId} --${execute ? "execute" : "dry-run"}`;
}

export function buildExpansionPromoteCommand(runId: string, promoteForce = false): string {
  return `sourcelab research expansion promote --run ${runId} --${promoteForce ? "force" : "dry-run"}`;
}

export function buildGapClosureOrchestrationCommand(
  runId: string,
  execute = false,
  options: Omit<GapClosureOrchestrationCommandInput, "runId" | "execute"> = {},
): string {
  const { answerText, answerFile, skipAnswerSubmit } = options;
  let command = `sourcelab research gap-closure run --run ${runId} --${execute ? "execute" : "dry-run"}`;
  if (skipAnswerSubmit && (answerText || answerFile)) {
    command += " --skip-answer-submit";
  } else if (answerFile) {
    command += ` --answer-file ${answerFile}`;
  } else if (answerText) {
    command += ` --answer-text "${answerText.replace(/"/g, '\\"')}"`;
  }
  return command;
}

export function buildAnswerBridgeCommand(input: GapClosureOrchestrationCommandInput): string {
  return buildGapClosureOrchestrationCommand(input.runId, input.execute ?? false, input);
}

export function buildGapClosureCompareCommand(runId: string): string {
  return `sourcelab research gap-closure --run ${runId}`;
}

export function buildGapClosureReplayCommand(runId: string, continueRun = false): string {
  const base = `sourcelab research gap-closure replay --run ${runId}`;
  return continueRun ? `${base} --continue` : base;
}

export function buildManifestRepairCommand(): string {
  return "python scripts/bootstrap_sourcelab_source_packs.py --repair-manifests";
}

export function suggestNextSafeCommandFromOrchestration(input: {
  runId: string;
  answerSubmitStatus?: string;
  answerSource?: string | null;
  followupRunId?: string | null;
  steps?: Array<{ step_id: string; status: string }>;
}): string {
  const steps = input.steps ?? [];
  const byId = Object.fromEntries(steps.map((step) => [step.step_id, step]));

  const answerStep = byId.answer_submit;
  if (answerStep && ["planned", "skipped"].includes(answerStep.status) && input.answerSource) {
    const flag = input.answerSource === "file" ? "--answer-file" : "--answer-text";
    const sample = input.answerSource === "file" ? "path/to/answer.md" : '"<answer text>"';
    return `sourcelab research gap-closure run --run ${input.runId} --execute ${flag} ${sample}`;
  }

  const expansionStep = byId.expansion_execution;
  if (expansionStep && ["planned", "skipped"].includes(expansionStep.status)) {
    return buildExpansionRunCommand(input.runId, false);
  }

  const promotionStep = byId.promotion;
  if (promotionStep && ["planned", "skipped"].includes(promotionStep.status)) {
    return buildExpansionPromoteCommand(input.runId, false);
  }

  const compareStep = byId.gap_closure_compare;
  if (compareStep && ["planned", "skipped"].includes(compareStep.status)) {
    return buildGapClosureCompareCommand(input.followupRunId ?? "latest");
  }

  return buildGapClosureReplayCommand(input.runId);
}

/** Build the full guided workflow command list for copy-to-clipboard. */
export function buildGapClosureWorkflowCommands(input: GapClosureWorkflowInput): string[] {
  const {
    runId,
    topic,
    sourcePack,
    difficulty = 2,
    execute = false,
    promoteForce = false,
    repairManifests = false,
    createFollowup = false,
    answerText,
    answerFile,
    skipAnswerSubmit,
  } = input;

  const commands = [
    buildGapClosureOrchestrationCommand(runId, execute, {
      answerText,
      answerFile,
      skipAnswerSubmit,
    }),
    buildExpansionRunCommand(runId, execute),
    buildExpansionPromoteCommand(runId, promoteForce),
  ];

  if (repairManifests && promoteForce) {
    commands.push(buildManifestRepairCommand());
  }

  const followup = buildFollowupLessonCommand(topic, sourcePack, difficulty);
  if (createFollowup) {
    commands.push(followup);
    commands.push(buildGapClosureCompareCommand("latest"));
  } else {
    commands.push(`# After follow-up lesson:\n${followup}`);
    commands.push("# Then compare:\nsourcelab research gap-closure --run latest");
  }

  commands.push(buildGapClosureReplayCommand(runId));
  return commands;
}

export function formatWorkflowBlock(commands: string[]): string {
  return commands.join("\n");
}

/** Primary command for a single panel based on artifact context. */
export function buildPanelPrimaryCommand(
  panel: "expansion" | "improvement" | "promotion" | "gap-closure" | "orchestration",
  input: GapClosureWorkflowInput,
): string {
  switch (panel) {
    case "expansion":
    case "improvement":
      return buildExpansionRunCommand(input.runId, input.execute ?? false);
    case "promotion":
      return buildExpansionPromoteCommand(input.runId, input.promoteForce ?? false);
    case "gap-closure":
      return buildGapClosureCompareCommand(input.runId);
    case "orchestration":
    default:
      return buildGapClosureOrchestrationCommand(input.runId, input.execute ?? false, {
        answerText: input.answerText,
        answerFile: input.answerFile,
        skipAnswerSubmit: input.skipAnswerSubmit,
      });
  }
}
