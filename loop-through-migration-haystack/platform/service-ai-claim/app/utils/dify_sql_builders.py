"""SQL query builders for Dify service."""

import base64
import binascii
import datetime as dt_mod
import hashlib
import secrets
from datetime import datetime


def hash_password(password: str, salt: bytes) -> str:
    """Hash a password using PBKDF2 with SHA-256."""
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 10000)
    return binascii.hexlify(dk).decode()


def generate_tenant_lookup_query() -> str:
    """Generate SQL to look up tenant ID by name."""
    return "SELECT id FROM public.tenants WHERE name = %(tenant_name)s LIMIT 1;"


def generate_insert_user_query(
    user_id: str,
    name: str,
    email: str,
    password: str,
    interface_language: str = "en",
    interface_theme: str = "dark",
    timezone: str = "UTC",
    status: str = "active",
    avatar: str = None,
    last_login_at: str = None,
    last_login_ip: str = None,
    initialized_at: str = None,
) -> tuple[str, dict]:
    """Generate SQL and parameters to insert a new user."""
    salt = secrets.token_bytes(16)
    base64_salt = base64.b64encode(salt).decode()
    password_hash = hash_password(password, salt)
    base64_password_hash = base64.b64encode(password_hash.encode()).decode()
    now = datetime.now(dt_mod.timezone.utc).isoformat()
    initialized = initialized_at or now

    sql = """
    INSERT INTO public.accounts (
        id, name, email, password, password_salt, avatar,
        interface_language, interface_theme, timezone,
        last_login_at, last_login_ip, status,
        initialized_at, created_at, updated_at, last_active_at
    )
    SELECT %(user_id)s, %(name)s, %(email)s, %(password)s, %(password_salt)s,
           %(avatar)s, %(interface_language)s, %(interface_theme)s, %(timezone)s,
           %(last_login_at)s, %(last_login_ip)s, %(status)s,
           %(initialized_at)s, %(created_at)s, %(updated_at)s, %(last_active_at)s
    WHERE NOT EXISTS (
        SELECT 1 FROM public.accounts WHERE email = %(email)s
    );
    """

    params = {
        "user_id": user_id,
        "name": name,
        "email": email,
        "password": base64_password_hash,
        "password_salt": base64_salt,
        "avatar": avatar,
        "interface_language": interface_language,
        "interface_theme": interface_theme,
        "timezone": timezone,
        "last_login_at": last_login_at,
        "last_login_ip": last_login_ip,
        "status": status,
        "initialized_at": initialized,
        "created_at": now,
        "updated_at": now,
        "last_active_at": now,
    }

    return sql, params


def generate_tenant_account_join_query(
    join_id: str,
    tenant_id: str,
    account_id: str,
    role: str = "owner",
    current: bool = True,
) -> tuple[str, dict]:
    """Generate SQL and parameters to insert a tenant-account join record."""
    now = datetime.now(dt_mod.timezone.utc).isoformat()

    sql = """
    INSERT INTO public.tenant_account_joins (
        id, tenant_id, account_id, role, invited_by,
        created_at, updated_at, current
    ) VALUES (
        %(join_id)s, %(tenant_id)s, %(account_id)s, %(role)s, NULL,
        %(created_at)s, %(updated_at)s, %(current)s
    );
    """

    params = {
        "join_id": join_id,
        "tenant_id": tenant_id,
        "account_id": account_id,
        "role": role,
        "created_at": now,
        "updated_at": now,
        "current": current,
    }

    return sql, params


def generate_running_workflow_count_query(app_id: str) -> tuple[str, dict]:
    """Generate SQL and parameters to count running workflows for a specific app."""
    sql = """
    SELECT COUNT(status)::int AS count
    FROM workflow_runs
    WHERE app_id = %(app_id)s AND status = 'running';
    """
    return sql, {"app_id": app_id}
