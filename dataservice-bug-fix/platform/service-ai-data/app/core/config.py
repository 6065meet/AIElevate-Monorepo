"""Configuration settings for the service-ai-data application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the service-ai-data application."""

    # Path to bootstrap seed files
    # (can be defined in .env for a custom bootstrap data directory - Used for testing)
    BOOTSTRAP_SEED_DIR: str = ""

    # Key Vault configuration
    AKV_VAULT_NAME: str = "vault-name"

    # LaunchDarkly configuration
    LAUNCHDARKLY_SDK_KEY: str = "your-launchdarkly-sdk-key"
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"

    # Seed data that will be inserted intead of upserted
    INSERT_ONLY_INDICES: list[str] = [
        "authentication_configurations",
        "onboarding_steps",
    ]

    # Overrides for local development, replacing the KV-stored config
    USE_LOCAL_CONFIG: bool = True
    LOCAL_ADMIN_EMAIL: str = "sa@ailevate.com"
    LOCAL_ES_CA_CERTS: str = "-----BEGIN CERTIFICATE----- MIIDQjCCAiqgAwIBAgIRAJBlL2gGNVwetdtNYcrTg1EwDQYJKoZIhvcNAQELBQAw KzERMA8GA1UECxMIcGxhdGZvcm0xFjAUBgNVBAMTDXBsYXRmb3JtLWh0dHAwHhcNMjUxMDA3MTM1OTQwWhcNMjYxMDA3MTQwOTQwWjArMREwDwYDVQQLEwhwbGF0Zm9ybTEWMBQGA1UEAxMNcGxhdGZvcm0taHR0cDCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBAKTjr9f/Y06aeWGjD6zSQMHlpiALIKmE9YUE7d3mumA8KrxWRY08NVcEwcoKili3kxbWFXMDUwnpj5aNz2jagkOojmhV5FHN0ANKDV1H7ShrV1hZIgLl4YZhodZ9CIgJqC7u4kN6v9GFn8nVAXoNHlRf0731giSpnclDl6CZGd8CgUl2V1cZ6hKtCfXwi9ELCE8aSK2wQ86cfCi7gQgMA1XXzrQ+8nj+j3Mo5bspfI4ZW5yQJ+wZY3cnEU/qzcvGnR8VJX4+Db+2OWbR5Qc7vp6SVe4QQxDRqgjprxtAFOPVVd/y2CjcxUVvYk+Z0xjF2Ce205bVVL6BfT1MLSlozIkCAwEAAaNhMF8wDgYDVR0PAQH/BAQDAgKEMB0GA1UdJQQWMBQGCCsGAQUFBwMBBggrBgEFBQcDAjAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBQacTtUY1KbiwMYcd/H08i//eLXMjANBgkqhkiG9w0BAQsFAAOCAQEAVCw0XCV+UBFRaetRRKpkBwofxc9cUcOG3lo4ZNPIWxfoNKwQsyOKIhdr4EeIQhwRxk73lTGZnSgmSN6clxpvZzQ0tLQE55rnaszUQtEhZX6l/RT4jIXhPtiZHY7gsxpRnLD0BhZ6jfIFYCyZkw5AQGyqfocSPwfWwJ3ebJMcYyGlQ/BrmUPoQc+FcqyXYiYpId02G+GpmONy8JDJC0elPRpJd8vQ40PIfps9DJtwKIPC3Adl6wzRRr+UE1TRToNruUhqshWwubKR4DpQIBJG72qqOMN38KOhmssdrLcMqh3KKCGA3nLlIGxL5jZMvKG84vhNSy+KuPj3vp6ffpwDtA== -----END CERTIFICATE-----"

    class Config:
        """Configuration for Pydantic settings."""

        env_file = ".env"


settings = Settings()
