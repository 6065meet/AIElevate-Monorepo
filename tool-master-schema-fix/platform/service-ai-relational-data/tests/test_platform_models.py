"""Tests for Zone 2 platform domain models."""

import uuid
from datetime import datetime, timezone

from app.models.domain.platform import Connection, Organization, OrganizationConnection


def test_organization_status_initially_none():
    """Organization status is absent until connection tests update it."""
    organization = Organization(name="Org", notes=True)

    assert organization.status is None
    assert organization.notes is True


def test_connection_manager_fields_can_be_set():
    """Connection model includes connection-manager persistence fields."""
    now = datetime.now(timezone.utc)
    connection = Connection(
        name="Conn",
        type="sql",
        frequency="daily",
        time="03:00:00",
        config={"type": "sql"},
        error=None,
        last_processed_at=now,
        last_workflow_run_id="workflow-1",
    )

    assert connection.frequency == "daily"
    assert connection.time == "03:00:00"
    assert connection.error is None
    assert connection.last_processed_at == now
    assert connection.last_workflow_run_id == "workflow-1"


def test_organization_connection_unique_constraint_present():
    """Bridge table declares uniqueness for organization/connection pairs."""
    constraints = {
        constraint.name for constraint in OrganizationConnection.__table__.constraints
    }

    assert "uq_organization_connection_org_connection" in constraints


def test_organization_connection_instantiation():
    """Bridge model accepts UUID foreign keys."""
    org_id = uuid.uuid4()
    connection_id = uuid.uuid4()
    bridge = OrganizationConnection(organization_id=org_id, connection_id=connection_id)

    assert bridge.organization_id == org_id
    assert bridge.connection_id == connection_id
