"""Utility functions for data connectors."""

from app.providers.elasticsearch import ElasticsearchConnectionProvider
from app.providers.mongodb import MongoDBConnectionProvider
from app.providers.sql import SQLConnectionProvider


def get_data_connector(conn_type: str):
    """Return the appropriate data connector class based on connection type."""
    t = (conn_type or "").lower()
    if t in {"postgres", "mysql", "mssql", "mariadb", "sql", "sqlite", "smb"}:
        return SQLConnectionProvider
    if t in {"elasticsearch", "es", "opensearch"}:
        return ElasticsearchConnectionProvider
    if t in {"mongodb", "mongo"}:
        return MongoDBConnectionProvider
    raise NotImplementedError(f"Unsupported connection type: {conn_type}")
