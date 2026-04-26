import * as vscode from "vscode";
import {
  readEnumValue,
  readMinimumNumberValue,
  readNonNegativeNumberValue
} from "./configValidation";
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
    countingMode: readEnumValue(
      config.get<string>("countingMode"),
      ["encoding", "model"],
      DEFAULT_COUNTER_CONFIG.countingMode
    ),
    encoding: readEnumValue(config.get<string>("encoding"), SUPPORTED_ENCODINGS, DEFAULT_COUNTER_CONFIG.encoding),
    model: readEnumValue(config.get<string>("model"), SUPPORTED_MODELS, DEFAULT_COUNTER_CONFIG.model),
    countSelections: config.get("countSelections", DEFAULT_COUNTER_CONFIG.countSelections),
    countUntitled: config.get("countUntitled", DEFAULT_COUNTER_CONFIG.countUntitled),
    countNonFileSchemes: config.get("countNonFileSchemes", DEFAULT_COUNTER_CONFIG.countNonFileSchemes),
    displayOnRightSide: config.get("displayOnRightSide", DEFAULT_COUNTER_CONFIG.displayOnRightSide),
    debounceMs: readNonNegativeNumberValue(config.get<number>("debounceMs"), DEFAULT_COUNTER_CONFIG.debounceMs),
    largeFileDebounceMs: readNonNegativeNumberValue(
      config.get<number>("largeFileDebounceMs"),
      DEFAULT_COUNTER_CONFIG.largeFileDebounceMs
    ),
    largeFileCharThreshold: readMinimumNumberValue(
      config.get<number>("largeFileCharThreshold"),
      DEFAULT_COUNTER_CONFIG.largeFileCharThreshold,
      1000
    ),
    maxFileCharCount: readMinimumNumberValue(
      config.get<number>("maxFileCharCount"),
      DEFAULT_COUNTER_CONFIG.maxFileCharCount,
      1000
    )
  };
}
