"""Service-level exceptions mapped to HTTP responses by an exception handler in `app.main`."""


class ServiceError(Exception):
    status_code = 500

    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class NotFoundError(ServiceError):
    status_code = 404


class InvalidInputError(ServiceError):
    status_code = 422


class UpstreamError(ServiceError):
    """NASA (or another upstream) is unreachable or returned an unusable response."""

    status_code = 502


class UpstreamNotFoundError(UpstreamError):
    """The upstream explicitly answered that the resource does not exist (HTTP 400/404)."""

    status_code = 404
