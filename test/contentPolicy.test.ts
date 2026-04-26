import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canCountTextContent,
  canCountTextLength,
  isLikelyBinaryText
} from "../src/contentPolicy";

describe("content policy", () => {
  it("allows text at the configured size limit", () => {
    const decision = canCountTextLength(10, 10, "file");

    assert.equal(decision.ok, true);
  });

  it("skips text above the configured size limit", () => {
    const decision = canCountTextLength(11, 10, "file");

    assert.equal(decision.ok, false);
    assert.equal(decision.reason, "tooLarge");
    assert.match(decision.message, /too large/);
  });

  it("does not treat normal source text as binary-like", () => {
    assert.equal(isLikelyBinaryText("const value = 'hello';\n"), false);
  });

  it("treats NUL-containing text as binary-like", () => {
    assert.equal(isLikelyBinaryText("abc\u0000def"), true);
  });

  it("skips binary-like text content", () => {
    const decision = canCountTextContent("abc\u0000def", "selection");

    assert.equal(decision.ok, false);
    assert.equal(decision.reason, "binaryLike");
    assert.match(decision.message, /binary/);
  });
});
