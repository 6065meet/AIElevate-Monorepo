"""Client for communicating with Virgo Data Service."""

from typing import Any
from uuid import UUID

from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging(settings.service_name)


class VirgoDataClient:
    """Client for interacting with service-sre-virgo-data API."""

    def __init__(self, base_url: str | None = None):
        """Initialize the Virgo Data Client.

        Args:
            base_url: Base URL for the Virgo Data Service.
                     Defaults to settings.virgo_data_service_url.

        """
        self.base_url = base_url or settings.virgo_data_service_url
        self.client = APIClient(
            base_url=self.base_url,
        )
        logger.info(f"VirgoDataClient initialized with base_url: {self.base_url}")

    def _pluralize(self, entity_type: str) -> str:
        """Convert entity type to plural form.

        Matches the pluralization logic in service-sre-virgo-data.

        Args:
            entity_type: Entity type identifier
                (e.g., 'user', 'team', 'customer_contact')

        Returns:
            Pluralized entity type (e.g., 'users', 'teams', 'customercontacts')

        """
        # Remove underscores for compound names (customer_contact -> customercontact)
        entity_type = entity_type.replace("_", "").lower()

        # Apply pluralization rules
        if entity_type.endswith("y"):
            # company -> companies, category -> categories
            return entity_type[:-1] + "ies"
        elif entity_type.endswith("s"):
            # status -> statuses
            return entity_type + "es"
        else:
            # user -> users, role -> roles
            return entity_type + "s"

    async def create_entity(
        self, entity_type: str, entity_data: dict[str, Any]
    ) -> dict[str, Any]:
        """Create a new entity in the data service.

        Args:
            entity_type: Type of entity (e.g., 'user', 'team', 'role')
            entity_data: Entity data to create

        Returns:
            Created entity data

        """
        entity_path = self._pluralize(entity_type)
        endpoint = f"/api/v1/{entity_path}"
        logger.debug("Creating entity", entity_type=entity_type, endpoint=endpoint)

        try:
            response = await self.client.post(endpoint, data=entity_data)
            result = response.json()
            logger.debug(
                "Successfully created entity",
                entity_type=entity_type,
                endpoint=endpoint,
            )
            return result
        except Exception as e:
            logger.error(
                "Failed to create entity",
                entity_type=entity_type,
                entity_path=entity_path,
                endpoint=endpoint,
                base_url=self.base_url,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def get_entity(self, entity_type: str, entity_id: UUID) -> dict[str, Any]:
        """Get a single entity by ID.

        Args:
            entity_type: Type of entity
            entity_id: UUID of the entity

        Returns:
            Entity data

        """
        entity_path = self._pluralize(entity_type)
        endpoint = f"/api/v1/{entity_path}/{entity_id}"
        logger.debug(
            "Getting entity",
            entity_type=entity_type,
            entity_id=entity_id,
            endpoint=endpoint,
        )

        try:
            response = await self.client.get(endpoint)
            result = response.json()
            logger.debug(
                "Successfully retrieved entity",
                entity_type=entity_type,
                entity_id=entity_id,
            )
            return result
        except Exception as e:
            logger.error(
                "Failed to get entity",
                entity_type=entity_type,
                entity_id=entity_id,
                entity_path=entity_path,
                endpoint=endpoint,
                base_url=self.base_url,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def list_entities(
        self,
        entity_type: str,
        page: int = 1,
        page_size: int = 50,
        sort_by: str | None = None,
        sort_order: str = "asc",
        filters: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """List entities with pagination, sorting, and filtering.

        Args:
            entity_type: Type of entity
            page: Page number (1-indexed)
            page_size: Number of items per page
            sort_by: Field name(s) to sort by (comma-separated for multiple)
            sort_order: Sort order(s) - 'asc' or 'desc' (comma-separated)
            filters: Optional filters in format field=operator:value

        Returns:
            Paginated list of entities with items, total, page, and page_size

        """
        entity_path = self._pluralize(entity_type)
        endpoint = f"/api/v1/{entity_path}"

        params = {"page": page, "page_size": page_size}
        if sort_by:
            params["sort_by"] = sort_by
            params["sort_order"] = sort_order
        if filters:
            params.update(filters)

        logger.debug(
            "Listing entities",
            entity_type=entity_type,
            endpoint=endpoint,
            params=params,
        )

        try:
            response = await self.client.get(endpoint, params=params)
            result = response.json()

            logger.debug(
                "Successfully listed entities",
                entity_type=entity_type,
                endpoint=endpoint,
                result_type=type(result).__name__,
                result_keys=list(result.keys()) if isinstance(result, dict) else None,
            )
            return result
        except Exception as e:
            logger.error(
                "Failed to list entities",
                entity_type=entity_type,
                entity_path=entity_path,
                endpoint=endpoint,
                base_url=self.base_url,
                params=params,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def update_entity(
        self, entity_type: str, entity_id: UUID, entity_data: dict[str, Any]
    ) -> dict[str, Any]:
        """Update an entity.

        Args:
            entity_type: Type of entity
            entity_id: UUID of the entity
            entity_data: Updated entity data

        Returns:
            Updated entity data

        """
        entity_path = self._pluralize(entity_type)
        endpoint = f"/api/v1/{entity_path}/{entity_id}"
        logger.debug(
            "Updating entity",
            entity_type=entity_type,
            entity_id=entity_id,
            endpoint=endpoint,
        )

        try:
            response = await self.client.put(endpoint, data=entity_data)
            result = response.json()
            logger.debug(
                "Successfully updated entity",
                entity_type=entity_type,
                entity_id=entity_id,
            )
            return result
        except Exception as e:
            logger.error(
                "Failed to update entity",
                entity_type=entity_type,
                entity_id=entity_id,
                entity_path=entity_path,
                endpoint=endpoint,
                base_url=self.base_url,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def patch_entity(
        self, entity_type: str, entity_id: UUID, entity_data: dict[str, Any]
    ) -> dict[str, Any]:
        """Patch entity with partial data.

        Only the fields provided in entity_data will be updated.

        Args:
            entity_type: Type of entity
            entity_id: UUID of the entity
            entity_data: Partial entity data to update

        Returns:
            Updated entity data

        """
        entity_path = self._pluralize(entity_type)
        endpoint = f"/api/v1/{entity_path}/{entity_id}"
        logger.debug(
            "Patching entity",
            entity_type=entity_type,
            entity_id=entity_id,
            endpoint=endpoint,
        )

        try:
            response = await self.client.patch(endpoint, data=entity_data)
            result = response.json()
            logger.debug(
                "Successfully patched entity",
                entity_type=entity_type,
                entity_id=entity_id,
            )
            return result
        except Exception as e:
            logger.error(
                "Failed to patch entity",
                entity_type=entity_type,
                entity_id=entity_id,
                entity_path=entity_path,
                endpoint=endpoint,
                base_url=self.base_url,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def delete_entity(self, entity_type: str, entity_id: UUID) -> bool:
        """Delete an entity.

        Args:
            entity_type: Type of entity
            entity_id: UUID of the entity

        Returns:
            True if deletion was successful, False if entity not found

        """
        entity_path = self._pluralize(entity_type)
        endpoint = f"/api/v1/{entity_path}/{entity_id}"
        logger.debug(
            "Deleting entity",
            entity_type=entity_type,
            entity_id=entity_id,
            endpoint=endpoint,
        )

        try:
            response = await self.client.delete(endpoint)
            # Delete may return empty response with 204 status
            if response.status_code == 204:
                return True
            result = response.json()
            logger.debug(
                "Successfully deleted entity",
                entity_type=entity_type,
                entity_id=entity_id,
            )
            # Return True if deletion was successful
            return result.get("success", True)
        except Exception as e:
            logger.error(
                "Failed to delete entity",
                entity_type=entity_type,
                entity_id=entity_id,
                entity_path=entity_path,
                endpoint=endpoint,
                base_url=self.base_url,
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def delete_team_membership(self, team_id: UUID, user_id: UUID) -> bool:
        """Delete a team membership by composite primary key.

        Args:
            team_id: UUID of the team.
            user_id: UUID of the user.

        Returns:
            True if deleted successfully, False if not found.

        """
        endpoint = (
            f"/api/v1/team_has_users/membership" f"?team_id={team_id}&user_id={user_id}"
        )
        logger.debug(
            "Deleting team membership",
            team_id=str(team_id),
            user_id=str(user_id),
        )
        try:
            response = await self.client.delete(endpoint)
            return response.status_code != 404
        except Exception as e:
            logger.error(
                "Failed to delete team membership",
                team_id=str(team_id),
                user_id=str(user_id),
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def delete_team_role_assignment(self, team_id: UUID, role_id: UUID) -> bool:
        """Delete a team role assignment by composite primary key.

        Args:
            team_id: UUID of the team.
            role_id: UUID of the role.

        Returns:
            True if deleted successfully, False if not found.

        """
        endpoint = (
            f"/api/v1/team_has_roles/assignment" f"?team_id={team_id}&role_id={role_id}"
        )
        logger.debug(
            "Deleting team role assignment",
            team_id=str(team_id),
            role_id=str(role_id),
        )
        try:
            response = await self.client.delete(endpoint)
            return response.status_code != 404
        except Exception as e:
            logger.error(
                "Failed to delete team role assignment",
                team_id=str(team_id),
                role_id=str(role_id),
                error_type=type(e).__name__,
                error_message=str(e),
                exc_info=True,
            )
            raise

    async def acquire_advisory_lock(self, lock_id: int) -> bool:
        """Attempt to acquire a distributed advisory lock via virgo-data.

        Args:
            lock_id: Integer advisory lock identifier.

        Returns:
            True if the lock was acquired, False if already held.

        """
        endpoint = f"/api/v1/locks/{lock_id}/acquire"
        logger.debug("Acquiring advisory lock", lock_id=lock_id, endpoint=endpoint)
        response = await self.client.post(endpoint)
        return response.json().get("acquired", False)

    async def release_advisory_lock(self, lock_id: int) -> bool:
        """Release a previously acquired advisory lock via virgo-data.

        Args:
            lock_id: Integer advisory lock identifier.

        Returns:
            True if the lock was held and released, False if not held.

        """
        endpoint = f"/api/v1/locks/{lock_id}/release"
        logger.debug("Releasing advisory lock", lock_id=lock_id, endpoint=endpoint)
        response = await self.client.delete(endpoint)
        return response.json().get("released", False)

    async def health_check(self) -> dict[str, Any]:
        """Check health of the Virgo Data Service.

        Returns:
            Health status

        """
        response = await self.client.get("/health")
        return response.json()


# Global client instance
virgo_data_client = VirgoDataClient()


def get_virgo_data_client() -> VirgoDataClient:
    """FastAPI dependency for getting VirgoDataClient instance.

    Returns:
        Configured VirgoDataClient instance

    """
    return virgo_data_client
