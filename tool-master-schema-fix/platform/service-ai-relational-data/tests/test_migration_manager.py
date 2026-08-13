"""Tests for the Alembic-based migration configuration."""

from unittest.mock import MagicMock, patch


class TestAlembicEnvConfig:
    """Tests for migrations/env.py AKV URL resolution."""

    def test_stub_mode_uses_initial_values(self):
        """Should use stub AKV initial values when AKV_MODE is stub."""
        from app.core.container import build_container

        container = build_container(
            {
                "AKV_MODE": "stub",
                "AKV_VAULT_NAME": "",
                "AKV_STUB_INITIAL_VALUES": {
                    "postgres-host": "localhost",
                    "postgres-port": "5432",
                    "postgres-user": "testuser",
                    "postgres-password": "testpass",
                    "postgres-database": "testdb",
                },
            }
        )
        akv = container.akv_service()
        secret = akv.get_secret("postgres-host")
        assert secret.value == "localhost"

    def test_stub_mode_fetch_returns_value(self):
        """Should fetch secrets from stub AKV correctly."""
        from app.core.container import build_container

        container = build_container(
            {
                "AKV_MODE": "stub",
                "AKV_VAULT_NAME": "",
                "AKV_STUB_INITIAL_VALUES": {
                    "postgres-host": "my-host",
                    "postgres-port": "5432",
                    "postgres-user": "user",
                    "postgres-password": "pass",
                    "postgres-database": "db",
                },
            }
        )
        akv = container.akv_service()
        assert akv.get_secret("postgres-user").value == "user"
        assert akv.get_secret("postgres-password").value == "pass"
        assert akv.get_secret("postgres-port").value == "5432"

    def test_missing_secret_returns_none(self):
        """Should return None or empty when a required AKV secret is missing."""
        from app.core.container import build_container

        container = build_container(
            {
                "AKV_MODE": "stub",
                "AKV_VAULT_NAME": "",
                "AKV_STUB_INITIAL_VALUES": {},  # Empty — no secrets
            }
        )
        akv = container.akv_service()
        secret = akv.get_secret("postgres-host")
        # When stub has no value, get_secret returns None or empty.
        # The fetch() function in env.py raises ValueError in this case.
        assert secret is None or not (secret.value if secret else True)


class TestAlembicBootstrapIntegration:
    """Tests for the _run_alembic_upgrade helper in main.py."""

    def test_run_alembic_upgrade_calls_alembic_command(self):
        """Should spawn subprocess for alembic upgrade head."""
        import sys
        from pathlib import Path

        with patch("subprocess.run") as mock_run:
            mock_result = MagicMock()
            mock_result.returncode = 0
            mock_run.return_value = mock_result

            from app.main import _run_alembic_upgrade

            _run_alembic_upgrade()

            project_root = Path(__file__).resolve().parent.parent
            alembic_ini_path = project_root / "alembic.ini"

            mock_run.assert_called_once_with(
                [
                    sys.executable,
                    "-m",
                    "alembic",
                    "-c",
                    str(alembic_ini_path),
                    "upgrade",
                    "head",
                ],
                capture_output=True,
                text=True,
                cwd=str(project_root),
            )
