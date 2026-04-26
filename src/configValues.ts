export const SUPPORTED_ENCODINGS = [
  "gpt2",
  "r50k_base",
  "p50k_base",
  "p50k_edit",
  "cl100k_base",
  "o200k_base"
] as const;

export const SUPPORTED_MODELS = [
  "gpt-4o-mini",
  "gpt-4o",
  "gpt-4.1-mini",
  "gpt-4.1",
  "gpt-5-mini",
  "gpt-5"
] as const;

export type CountingMode = "encoding" | "model";
export type SupportedEncoding = (typeof SUPPORTED_ENCODINGS)[number];
export type SupportedModel = (typeof SUPPORTED_MODELS)[number];

export interface CounterConfig {
  readonly countingMode: CountingMode;
  readonly encoding: SupportedEncoding;
  readonly model: SupportedModel;
  readonly countSelections: boolean;
  readonly countUntitled: boolean;
  readonly countNonFileSchemes: boolean;
  readonly displayOnRightSide: boolean;
  readonly debounceMs: number;
  readonly largeFileDebounceMs: number;
  readonly largeFileCharThreshold: number;
  readonly maxFileCharCount: number;
}

export const DEFAULT_COUNTER_CONFIG: CounterConfig = {
  countingMode: "encoding",
  encoding: "cl100k_base",
  model: "gpt-4o-mini",
  countSelections: true,
  countUntitled: true,
  countNonFileSchemes: false,
  displayOnRightSide: false,
  debounceMs: 120,
  largeFileDebounceMs: 450,
  largeFileCharThreshold: 60000,
  maxFileCharCount: 2000000
};

export function getActiveEncoding(config: CounterConfig): SupportedEncoding {
  if (config.countingMode === "encoding") {
    return config.encoding;
  }

  if (config.countingMode === "model") {
    return getEncodingForModel(config.model);
  }

  return assertNever(config.countingMode);
}

export function getEncodingForModel(model: SupportedModel): SupportedEncoding {
  switch (model) {
    case "gpt-4o-mini":
    case "gpt-4o":
    case "gpt-4.1-mini":
    case "gpt-4.1":
    case "gpt-5-mini":
    case "gpt-5":
      return "o200k_base";
    default:
      return assertNever(model);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${String(value)}`);
}
