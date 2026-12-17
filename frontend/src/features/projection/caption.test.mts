import assert from "node:assert/strict";
import { test } from "node:test";
import { centerLabel, descriptionView, excerpt, filmPage, linkify, nasaPage, siteName, titleSize } from "./caption.ts";

test("centerLabel spells out known codes and leaves the rest alone", () => {
  assert.equal(centerLabel("JPL"), "Jet Propulsion Laboratory (JPL)");
  assert.equal(centerLabel("STScI (Webb)"), "STScI (Webb)");
  assert.equal(centerLabel("  "), null);
  assert.equal(centerLabel(null), null);
});

test("titleSize steps down for long titles and unbreakable words", () => {
  assert.equal(titleSize("Saturn"), "xl");
  assert.equal(titleSize("Apollo 10 and 11 crews photographed during debriefing"), "lg");
  assert.equal(titleSize("iss047e012345iss047e012345"), "md");
  assert.equal(titleSize("a ".repeat(120)), "sm");
});

test("excerpt keeps short text whole and cuts long text after a sentence", () => {
  assert.equal(excerpt("Krótki opis."), null);
  const sentence = "The nebula glows. ";
  const cut = excerpt(sentence.repeat(80));
  assert.ok(cut && cut.length <= 560 && cut.endsWith("glows."));
});

test("excerpt falls back to a word boundary", () => {
  const cut = excerpt("word, ".repeat(300));
  assert.ok(cut?.endsWith("word…"));
});

test("linkify finds addresses and leaves the punctuation in the text", () => {
  assert.deepEqual(linkify("See http://photojournal.jpl.nasa.gov/. More (https://www.nasa.gov/webb)."), [
    { text: "See " },
    { text: "photojournal.jpl.nasa.gov", href: "http://photojournal.jpl.nasa.gov/" },
    { text: ". More (" },
    { text: "nasa.gov/webb", href: "https://www.nasa.gov/webb" },
    { text: ")." },
  ]);
  assert.deepEqual(linkify("go to www.flickr.com/a, then")[1], {
    text: "flickr.com/a",
    href: "https://www.flickr.com/a",
  });
  assert.deepEqual(linkify("Bez linków"), [{ text: "Bez linków" }]);
});

test("nasaPage builds the library and APOD addresses", () => {
  assert.equal(
    nasaPage({ source: "nasa_images", nasa_id: "PIA 123" }),
    "https://images.nasa.gov/details/PIA%20123",
  );
  assert.equal(nasaPage({ source: "apod", nasa_id: "apod-2026-12-16" }), "https://apod.nasa.gov/apod/ap261216.html");
  assert.equal(nasaPage({ source: "user", nasa_id: null }), null);
});

test("film addresses lead to the normal page and name the site", () => {
  assert.equal(filmPage("https://www.youtube.com/embed/abc_1-2?rel=0"), "https://www.youtube.com/watch?v=abc_1-2");
  assert.equal(filmPage("https://player.vimeo.com/video/42?x=1"), "https://vimeo.com/42");
  assert.equal(filmPage("https://apod.nasa.gov/a.mp4"), "https://apod.nasa.gov/a.mp4");
  assert.equal(siteName("https://www.youtube.com/watch?v=a"), "YouTube");
  assert.equal(siteName("https://apod.nasa.gov/a.mp4"), "apod.nasa.gov");
});

test("descriptionView shows the translation once it is there", () => {
  const view = descriptionView({ original: "A rover.", lang: "en", translation: "Łazik.", wantsOriginal: false });
  assert.deepEqual(view, { text: "Łazik.", lang: undefined, translated: true });
});

test("descriptionView goes back to the original on request", () => {
  const view = descriptionView({ original: "A rover.", lang: "en", translation: "Łazik.", wantsOriginal: true });
  assert.deepEqual(view, { text: "A rover.", lang: "en", translated: true });
});

test("descriptionView keeps the original while there is no translation", () => {
  const view = descriptionView({ original: "A rover.", lang: "en", translation: null, wantsOriginal: false });
  assert.deepEqual(view, { text: "A rover.", lang: "en", translated: false });
});

test("descriptionView does not call an unchanged text a translation", () => {
  const view = descriptionView({ original: "Saturn Poles", lang: "en", translation: "Saturn Poles", wantsOriginal: false });
  assert.deepEqual(view, { text: "Saturn Poles", lang: "en", translated: false });
});
