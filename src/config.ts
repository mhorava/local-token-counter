import * as vscode from "vscode";
import {
  DEFAULT_COUNTER_CONFIG,
  SUPPORTED_ENCODINGS,
  SUPPORTED_MODELS
} from "./configValues";
import type { CounterConfig } from "./configValues";

export {
  DEFAULT_COUNTER_CONFIG,
  getActiveEncoding,
  getEncodingForModel,
  SUPPORTED_ENCODINGS,
  SUPPORTED_MODELS
} from "./configValues";
export type { CounterConfig, CountingMode, SupportedEncoding, SupportedModel } from "./configValues";

export function readCounterConfig(): CounterConfig {
  const config = vscode.workspace.getConfiguration("localTokenCounter");

  return {
    countingMode: readEnum(config, "countingMode", ["encoding", "model"], DEFAULT_COUNTER_CONFIG.countingMode),
    encoding: readEnum(config, "encoding", SUPPORTED_ENCODINGS, DEFAULT_COUNTER_CONFIG.encoding),
    model: readEnum(config, "model", SUPPORTED_MODELS, DEFAULT_COUNTER_CONFIG.model),
    countSelections: config.get("countSelections", DEFAULT_COUNTER_CONFIG.countSelections),
    countUntitled: config.get("countUntitled", DEFAULT_COUNTER_CONFIG.countUntitled),
    countNonFileSchemes: config.get("countNonFileSchemes", DEFAULT_COUNTER_CONFIG.countNonFileSchemes),
    displayOnRightSide: config.get("displayOnRightSide", DEFAULT_COUNTER_CONFIG.displayOnRightSide),
    debounceMs: readNonNegativeNumber(config, "debounceMs", DEFAULT_COUNTER_CONFIG.debounceMs),
    largeFileDebounceMs: readNonNegativeNumber(
      config,
      "largeFileDebounceMs",
      DEFAULT_COUNTER_CONFIG.largeFileDebounceMs
    ),
    largeFileCharThreshold: readMinimumNumber(
      config,
      "largeFileCharThreshold",
      DEFAULT_COUNTER_CONFIG.largeFileCharThreshold,
      1000
    ),
    maxFileCharCount: readMinimumNumber(
      config,
      "maxFileCharCount",
      DEFAULT_COUNTER_CONFIG.maxFileCharCount,
      1000
    )
  };
}

function readEnum<const T extends readonly string[]>(
  config: vscode.WorkspaceConfiguration,
  key: string,
  allowedValues: T,
  fallback: T[number]
): T[number] {
  const value = config.get<string>(key);
  return allowedValues.includes(value ?? "") ? (value as T[number]) : fallback;
}

function readNonNegativeNumber(config: vscode.WorkspaceConfiguration, key: string, fallback: number): number {
  const value = config.get<number>(key, fallback);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function readMinimumNumber(
  config: vscode.WorkspaceConfiguration,
  key: string,
  fallback: number,
  minimum: number
): number {
  const value = config.get<number>(key, fallback);
  return Number.isFinite(value) && value >= minimum ? value : fallback;
}

