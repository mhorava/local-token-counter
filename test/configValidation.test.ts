import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  readEnumValue,
  readMinimumNumberValue,
  readNonNegativeNumberValue
} from "../src/configValidation";

describe("config validation", () => {
  it("keeps allowed enum values", () => {
    const value = readEnumValue("model", ["encoding", "model"] as const, "encoding");

    assert.equal(value, "model");
  });

  it("falls back for unknown enum values", () => {
    const value = readEnumValue("remote", ["encoding", "model"] as const, "encoding");

    assert.equal(value, "encoding");
  });

  it("keeps non-negative finite numbers", () => {
    assert.equal(readNonNegativeNumberValue(0, 120), 0);
    assert.equal(readNonNegativeNumberValue(450, 120), 450);
  });

  it("falls back for invalid non-negative numbers", () => {
    assert.equal(readNonNegativeNumberValue(-1, 120), 120);
    assert.equal(readNonNegativeNumberValue(Number.NaN, 120), 120);
    assert.equal(readNonNegativeNumberValue(undefined, 120), 120);
  });

  it("keeps numbers that meet a minimum", () => {
    assert.equal(readMinimumNumberValue(1000, 60000, 1000), 1000);
    assert.equal(readMinimumNumberValue(60000, 120, 1000), 60000);
  });

  it("falls back for numbers below minimum or invalid", () => {
    assert.equal(readMinimumNumberValue(999, 60000, 1000), 60000);
    assert.equal(readMinimumNumberValue(Number.POSITIVE_INFINITY, 60000, 1000), 60000);
    assert.equal(readMinimumNumberValue(undefined, 60000, 1000), 60000);
  });
});
