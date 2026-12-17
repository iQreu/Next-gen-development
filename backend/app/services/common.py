"""Small shared helpers for services."""

LIKE_ESCAPE = "\\"


def like_pattern(term: str) -> str:
    """`%term%` with LIKE wildcards in the user input escaped (use with `escape=LIKE_ESCAPE`)."""
    escaped = (
        term.replace(LIKE_ESCAPE, LIKE_ESCAPE * 2)
        .replace("%", LIKE_ESCAPE + "%")
        .replace("_", LIKE_ESCAPE + "_")
    )
    return f"%{escaped}%"


def page_offset(page: int, page_size: int) -> int:
    """Number of rows to skip for a page (pages are numbered from 1)."""
    return (page - 1) * page_size
