class AthenaFHIRError(Exception):
    """Base exception for Athena FHIR client errors."""

    pass


class AthenaFHIRValidationError(AthenaFHIRError):
    """Raised when FHIR validation fails (e.g. malformed logical ID or model validation)."""

    pass


class AthenaFHIRNotFoundError(AthenaFHIRError):
    """Raised when a FHIR resource is not found (HTTP 404)."""

    pass


class UnsupportedFallbackError(AthenaFHIRError):
    """
    Raised when a fallback is attempted (e.g. Coverage 500 error)
    but the conditions for fallback are not met, such as a missing patient ID.
    """

    pass
