import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  DEFAULT_COUNTER_CONFIG,
  getEncodingForModel
} from "../src/configValues";
import { countTokens, disposeTokenizers } from "../src/tokenizer";

afterEach(() => {
  disposeTokenizers();
});

describe("tokenizer", () => {
  it("counts empty text as zero tokens", () => {
    const result = countTokens("", DEFAULT_COUNTER_CONFIG);

    assert.equal(result.tokenCount, 0);
    assert.equal(result.characterCount, 0);
    assert.equal(result.encoding, "cl100k_base");
  });

  it("counts text with the default cl100k_base encoding", () => {
    const result = countTokens("hello world", DEFAULT_COUNTER_CONFIG);

    assert.equal(result.tokenCount, 2);
    assert.equal(result.characterCount, 11);
    assert.equal(result.encoding, "cl100k_base");
  });

  it("treats literal tokenizer special tokens as ordinary file text", () => {
    const text = "docs mention <|endoftext|> and <|im_start|> markers";
    const result = countTokens(text, DEFAULT_COUNTER_CONFIG);

    assert.equal(result.characterCount, text.length);
    assert.equal(result.encoding, "cl100k_base");
    assert.ok(result.tokenCount > 0);
  });

  it("maps supported OpenAI models to o200k_base for local counting", () => {
    assert.equal(getEncodingForModel("gpt-4o-mini"), "o200k_base");
    assert.equal(getEncodingForModel("gpt-5"), "o200k_base");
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
