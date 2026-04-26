import { get_encoding, Tiktoken } from "tiktoken";

import { getActiveEncoding } from "./configValues";
import type { CounterConfig, SupportedEncoding } from "./configValues";

const encoders = new Map<SupportedEncoding, Tiktoken>();

export interface TokenCountResult {
  readonly tokenCount: number;
  readonly characterCount: number;
  readonly encoding: SupportedEncoding;
}

export function countTokens(text: string, config: CounterConfig): TokenCountResult {
  const encoding = getActiveEncoding(config);
  const encoder = getCachedEncoder(encoding);
  const tokens = encoder.encode_ordinary(text);

  return {
    tokenCount: tokens.length,
    characterCount: text.length,
    encoding
  };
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
