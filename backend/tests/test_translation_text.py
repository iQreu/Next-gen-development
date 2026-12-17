"""Preparing descriptions for the translation model: cleaning, splitting, protected parts."""

import pytest

from app.services.translation_text import plain_text, split_sentences, translate_text


def shout(sentences: list[str]) -> list[str]:
    """Stands in for the model: what went through it comes back in capitals."""
    return [sentence.upper() for sentence in sentences]


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("One here. Two there! Three?", ["One here.", "Two there!", "Three?"]),
        ("It landed on Feb. 18, 2021. It works.", ["It landed on Feb. 18, 2021.", "It works."]),
        ("Seen by Dr. Smith and J. Bell. Nice.", ["Seen by Dr. Smith and J. Bell.", "Nice."]),
        ("The U.S. Air Force helped. Good.", ["The U.S. Air Force helped.", "Good."]),
        ("It ended in Feb. The team left.", ["It ended in Feb.", "The team left."]),
        ('He said "go." Then it went.', ['He said "go."', "Then it went."]),
        ("About 2.5 million km away.", ["About 2.5 million km away."]),
    ],
)
def test_split_sentences(text: str, expected: list[str]):
    assert split_sentences(text) == expected


def test_very_long_sentence_is_cut_without_losing_words():
    text = " ".join(f"word{i}" for i in range(250))

    parts = split_sentences(text)

    assert len(parts) == 3
    assert " ".join(parts) == text


def test_plain_text_drops_html_and_keeps_line_breaks():
    html = '<b>Bold</b> &amp; <a href="http://nasa.gov/x">link</a>.<br />Next &quot;line&quot;<p>A</p>B'

    assert plain_text(html) == 'Bold & link.\nNext "line"A\n\nB'


def test_every_sentence_is_translated_and_paragraphs_stay():
    assert translate_text("One here. Two there.\n\nThree.", shout) == "ONE HERE. TWO THERE.\n\nTHREE."


@pytest.mark.parametrize(
    "address",
    [
        "https://photojournal.jpl.nasa.gov/catalog/PIA23372",
        "http://www.nasa.gov/a_b/c.html",
        "www.nasa.gov",
        "mars.nasa.gov/mars2020",
        "info@jpl.nasa.gov",
    ],
)
def test_addresses_never_reach_the_model(address: str):
    seen: list[str] = []

    def spy(sentences: list[str]) -> list[str]:
        seen.extend(sentences)
        return shout(sentences)

    assert translate_text(f"Read more at {address}. The end.", spy) == f"READ MORE AT {address}. THE END."
    assert not any(address in sentence for sentence in seen)


def test_text_without_words_does_not_need_the_model():
    def fail(_sentences: list[str]) -> list[str]:
        raise AssertionError("nothing to translate")

    assert translate_text("https://nasa.gov/x\n2021", fail) == "https://nasa.gov/x\n2021"


def test_headline_lines_stay_in_the_original():
    """The model needs sentences: it turned "Images of Saturn Poles" into Polish people."""
    text = "Infrared Images of Saturn Poles\nThe poles are warm."

    assert translate_text(text, shout) == "Infrared Images of Saturn Poles\nTHE POLES ARE WARM."


def test_long_line_without_punctuation_is_translated():
    text = "the rover drives over the sand and looks for signs of water in the old crater"

    assert translate_text(text, shout) == text.upper()
