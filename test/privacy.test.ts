import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { TextDocument } from "vscode";

import { DEFAULT_COUNTER_CONFIG } from "../src/configValues";
import { canCountDocument } from "../src/privacy";

describe("privacy document policy", () => {
  it("allows file documents", () => {
    const decision = canCountDocument(documentWithScheme("file"), DEFAULT_COUNTER_CONFIG);

    assert.equal(decision.ok, true);
  });

  it("allows untitled documents by default", () => {
    const decision = canCountDocument(documentWithScheme("untitled"), DEFAULT_COUNTER_CONFIG);

    assert.equal(decision.ok, true);
  });

  it("can skip untitled documents", () => {
    const decision = canCountDocument(documentWithScheme("untitled"), {
      ...DEFAULT_COUNTER_CONFIG,
      countUntitled: false
    });

    assert.equal(decision.ok, false);
  });

  it("skips non-file schemes by default", () => {
    const decision = canCountDocument(documentWithScheme("git"), DEFAULT_COUNTER_CONFIG);

    assert.equal(decision.ok, false);
  });

  it("can allow non-file schemes when explicitly enabled", () => {
    const decision = canCountDocument(documentWithScheme("git"), {
      ...DEFAULT_COUNTER_CONFIG,
      countNonFileSchemes: true
    });

    assert.equal(decision.ok, true);
  });
});

function documentWithScheme(scheme: string): TextDocument {
  return {
    uri: {
      scheme
    }
  } as TextDocument;
}
