import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { Image } from "./api.ts";
import { markImageDeleted, markImageUpdated } from "./image-overrides.ts";
import {
  clearSelection,
  deselectImages,
  getSelection,
  subscribeSelection,
  toggleSelected,
} from "./selection.ts";

const image = (id: number, title = `Slajd ${id}`) => ({ id, title }) as Image;

describe("selection", () => {
  afterEach(clearSelection);

  it("toggles an image on and off and keeps the order of marking", () => {
    assert.equal(toggleSelected(image(7)), true);
    assert.equal(toggleSelected(image(3)), true);
    assert.deepEqual([...getSelection().keys()], [7, 3]);
    assert.equal(toggleSelected(image(7)), false);
    assert.deepEqual([...getSelection().keys()], [3]);
  });

  it("creates a new snapshot per change and none when nothing changes", () => {
    let calls = 0;
    const unsubscribe = subscribeSelection(() => (calls += 1));
    const before = getSelection();
    clearSelection();
    deselectImages([99]);
    assert.equal(calls, 0);
    assert.equal(getSelection(), before);
    toggleSelected(image(1));
    toggleSelected(image(2));
    assert.equal(calls, 2);
    assert.notEqual(getSelection(), before);
    unsubscribe();
    clearSelection();
    assert.equal(calls, 2);
  });

  it("drops deleted images and refreshes edited ones", () => {
    toggleSelected(image(41));
    toggleSelected(image(42));
    markImageDeleted(41);
    assert.deepEqual([...getSelection().keys()], [42]);
    markImageUpdated(image(42, "Nowy tytuł"));
    assert.equal(getSelection().get(42)?.title, "Nowy tytuł");
    markImageUpdated(image(43)); // not marked: stays unmarked
    assert.equal(getSelection().has(43), false);
  });
});
