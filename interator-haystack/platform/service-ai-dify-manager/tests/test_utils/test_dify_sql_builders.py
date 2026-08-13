"""Unit tests for dify_sql_builders module."""

import re
from uuid import uuid4

from app.utils import dify_sql_builders as builders


def test_hash_password_returns_hex_string():
    """Test that hash_password returns a 256-bit hex string."""
    password = "Test1234"
    salt = b"1234567890abcdef"
    hashed = builders.hash_password(password, salt)

    assert isinstance(hashed, str)
    assert re.fullmatch(r"[0-9a-f]{64}", hashed)  # 256-bit hex = 64 chars


def test_generate_tenant_lookup_query_structure():
    """Test structure of tenant lookup query."""
    sql = builders.generate_tenant_lookup_query()

    assert isinstance(sql, str)
    assert "SELECT id FROM public.tenants" in sql
    assert "name = %(tenant_name)s" in sql
    assert "LIMIT 1" in sql


def test_generate_insert_user_query_returns_named_params():
    """Test that generate_insert_user_query returns valid SQL and dict of parameters."""
    user_id = str(uuid4())
    email = "test@example.com"
    avatar_url = "https://example.com/avatar.png"

    sql, params = builders.generate_insert_user_query(
        user_id=user_id,
        name="Test User",
        email=email,
        password="MySecret123",
        avatar=avatar_url,
    )

    assert isinstance(sql, str)
    assert isinstance(params, dict)
    assert "INSERT INTO public.accounts" in sql
    assert "WHERE NOT EXISTS" in sql
    assert "%(email)s" in sql
    assert params["user_id"] == user_id
    assert params["email"] == email
    assert params["avatar"] == avatar_url
    assert "password" in params
    assert "password_salt" in params
    assert params["interface_language"] == "en"
    assert params["interface_theme"] == "dark"
    assert params["timezone"] == "UTC"


def test_generate_tenant_account_join_query_returns_named_params():
    """Test that generate_tenant_account_join_query returns valid SQL and dict."""
    join_id = str(uuid4())
    tenant_id = str(uuid4())
    account_id = str(uuid4())
    role = "admin"

    sql, params = builders.generate_tenant_account_join_query(
        join_id=join_id,
        tenant_id=tenant_id,
        account_id=account_id,
        role=role,
        current=True,
    )

    assert isinstance(sql, str)
    assert isinstance(params, dict)
    assert "INSERT INTO public.tenant_account_joins" in sql
    assert "%(join_id)s" in sql
    assert params["join_id"] == join_id
    assert params["tenant_id"] == tenant_id
    assert params["account_id"] == account_id
    assert params["role"] == role
    assert params["current"] is True


def test_generate_running_workflow_count_query_returns_named_params():
    """Test that generate_running_workflow_count_query returns valid SQL and dict."""
    app_id = str(uuid4())

    sql, params = builders.generate_running_workflow_count_query(app_id)

    assert isinstance(sql, str)
    assert isinstance(params, dict)
    # Updated SQL now casts count and aliases it
    assert "COUNT(status)::int AS count" in sql
    assert "FROM workflow_runs" in sql
    assert "WHERE app_id = %(app_id)s" in sql
    assert "AND status = 'running'" in sql
    assert params["app_id"] == app_id
