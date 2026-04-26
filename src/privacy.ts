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
  "This extension counts tokens locally and does not transmit file content. Cursor or VS Code may have unrelated data handling.";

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
    reason: `URI scheme "${scheme}" is skipped by default. Enable non-file schemes to count git, virtual, remote, or generated documents.`
  };
}
