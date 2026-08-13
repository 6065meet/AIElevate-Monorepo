"""Application configuration using Pydantic settings."""

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Service Configuration
    service_name: str = Field(
        default="service-sre-virgo-api", description="Service name"
    )
    environment: str = Field(default="local", description="Environment name")
    log_level: str = Field(default="INFO", description="Logging level")

    # Virgo Data Service
    virgo_data_service_url: str = Field(
        default="http://localhost:8000",
        description="Base URL for Virgo Data Service",
    )

    # Azure APIM DNS Check
    azure_dns_apim_base_url: str = Field(
        default="https://ailevate-sre-apim.azure-api.net/virgo",
        description="Azure APIM base URL for DNS checks",
    )
    azure_dns_apim_subscription_key: str = Field(
        default="your_apim_subscription_key",
        description="Azure APIM subscription key for DNS availability API",
    )

    # Authentication - EntraID / OpenID
    entra_tenant_id: str = Field(
        default="your_tenant_id", description="Microsoft Entra tenant ID"
    )
    entra_client_id: str = Field(
        default="your_client_id", description="Microsoft Entra client ID"
    )
    entra_client_secret: str = Field(
        default="your_client_secret", description="Microsoft Entra client secret"
    )
    entra_redirect_url: str = Field(
        default="http://localhost:8080/auth/callback",
        description="OAuth callback URL",
    )
    entra_allow_http_redirect: bool = Field(
        default=False,
        description=(
            "Allow HTTP redirect for local development (disables secure cookie flag)"
        ),
    )

    # Session Configuration
    session_secret: str = Field(
        default="your_session_secret_key_change_in_production",
        description="Secret key for session encryption",
    )
    session_folder: str = Field(
        default="./sessions", description="Folder to store session files"
    )

    # API Keys
    virgo_api_keys: str = Field(
        default="dev-key-1,dev-key-2", description="Comma-separated API keys"
    )
    super_admin_api_key: str = Field(
        default="super-admin-dev-key", description="Super admin API key"
    )

    # Email Configuration (SendGrid)
    sendgrid_api_key: str = Field(
        default="your_sendgrid_api_key", description="SendGrid API key"
    )
    sre_team_email: str = Field(
        default="eng-sre@ailevate.com", description="SRE team notification email"
    )
    from_email: str = Field(
        default="noreply@ailevate.com", description="Email sender address"
    )

    # Slack Configuration
    slack_bot_token: str = Field(
        default="your_slack_bot_token",
        description="Slack Bot Token (xoxb-...) for sending notifications",
    )
    slack_enabled: bool = Field(
        default=False,
        description=(
            "Enable Slack notifications (false by default for envs without Slack)"
        ),
    )
    sre_team_notify_slack_channel: str = Field(
        default="sre-notifications",
        description="Slack channel name for SRE team tenant creation notifications",
    )

    # OpenTelemetry Configuration
    otel_service_name: str = Field(
        default="service-sre-virgo-api", description="OpenTelemetry service name"
    )
    otel_exporter_otlp_endpoint: str = Field(
        default="", description="OpenTelemetry OTLP endpoint"
    )

    # Frontend Configuration
    client_webapp_redirect_url: str = Field(
        default="http://localhost:5173", description="Frontend redirect URL after auth"
    )
    cors_origins: str = Field(
        default="http://localhost:5173",
        description="Comma-separated list of allowed CORS origins",
    )

    # Development Configuration
    disable_auth: bool = Field(
        default=False, description="Disable authentication for development"
    )

    # Deploy2Dev Configuration
    deploy2dev_logic_app_url: str = Field(
        default="",
        description=(
            "Azure Logic App HTTP-trigger URL used to kick off Deploy2Dev pipeline runs"
        ),
    )
    github_token_read_pr_token: str = Field(
        default="",
        description=(
            "GitHub token (Bearer) for reading PRs and ci.yaml in the platform repo"
        ),
    )
    azdo_read_pipeline_exec: str = Field(
        default="",
        description="Azure DevOps PAT used to look up pipeline definitions and builds",
    )
    deploy2dev_azdo_org: str = Field(
        default="ailevate",
        description="Azure DevOps organization for Deploy2Dev",
        validation_alias="AZDO_ORG",
    )
    deploy2dev_azdo_project: str = Field(
        default="Platform",
        description="Azure DevOps project for Deploy2Dev",
        validation_alias="AZDO_PROJECT",
    )
    deploy2dev_allowed_platform_id: str = Field(
        default="ailevate-dev",
        description="Only tenants with this platform_id may use the Deploy2Dev tool",
    )
    deploy2dev_slack_channel: str = Field(
        default="deploy2dev-notifications",
        description="Slack channel for Deploy2Dev orchestration notifications",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse CORS origins from comma-separated string."""
        return [
            origin.strip() for origin in self.cors_origins.split(",") if origin.strip()
        ]

    @property
    def api_keys_list(self) -> list[str]:
        """Parse API keys from comma-separated string."""
        return [key.strip() for key in self.virgo_api_keys.split(",") if key.strip()]


settings = Settings()
