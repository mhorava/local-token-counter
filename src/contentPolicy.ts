export type TextScope = "file" | "selection";

export type CountabilityDecision =
  | {
      readonly ok: true;
    }
  | {
      readonly ok: false;
      readonly reason: "tooLarge" | "binaryLike";
      readonly message: string;
    };

const BINARY_SAMPLE_SIZE = 4096;
const CONTROL_CHAR_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
const CONTROL_CHAR_RATIO_THRESHOLD = 0.05;

export function canCountTextLength(
  charCount: number,
  maxCharCount: number,
  scope: TextScope
): CountabilityDecision {
  if (charCount <= maxCharCount) {
    return { ok: true };
  }

  return {
    ok: false,
    reason: "tooLarge",
    message: `${capitalize(scope)} is too large to count automatically (${formatInteger(charCount)} UTF-16 code units; limit is ${formatInteger(maxCharCount)}).`
  };
}

export function canCountTextContent(text: string, scope: TextScope): CountabilityDecision {
  if (!isLikelyBinaryText(text)) {
    return { ok: true };
  }

  return {
    ok: false,
    reason: "binaryLike",
    message: `${capitalize(scope)} looks like binary or non-text content, so token counting was skipped.`
  };
}

export function isLikelyBinaryText(text: string): boolean {
  const sample = text.slice(0, BINARY_SAMPLE_SIZE);

  if (sample.length === 0) {
    return false;
  }

  if (sample.includes("\u0000") || sample.includes("\uFFFD")) {
    return true;
  }

  const controlCharCount = sample.match(CONTROL_CHAR_PATTERN)?.length ?? 0;
  return controlCharCount / sample.length > CONTROL_CHAR_RATIO_THRESHOLD;
}

function capitalize(value: TextScope): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}
