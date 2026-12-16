import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { englishFor, overallSource, resultsLabel } from "./results-text.ts";

describe("overallSource", () => {
  it("stays with NASA when later pages of a fresh query come from the database", () => {
    assert.equal(overallSource([{ page: 1, source: "nasa" }, { page: 2, source: "database" }]), "nasa");
  });

  it("says when a known query had to be completed from NASA", () => {
    assert.equal(overallSource([{ page: 1, source: "database" }, { page: 5, source: "database+nasa" }]), "database+nasa");
  });

  it("mentions the fallback whenever it was used", () => {
    assert.equal(overallSource([{ page: 1, source: "database" }, { page: 2, source: "database-fallback" }]), "database-fallback");
    assert.equal(overallSource([]), null);
  });
});

describe("resultsLabel", () => {
  it("uses Polish plurals and names the source", () => {
    assert.equal(resultsLabel(318, "nasa"), "318 wyników, z NASA");
    assert.equal(resultsLabel(1, "database"), "1 wynik, z bazy danych");
    assert.equal(resultsLabel(3, null), "3 wyniki");
  });
});

describe("englishFor", () => {
  it("translates common words whatever the case and spacing", () => {
    assert.equal(englishFor("  Mgławica "), "nebula");
    assert.equal(englishFor("Czarna  Dziura"), "black hole");
    assert.equal(englishFor("nebula"), null);
  });
});
