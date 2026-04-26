import { get_encoding, get_encoding_name_for_model, Tiktoken } from "tiktoken";

import type { CounterConfig, SupportedEncoding, SupportedModel } from "./configValues";

const encoders = new Map<SupportedEncoding, Tiktoken>();

export interface TokenCountResult {
  readonly tokenCount: number;
  readonly codeUnitCount: number;
  readonly encoding: SupportedEncoding;
}

export function countTokens(text: string, config: CounterConfig): TokenCountResult {
  return countTokenSegments([text], config);
}

export function countTokenSegments(texts: readonly string[], config: CounterConfig): TokenCountResult {
  const encoding = getActiveEncoding(config);
  const encoder = getCachedEncoder(encoding);
  let tokenCount = 0;
  let codeUnitCount = 0;

  for (const text of texts) {
    tokenCount += encoder.encode_ordinary(text).length;
    codeUnitCount += text.length;
  }

  return {
    tokenCount,
    codeUnitCount,
    encoding
  };
}

export function getEncodingForModel(model: SupportedModel): SupportedEncoding {
  return get_encoding_name_for_model(model);
}

export function disposeTokenizers(): void {
  for (const encoder of encoders.values()) {
    encoder.free();
  }

  encoders.clear();
}

function getCachedEncoder(encoding: SupportedEncoding): Tiktoken {
  const existing = encoders.get(encoding);

  if (existing !== undefined) {
    return existing;
  }

  const encoder = get_encoding(encoding);
  encoders.set(encoding, encoder);
  return encoder;
}

function getActiveEncoding(config: CounterConfig): SupportedEncoding {
  if (config.countingMode === "encoding") {
    return config.encoding;
  }

  return getEncodingForModel(config.model);
}
