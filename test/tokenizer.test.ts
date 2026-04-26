import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  DEFAULT_COUNTER_CONFIG,
  SUPPORTED_ENCODINGS,
  SUPPORTED_MODELS
} from "../src/configValues";
import { countTokenSegments, countTokens, disposeTokenizers, getEncodingForModel } from "../src/tokenizer";

afterEach(() => {
  disposeTokenizers();
});

describe("tokenizer", () => {
  it("counts empty text as zero tokens", () => {
    const result = countTokens("", DEFAULT_COUNTER_CONFIG);

    assert.equal(result.tokenCount, 0);
    assert.equal(result.codeUnitCount, 0);
    assert.equal(result.encoding, "cl100k_base");
  });

  it("counts text with the default cl100k_base encoding", () => {
    const result = countTokens("hello world", DEFAULT_COUNTER_CONFIG);

    assert.equal(result.tokenCount, 2);
    assert.equal(result.codeUnitCount, 11);
    assert.equal(result.encoding, "cl100k_base");
  });

  it("treats literal tokenizer special tokens as ordinary file text", () => {
    const text = "docs mention <|endoftext|> and <|im_start|> markers";
    const result = countTokens(text, DEFAULT_COUNTER_CONFIG);

    assert.equal(result.codeUnitCount, text.length);
    assert.equal(result.encoding, "cl100k_base");
    assert.ok(result.tokenCount > 0);
  });

  it("counts multiple selected ranges without injecting separator tokens", () => {
    const segmented = countTokenSegments(["hello", "world"], DEFAULT_COUNTER_CONFIG);
    const newlineJoined = countTokens("hello\nworld", DEFAULT_COUNTER_CONFIG);

    assert.equal(segmented.codeUnitCount, 10);
    assert.equal(segmented.tokenCount, 2);
    assert.notEqual(segmented.tokenCount, newlineJoined.tokenCount);
  });

  it("resolves all supported model dropdown values through local tiktoken mappings", () => {
    for (const model of SUPPORTED_MODELS) {
      assert.ok(SUPPORTED_ENCODINGS.includes(getEncodingForModel(model)));
    }
  });

  it("counts through model mode without making network calls", () => {
    const result = countTokens("hello world", {
      ...DEFAULT_COUNTER_CONFIG,
      countingMode: "model",
      model: "gpt-4o-mini"
    });

    assert.equal(result.tokenCount, 2);
    assert.equal(result.encoding, "o200k_base");
  });
});
