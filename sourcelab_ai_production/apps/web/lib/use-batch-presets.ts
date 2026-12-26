"use client";

import { useCallback, useEffect, useState } from "react";

import {
  BATCH_TEMPLATES,
  newBatchRow,
  normalizeBatchRequest,
  type BatchRowState,
} from "@/lib/batch-run";

const STORAGE_KEY = "sourcelab_batch_presets_v1";

export interface BatchPreset {
  id: string;
  label: string;
  batchName: string;
  rows: Omit<BatchRowState, "id">[];
  builtIn?: boolean;
  savedAt?: string;
}

export const BUILTIN_BATCH_PRESETS: BatchPreset[] = [
  {
    id: "builtin-pqc",
    label: "PQC migration comparison",
    batchName: BATCH_TEMPLATES.pqc_migration.label,
    rows: BATCH_TEMPLATES.pqc_migration.rows,
    builtIn: true,
  },
  {
    id: "builtin-ai-safety",
    label: "AI safety policy comparison",
    batchName: "AI safety policy comparison",
    rows: BATCH_TEMPLATES.ai_safety_eval.rows,
    builtIn: true,
  },
  {
    id: "builtin-crypto-inventory",
    label: "Crypto inventory readiness",
    batchName: BATCH_TEMPLATES.crypto_inventory.label,
    rows: BATCH_TEMPLATES.crypto_inventory.rows,
    builtIn: true,
  },
];

function readStoredPresets(): BatchPreset[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as BatchPreset[];
    return Array.isArray(parsed) ? parsed.filter((item) => !item.builtIn) : [];
  } catch {
    return [];
  }
}

function writeStoredPresets(presets: BatchPreset[]): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

export function useBatchPresets() {
  const [userPresets, setUserPresets] = useState<BatchPreset[]>([]);

  useEffect(() => {
    setUserPresets(readStoredPresets());
  }, []);

  const allPresets = [...BUILTIN_BATCH_PRESETS, ...userPresets];

  const savePreset = useCallback(
    (label: string, batchName: string, rows: BatchRowState[]) => {
      const trimmed = label.trim();
      if (!trimmed) {
        return null;
      }
      const preset: BatchPreset = {
        id: `user-${Date.now()}`,
        label: trimmed,
        batchName: batchName.trim(),
        rows: rows.map(({ id: _id, ...rest }) => rest),
        savedAt: new Date().toISOString(),
      };
      const next = [...readStoredPresets(), preset];
      writeStoredPresets(next);
      setUserPresets(next);
      return preset;
    },
    [],
  );

  const deletePreset = useCallback((presetId: string) => {
    const next = readStoredPresets().filter((item) => item.id !== presetId);
    writeStoredPresets(next);
    setUserPresets(next);
  }, []);

  const applyPreset = useCallback((preset: BatchPreset) => {
    return {
      batchName: preset.batchName,
      rows: preset.rows.map((row) => newBatchRow(row)),
      request: normalizeBatchRequest(
        preset.batchName,
        preset.rows.map((row) => newBatchRow(row)),
      ),
    };
  }, []);

  return {
    allPresets,
    userPresets,
    savePreset,
    deletePreset,
    applyPreset,
    storageKey: STORAGE_KEY,
  };
}
