"""Tests for email service."""

from unittest.mock import MagicMock, Mock, patch

import pytest

from app.services.email_service import EmailService


@pytest.fixture
def email_service():
    """Create EmailService instance with mocked SendGrid client."""
    with patch("app.services.email_service.SendGridAPIClient"):
        service = EmailService()
        service.client = MagicMock()
        return service


@pytest.fixture
def tenant_data():
    """Sample tenant data for testing."""
    return {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "name": "Test Tenant",
        "platform_id": "test-platform-123",
        "environment": "development",
        "tenant_type": "standard",
    }


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_success(email_service, tenant_data):
    """Test successful tenant creation notification."""
    # Mock successful response
    mock_response = Mock()
    mock_response.status_code = 202
    email_service.client.send.return_value = mock_response
    
    result = await email_service.send_tenant_creation_notification(tenant_data)
    
    assert result is True
    email_service.client.send.assert_called_once()


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_200_response(
    email_service, tenant_data
):
    """Test tenant creation notification with 200 status code."""
    mock_response = Mock()
    mock_response.status_code = 200
    email_service.client.send.return_value = mock_response
    
    result = await email_service.send_tenant_creation_notification(tenant_data)
    
    assert result is True


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_201_response(
    email_service, tenant_data
):
    """Test tenant creation notification with 201 status code."""
    mock_response = Mock()
    mock_response.status_code = 201
    email_service.client.send.return_value = mock_response
    
    result = await email_service.send_tenant_creation_notification(tenant_data)
    
    assert result is True


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_failure(email_service, tenant_data):
    """Test failed tenant creation notification."""
    mock_response = Mock()
    mock_response.status_code = 400
    email_service.client.send.return_value = mock_response
    
    result = await email_service.send_tenant_creation_notification(tenant_data)
    
    assert result is False


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_exception(email_service, tenant_data):
    """Test tenant creation notification with exception."""
    email_service.client.send.side_effect = Exception("SendGrid error")
    
    result = await email_service.send_tenant_creation_notification(tenant_data)
    
    assert result is False


@pytest.mark.asyncio
async def test_send_tenant_creation_notification_missing_fields():
    """Test tenant creation notification with missing fields."""
    with patch("app.services.email_service.SendGridAPIClient"):
        service = EmailService()
        service.client = MagicMock()
        mock_response = Mock()
        mock_response.status_code = 202
        service.client.send.return_value = mock_response
        
        # Minimal tenant data
        tenant_data = {"id": "test-id"}
        
        result = await service.send_tenant_creation_notification(tenant_data)
        
        # Should still succeed with default "Unknown" values
        assert result is True


@pytest.mark.asyncio
async def test_send_tenant_status_change_notification_success(
    email_service, tenant_data
):
    """Test successful tenant status change notification."""
    mock_response = Mock()
    mock_response.status_code = 202
    email_service.client.send.return_value = mock_response
    
    result = await email_service.send_tenant_status_change_notification(
        tenant_data, "pending", "active"
    )
    
    assert result is True
    email_service.client.send.assert_called_once()


@pytest.mark.asyncio
async def test_send_tenant_status_change_notification_failure(
    email_service, tenant_data
):
    """Test failed tenant status change notification."""
    mock_response = Mock()
    mock_response.status_code = 500
    email_service.client.send.return_value = mock_response
    
    result = await email_service.send_tenant_status_change_notification(
        tenant_data, "pending", "active"
    )
    
    assert result is False


@pytest.mark.asyncio
async def test_send_tenant_status_change_notification_exception(
    email_service, tenant_data
):
    """Test tenant status change notification with exception."""
    email_service.client.send.side_effect = Exception("Network error")
    
    result = await email_service.send_tenant_status_change_notification(
        tenant_data, "pending", "active"
    )
    
    assert result is False


@pytest.mark.asyncio
async def test_email_service_initialization():
    """Test EmailService initialization."""
    with patch("app.services.email_service.SendGridAPIClient") as mock_client:
        service = EmailService()
        
        mock_client.assert_called_once()
        assert service.from_email is not None
        assert service.sre_team_email is not None


@pytest.mark.asyncio
async def test_send_tenant_creation_email_content(email_service, tenant_data):
    """Test that email content includes tenant information."""
    mock_response = Mock()
    mock_response.status_code = 202
    email_service.client.send.return_value = mock_response
    
    await email_service.send_tenant_creation_notification(tenant_data)
    
    # Verify send was called with proper arguments
    call_args = email_service.client.send.call_args
    mail_obj = call_args[0][0]
    
    # Check subject contains tenant name
    assert tenant_data["name"] in mail_obj.subject.get()


@pytest.mark.asyncio
async def test_send_tenant_status_change_email_content(email_service, tenant_data):
    """Test that status change email content includes tenant information."""
    mock_response = Mock()
    mock_response.status_code = 202
    email_service.client.send.return_value = mock_response
    
    await email_service.send_tenant_status_change_notification(
        tenant_data, "pending", "active"
    )
    
    # Verify send was called
    call_args = email_service.client.send.call_args
    mail_obj = call_args[0][0]
    
    # Check subject contains tenant name and status transition
    subject = mail_obj.subject.get()
    assert tenant_data["name"] in subject
    assert "pending" in subject.lower() or "active" in subject.lower()


def test_email_service_from_email_configured():
    """Test that from_email is properly configured."""
    with patch("app.services.email_service.SendGridAPIClient"):
        service = EmailService()
        assert service.from_email is not None
        assert "@" in service.from_email


def test_email_service_sre_team_email_configured():
    """Test that SRE team email is properly configured."""
    with patch("app.services.email_service.SendGridAPIClient"):
        service = EmailService()
        assert service.sre_team_email is not None
        assert "@" in service.sre_team_email
