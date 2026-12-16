import assert from "node:assert/strict";
import { test } from "node:test";
import type { Image } from "../../lib/api.ts";
import { editPatch, editValues, toEditErrors, validateEdit } from "./image-edit.ts";

const image = {
  title: "Saturn",
  description: "Rings.",
  keywords: ["Cassini", "Titan, moon"],
  center: "JPL",
  photographer: null,
  date_created: "2015-07-14T10:03:17Z",
  image_url: "https://example.com/a.jpg",
  thumb_url: null,
} as Image;

test("an untouched form sends nothing, even where it cannot show the value exactly", () => {
  assert.deepEqual(editPatch(editValues(image), editValues(image), true), {});
});

test("only changed fields are sent, emptied ones as null", () => {
  const before = editValues(image);
  const after = { ...before, title: " Saturn i pierścienie ", center: " ", keywords: "Cassini, cassini, Saturn" };
  assert.deepEqual(editPatch(before, after, false), {
    title: "Saturn i pierścienie",
    center: null,
    keywords: ["Cassini", "Saturn"],
  });
});

test("addresses change only for the user's own entries", () => {
  const before = editValues(image);
  const after = { ...before, image_url: "https://example.com/b.jpg", date: "" };
  assert.deepEqual(editPatch(before, after, false), { date_created: null });
  assert.deepEqual(editPatch(before, after, true), { date_created: null, image_url: "https://example.com/b.jpg" });
});

test("validation asks for a title and working addresses", () => {
  const values = { ...editValues(image), title: " ", image_url: "ftp://x", thumb_url: "nope" };
  assert.deepEqual(Object.keys(validateEdit(values, true)), ["title", "image_url", "thumb_url"]);
  assert.deepEqual(Object.keys(validateEdit(values, false)), ["title"]);
  assert.deepEqual(validateEdit(editValues(image), true), {});
});

test("errors from the server land on the inputs they are about", () => {
  assert.deepEqual(toEditErrors({ date_created: "Zła data.", keywords: "Za długie.", other: "?" }), {
    date: "Zła data.",
    keywords: "Za długie.",
  });
});
