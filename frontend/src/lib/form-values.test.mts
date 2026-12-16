import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dateInputToIso, emptyToNull, isoToDateInput, parseKeywords } from "./form-values.ts";

describe("form values", () => {
  it("parses keywords, dropping blanks and repeats", () => {
    assert.deepEqual(parseKeywords(" Mars, mars,\nCuriosity ,, "), ["Mars", "Curiosity"]);
    assert.deepEqual(parseKeywords(""), []);
  });

  it("round-trips dates and tolerates missing ones", () => {
    assert.equal(isoToDateInput("2015-07-14T10:03:17Z"), "2015-07-14");
    assert.equal(dateInputToIso("2015-07-14"), "2015-07-14T00:00:00Z");
    assert.equal(isoToDateInput(null), "");
    assert.equal(dateInputToIso(""), null);
  });

  it("turns blank text into null", () => {
    assert.equal(emptyToNull("  "), null);
    assert.equal(emptyToNull(" JPL "), "JPL");
  });
});
