"""Custom exceptions for connection management.

This module defines all custom exceptions used in the connection manager service.
Each exception includes an appropriate HTTP status code for API responses.
"""


class ConnectionTestException(Exception):
    """Base exception for connection tests."""

    status_code: int = 400


class InvalidCredentialsException(ConnectionTestException):
    """Exception raised when invalid credentials are provided."""

    status_code = 401


class ConnectionNotFoundException(ConnectionTestException):
    """Exception raised when a requested connection cannot be found."""

    status_code = 404


class OrganizationNotFoundException(Exception):
    """Exception raised when a requested organization cannot be found."""

    status_code = 404


class ConnectionTimeoutException(ConnectionTestException):
    """Exception raised when a connection attempt times out."""

    status_code = 408


class SSRFProtectionException(ConnectionTestException):
    """Exception raised when SSRF (Server Side Request Forgery) is detected."""

    status_code = 400


class DatabaseDriverNotFound(ConnectionTestException):
    """Exception raised when a required database driver is not found."""

    status_code = 400


class DatabaseConnectionTimeout(ConnectionTestException):
    """Exception raised when a database connection attempt times out."""

    status_code = 408


class DatabaseAuthenticationError(ConnectionTestException):
    """Exception raised when database authentication fails."""

    status_code = 401


class DatabaseConnectionError(ConnectionTestException):
    """Exception raised for general database connection errors."""

    status_code = 503


class ConnectionUnavailableException(Exception):
    """Exception for when a database connection cannot be established."""

    pass
