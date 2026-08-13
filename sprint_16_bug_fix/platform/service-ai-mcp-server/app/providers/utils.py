"""Utility functions for data connectors."""

from app.providers.sql import SQLConnectionProvider


def get_data_connector(conn_type: str):
    """Return the appropriate data connector class based on the connection type."""
    if conn_type in {"postgres", "mysql", "mssql", "mariadb", "sql", "sqlite"}:
        return SQLConnectionProvider
    raise NotImplementedError(f"Unsupported connection type: {conn_type}")
