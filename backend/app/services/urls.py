"""URL helpers: percent-encoding of NASA URLs and the SSRF allowlist for the media proxy."""

from urllib.parse import quote, urlsplit, urlunsplit

# Hosts the media proxy may download from: NASA, plus thumbnails of YouTube/Vimeo APOD videos.
ALLOWED_EXACT_HOSTS = frozenset({"img.youtube.com", "i.ytimg.com", "i.vimeocdn.com"})
ALLOWED_HOST_SUFFIXES = (".nasa.gov",)
ALLOWED_SCHEMES = frozenset({"http", "https"})

# Characters left untouched; "%" is kept so already-encoded URLs are not double-encoded.
_PATH_SAFE = "/%:@!$&'()*+,;=-._~"
_QUERY_SAFE = "/%:@!$&'()*+,;=-._~?"


def encode_url(url: str) -> str:
    """Percent-encode spaces and other unsafe characters in path/query (NASA URLs may contain spaces).

    Plain-HTTP NASA URLs are upgraded to HTTPS (all NASA asset hosts serve HTTPS).
    """
    url = url.strip()
    if url.startswith("//"):
        url = "https:" + url
    parts = urlsplit(url)
    scheme = parts.scheme.lower()
    host = (parts.hostname or "").lower()
    if scheme == "http" and (host == "nasa.gov" or host.endswith(".nasa.gov")):
        scheme = "https"
    return urlunsplit(
        (
            scheme,
            parts.netloc,
            quote(parts.path, safe=_PATH_SAFE),
            quote(parts.query, safe=_QUERY_SAFE),
            quote(parts.fragment, safe=_QUERY_SAFE),
        )
    )


def is_http_url(url: str | None) -> bool:
    """True for an http(s) URL with a host; False for empty or unparseable values."""
    if not url:
        return False
    try:
        parts = urlsplit(url)
    except ValueError:
        return False
    return parts.scheme.lower() in ALLOWED_SCHEMES and bool(parts.hostname)


def is_proxy_allowed(url: str) -> bool:
    """True when the media proxy may fetch this URL server-side (SSRF allowlist)."""
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        return False
    if parts.scheme.lower() not in ALLOWED_SCHEMES:
        return False
    if parts.username is not None or parts.password is not None:
        return False
    if port not in (None, 80, 443):
        return False
    host = (parts.hostname or "").lower().rstrip(".")
    if not host:
        return False
    if host in ALLOWED_EXACT_HOSTS or host == "nasa.gov":
        return True
    return host.endswith(ALLOWED_HOST_SUFFIXES)
