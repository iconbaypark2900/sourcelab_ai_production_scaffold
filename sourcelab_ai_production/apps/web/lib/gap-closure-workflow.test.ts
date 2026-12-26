import { describe, expect, it } from "vitest";

import {
  buildAnswerBridgeCommand,
  buildExpansionPromoteCommand,
  buildExpansionRunCommand,
  buildFollowupLessonCommand,
  buildGapClosureOrchestrationCommand,
  buildGapClosureReplayCommand,
  buildGapClosureWorkflowCommands,
  buildManifestRepairCommand,
  buildPanelPrimaryCommand,
  formatWorkflowBlock,
  suggestNextSafeCommandFromOrchestration,
} from "@/lib/gap-closure-workflow";

describe("gap-closure-workflow", () => {
  const base = {
    runId: "run1",
    topic: "quantum hybrid portfolio optimizer",
    sourcePack: "quantum_finance_v1",
    difficulty: 2,
  };

  it("builds follow-up lesson command", () => {
    expect(buildFollowupLessonCommand(base.topic, base.sourcePack, 2)).toBe(
      'sourcelab lesson create --topic "quantum hybrid portfolio optimizer" --source-pack quantum_finance_v1 --difficulty 2',
    );
  });

  it("builds dry-run workflow commands by default", () => {
    const commands = buildGapClosureWorkflowCommands(base);
    expect(commands[0]).toBe("sourcelab research gap-closure run --run run1 --dry-run");
    expect(commands[1]).toBe("sourcelab research expansion run --run run1 --dry-run");
    expect(commands[2]).toBe("sourcelab research expansion promote --run run1 --dry-run");
    expect(commands.some((c) => c.includes("lesson create"))).toBe(true);
  });

  it("includes manifest repair only with promote force", () => {
    const without = buildGapClosureWorkflowCommands({ ...base, repairManifests: true });
    expect(without.some((c) => c.includes("repair-manifests"))).toBe(false);

    const withForce = buildGapClosureWorkflowCommands({
      ...base,
      repairManifests: true,
      promoteForce: true,
    });
    expect(withForce).toContain(buildManifestRepairCommand());
  });

  it("builds execute workflow with follow-up", () => {
    const commands = buildGapClosureWorkflowCommands({
      ...base,
      execute: true,
      createFollowup: true,
    });
    expect(commands[0]).toContain("--execute");
    expect(commands).toContain(buildFollowupLessonCommand(base.topic, base.sourcePack, 2));
    expect(commands).toContain("sourcelab research gap-closure --run latest");
  });

  it("formats workflow block and panel commands", () => {
    const commands = buildGapClosureWorkflowCommands(base);
    expect(formatWorkflowBlock(commands).split("\n").length).toBeGreaterThan(2);
    expect(buildPanelPrimaryCommand("expansion", base)).toBe(buildExpansionRunCommand("run1", false));
    expect(buildPanelPrimaryCommand("promotion", { ...base, promoteForce: true })).toBe(
      buildExpansionPromoteCommand("run1", true),
    );
    expect(buildPanelPrimaryCommand("orchestration", base)).toBe(
      buildGapClosureOrchestrationCommand("run1", false),
    );
  });

  it("builds answer-bridge and replay commands", () => {
    const answerText = "A strong answer defines objective, evidence, risks, and validation.";
    expect(buildAnswerBridgeCommand({ runId: "run1", execute: false, answerText })).toContain(
      "--answer-text",
    );
    expect(buildGapClosureReplayCommand("run1")).toBe(
      "sourcelab research gap-closure replay --run run1",
    );
    expect(buildGapClosureWorkflowCommands({ ...base, answerText }).at(-1)).toBe(
      buildGapClosureReplayCommand("run1"),
    );
  });

  it("suggests next safe command from orchestration artifact", () => {
    const next = suggestNextSafeCommandFromOrchestration({
      runId: "run1",
      answerSource: "text",
      steps: [{ step_id: "answer_submit", status: "planned" }],
    });
    expect(next).toContain("--execute");
    expect(next).toContain("--answer-text");
  });
});
