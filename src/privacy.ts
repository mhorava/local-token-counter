import type * as vscode from "vscode";

import type { CounterConfig } from "./configValues";

export type CountDecision =
  | {
      readonly ok: true;
    }
  | {
      readonly ok: false;
      readonly reason: string;
    };

export const PRIVACY_SUMMARY =
  "Local Token Counter reads editor text in the extension host, counts locally, and sends no file content to APIs.";

export function canCountDocument(document: vscode.TextDocument, config: CounterConfig): CountDecision {
  const scheme = document.uri.scheme;

  if (scheme === "file") {
    return { ok: true };
  }

  if (scheme === "untitled") {
    return config.countUntitled
      ? { ok: true }
      : { ok: false, reason: "Untitled editors are disabled in Local Token Counter settings." };
  }

  if (config.countNonFileSchemes) {
    return { ok: true };
  }

  return {
    ok: false,
    reason: `URI scheme "${scheme}" is skipped by default for privacy. Enable non-file schemes to count it.`
  };
}
