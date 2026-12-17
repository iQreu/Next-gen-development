"""Text preparation for machine translation, independent of the model itself.

The model translates one sentence at a time and damages what is not language (it "translates"
web addresses too). `translate_text` therefore cuts a description into sentences, sends only
the parts with words to the model, and puts everything back in its place.
"""

import html
import re
from collections.abc import Callable

# Translates a list of sentences, returning one result per sentence.
TranslateSentences = Callable[[list[str]], list[str]]

# Quality drops on very long input; a longer "sentence" is usually a list without punctuation.
MAX_SENTENCE_WORDS = 100
# A line this short and without any sentence is a headline ("Infrared Images of Saturn Poles").
# The model gets those wrong too often, so they stay in English.
MAX_HEADLINE_WORDS = 12

_SENTENCE_END = re.compile(r"""[.!?]+["”’')\]]*\s+(?=["“‘'(\[]*[A-Z0-9])""")
_INITIALS = re.compile(r"(?:[A-Za-z]\.)+")  # "J.", "U.S."
_TITLES = frozenset({"dr.", "mr.", "mrs.", "ms.", "prof.", "st.", "gen.", "col.", "capt.", "vs."})
# These end a sentence unless a number follows: "Feb. 18", "No. 5".
_BEFORE_NUMBER = frozenset(
    "jan. feb. mar. apr. jun. jul. aug. sep. sept. oct. nov. dec. no. fig. vol. approx.".split()
)

_ADDRESS = re.compile(
    r"""(
        (?:https?://|www\.)\S*[\w/]
        | [\w.+-]+@[\w-]+(?:\.[\w-]+)+
        | \b[\w-]+(?:\.[\w-]+)*\.(?:gov|com|org|edu|net|int)\b(?:/\S*[\w/])?
    )""",
    re.VERBOSE | re.IGNORECASE,
)
_WORD = re.compile(r"[^\W\d_]{2}")


def plain_text(value: str) -> str:
    """Remove the HTML found in some NASA descriptions (like `plainText` in the frontend)."""
    value = re.sub(r"<br\s*/?>", "\n", value, flags=re.IGNORECASE)
    value = re.sub(r"</p>", "\n\n", value, flags=re.IGNORECASE)
    value = html.unescape(re.sub(r"<[^>]+>", "", value)).replace("\xa0", " ")
    return re.sub(r"\n{3,}", "\n\n", value).strip()


def split_sentences(text: str) -> list[str]:
    """Split one paragraph into sentences; abbreviations such as "Feb. 18" do not end one."""
    sentences: list[str] = []
    start = 0
    for end in _SENTENCE_END.finditer(text):
        if not _is_abbreviation(text, end):
            sentences.append(text[start : end.end()].strip())
            start = end.end()
    sentences.append(text[start:].strip())

    parts: list[str] = []
    for sentence in sentences:
        words = sentence.split()
        for i in range(0, len(words), MAX_SENTENCE_WORDS):
            parts.append(" ".join(words[i : i + MAX_SENTENCE_WORDS]))
    return parts


def _is_abbreviation(text: str, end: re.Match[str]) -> bool:
    word = text[: end.start() + 1].split()[-1].lstrip("\"“‘'([")
    if _INITIALS.fullmatch(word) or word.lower() in _TITLES:
        return True
    return word.lower() in _BEFORE_NUMBER and text[end.end()].isdigit()


def _is_headline(line: str) -> bool:
    return not re.search(r"[.!?]", line) and len(line.split()) <= MAX_HEADLINE_WORDS


def translate_text(text: str, translate: TranslateSentences) -> str:
    """Translate a whole description, keeping its paragraphs, headlines and web addresses."""
    # Each line is a list of sentences, each sentence a list of pieces; odd pieces stay as they are.
    lines = [
        [["", line]] if _is_headline(line) else [_ADDRESS.split(s) for s in split_sentences(line)]
        for line in plain_text(text).split("\n")
    ]
    pending = [
        (pieces, i)
        for line in lines
        for pieces in line
        for i in range(0, len(pieces), 2)
        if _WORD.search(pieces[i])
    ]
    if pending:
        results = translate([pieces[i].strip() for pieces, i in pending])
        for (pieces, i), result in zip(pending, results, strict=True):
            original = pieces[i]
            before = original[: len(original) - len(original.lstrip())]
            after = original[len(original.rstrip()) :]
            pieces[i] = f"{before}{result.strip()}{after}"
    return "\n".join(" ".join("".join(pieces) for pieces in line) for line in lines)
