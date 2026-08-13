"""Email service using SendGrid for tenant workflow notifications."""

from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader
from library_ai_logging import setup_logging
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail

from app.core.config import settings

logger = setup_logging(settings.service_name)

# Setup Jinja2 environment for email templates
TEMPLATES_DIR = Path(__file__).parent.parent / "templates" / "email"
jinja_env = Environment(loader=FileSystemLoader(TEMPLATES_DIR), autoescape=True)


class EmailService:
    """Service for sending emails via SendGrid."""

    def __init__(self):
        """Initialize SendGrid client."""
        self.client = SendGridAPIClient(settings.sendgrid_api_key)
        self.from_email = settings.from_email
        self.sre_team_email = settings.sre_team_email

    async def send_tenant_creation_notification(
        self, tenant_data: dict[str, Any]
    ) -> bool:
        """Send notification email to SRE team when a new tenant is created.

        Args:
            tenant_data: Dictionary containing tenant information

        Returns:
            True if email sent successfully, False otherwise

        """
        tenant_id = tenant_data.get("id", "Unknown")
        tenant_name = tenant_data.get("name", "Unknown")
        platform_id = tenant_data.get("platform_id", "Unknown")
        environment = tenant_data.get("environment", "Unknown")
        tenant_type = tenant_data.get("tenant_type", "Unknown")

        # Render email template
        template = jinja_env.get_template("tenant_creation.html")
        html_content = template.render(
            tenant_id=tenant_id,
            tenant_name=tenant_name,
            platform_id=platform_id,
            environment=environment,
            tenant_type=tenant_type,
        )

        subject = f"[Virgo] New Tenant Created: {tenant_name}"

        message = Mail(
            from_email=self.from_email,
            to_emails=self.sre_team_email,
            subject=subject,
            html_content=html_content,
        )

        try:
            response = self.client.send(message)
            logger.info(
                f"Tenant creation notification sent to {self.sre_team_email}",
                extra={
                    "tenant_id": tenant_id,
                    "status_code": response.status_code,
                },
            )
            return response.status_code in [200, 201, 202]
        except Exception as e:
            logger.error(
                f"Failed to send tenant creation notification: {str(e)}",
                extra={"tenant_id": tenant_id},
            )
            return False

    async def send_tenant_status_change_notification(
        self, tenant_data: dict[str, Any], old_status: str, new_status: str
    ) -> bool:
        """Send notification when tenant status changes.

        Args:
            tenant_data: Dictionary containing tenant information
            old_status: Previous tenant status
            new_status: New tenant status

        Returns:
            True if email sent successfully, False otherwise

        """
        tenant_id = tenant_data.get("id", "Unknown")
        tenant_name = tenant_data.get("name", "Unknown")
        platform_id = tenant_data.get("platform_id", "Unknown")
        environment = tenant_data.get("environment", "Unknown")

        # Render email template
        template = jinja_env.get_template("tenant_status_change.html")
        html_content = template.render(
            tenant_id=tenant_id,
            tenant_name=tenant_name,
            platform_id=platform_id,
            environment=environment,
            old_status=old_status,
            new_status=new_status,
        )

        subject = (
            f"[Virgo] Tenant Status Change: {tenant_name} "
            f"({old_status} → {new_status})"
        )

        message = Mail(
            from_email=self.from_email,
            to_emails=self.sre_team_email,
            subject=subject,
            html_content=html_content,
        )

        try:
            response = self.client.send(message)
            logger.info(
                f"Tenant status change notification sent to {self.sre_team_email}",
                extra={
                    "tenant_id": tenant_id,
                    "old_status": old_status,
                    "new_status": new_status,
                    "status_code": response.status_code,
                },
            )
            return response.status_code in [200, 201, 202]
        except Exception as e:
            logger.error(
                f"Failed to send tenant status notification: {str(e)}",
                extra={"tenant_id": tenant_id},
            )
            return False


# Global email service instance
email_service = EmailService()


def get_email_service() -> EmailService:
    """FastAPI dependency for getting EmailService instance.

    Returns:
        Configured EmailService instance

    """
    return email_service
