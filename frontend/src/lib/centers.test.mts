import assert from "node:assert/strict";
import { it } from "node:test";
import { centerName } from "./centers.ts";

it("spells out a centre whatever the case of its code", () => {
  assert.equal(centerName("JPL"), "Jet Propulsion Laboratory");
  assert.equal(centerName("STScI"), "Space Telescope Science Institute");
  assert.equal(centerName(" jsc "), "Johnson Space Center");
  assert.equal(centerName("ESA"), null);
  assert.equal(centerName(null), null);
});
