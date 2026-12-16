import assert from "node:assert/strict";
import { test } from "node:test";
import { setName } from "./collection-name.ts";

const widthOf = (name: string, key = "--name-width") =>
  Number.parseInt((setName(name).style as Record<string, string>)[key], 10);

test("short names are set wide and large", () => {
  assert.equal(setName("Komety").size, "large");
  assert.equal(widthOf("Komety"), 125);
});

test("longer names get narrower before they get smaller", () => {
  const medium = "Załogi i rakiety programu Apollo";
  assert.equal(setName(medium).size, "large");
  assert.ok(widthOf(medium) < 125 && widthOf(medium) > 78);
  assert.equal(setName("x".repeat(60)).size, "medium");
  assert.equal(setName("x".repeat(120)).size, "small");
  assert.equal(widthOf("x".repeat(120)), 78);
});

test("the width always stays on the font's axis (62-125)", () => {
  for (const name of ["", "a", "a".repeat(200), "Promieniowanie elektromagnetyczne"]) {
    for (const key of ["--name-width", "--name-width-phone"]) {
      assert.ok(widthOf(name, key) >= 62 && widthOf(name, key) <= 125, `${name.slice(0, 20)} ${key}`);
    }
  }
});
