"""Dynamic CRUD service factory.

Automatically creates CRUD service instances for all entities by discovering
models from the generated SQLAlchemy and Pydantic model libraries.
"""

import importlib
import inspect
import logging
import re

from pydantic import BaseModel
from sqlalchemy.orm import DeclarativeBase

from app.services.base_crud import BaseCRUDService

logger = logging.getLogger(__name__)


def _pascal_to_snake(name: str) -> str:
    """Convert PascalCase (including acronyms) to snake_case.

    Examples:
        TenantSKU            -> tenant_sku
        BtgRequest           -> btg_request
        CustomerEnterprise   -> customer_enterprise
        Deploy2DevDeployment -> deploy2dev_deployment

    Digits are intentionally treated as part of their preceding token so that
    names like ``Deploy2Dev`` are kept intact (``deploy2dev``) instead of
    being split into ``deploy_2_dev``. This matches the JSON Schema filename
    convention used as the source of truth.

    """
    # Insert _ between a lowercase letter and an uppercase letter
    # (e.g. BtgRequest -> Btg_Request). Digits do not introduce a split.
    s = re.sub(r"([a-z])([A-Z])", r"\1_\2", name)
    # Insert _ between a run of uppercase letters and an uppercase+lowercase pair
    # (e.g. SKUName -> SKU_Name, avoids splitting acronyms letter-by-letter)
    s = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1_\2", s)
    return s.lower()


def _get_all_models_from_module(module_name: str) -> dict[str, type]:
    """Get all model classes from a module.

    Args:
        module_name: Name of the module to inspect

    Returns:
        Dictionary mapping class names to class objects

    """
    try:
        module = importlib.import_module(module_name)
    except ImportError:
        return {}

    models = {}
    for name, obj in inspect.getmembers(module, inspect.isclass):
        # Include classes that are from the same package (not just exact module)
        # This allows us to find models imported into __init__.py
        if obj.__module__.startswith(module_name):
            models[name] = obj

    return models


def _get_sqlalchemy_models() -> dict[str, type[DeclarativeBase]]:
    """Get all SQLAlchemy models from app.models.

    Returns:
        Dictionary mapping model names to SQLAlchemy model classes

    """
    try:
        # Import from app.models where models are properly defined
        from app.models import models as models_module

        models = {}
        for name, obj in inspect.getmembers(models_module, inspect.isclass):
            # Only include SQLAlchemy models (not BaseModel, etc.)
            if hasattr(obj, "__tablename__") and not name.startswith("_"):
                models[name] = obj

        logger.info(
            f"Discovered {len(models)} SQLAlchemy models: {list(models.keys())}"
        )
        return models
    except ImportError as e:
        logger.error(f"Failed to import SQLAlchemy models: {e}")
        return {}


def _get_pydantic_models() -> dict[str, dict[str, type[BaseModel]]]:
    """Get all Pydantic models from generated models.

    Returns:
        Dictionary mapping entity names to their Pydantic models.
        Each entity has models keyed by lowercase module name.

    """
    # Get the main __init__ to find all available entities
    try:
        import pydantic_generated_models

        entity_names = [
            name for name in dir(pydantic_generated_models) if not name.startswith("_")
        ]
    except ImportError:
        return {}

    pydantic_models = {}

    # For each entity, try to import its module
    for entity_name in entity_names:
        try:
            snake_case_name = _pascal_to_snake(entity_name)

            # Try snake_case module name first (most accurate), then simple lowercase
            models = {}
            for module_name in (snake_case_name, entity_name.lower()):
                full_module = f"pydantic_generated_models.{module_name}"
                models = _get_all_models_from_module(full_module)
                if models:
                    break

            if models:
                pydantic_models[entity_name] = models
        except (ImportError, AttributeError):
            continue

    return pydantic_models


class DynamicServiceFactory:
    """Factory for creating CRUD services dynamically."""

    def __init__(self):
        """Initialize the service factory."""
        self._services: dict[str, BaseCRUDService] = {}
        self._sqlalchemy_models = _get_sqlalchemy_models()
        self._pydantic_models = _get_pydantic_models()
        self._create_services()

    def _create_services(self) -> None:
        """Create CRUD service instances for all discovered models."""
        for model_name, sqlalchemy_model in self._sqlalchemy_models.items():
            # Find corresponding Pydantic model
            # Try exact match first (for models like User, Role, Team, Tenant)
            pydantic_models = self._pydantic_models.get(model_name, {})
            pydantic_model = pydantic_models.get(model_name)

            # If not found, try lowercase/snake_case key
            # (for models like CustomerEnterprise -> customer_enterprise)
            if not pydantic_model:
                snake_case_name = _pascal_to_snake(model_name)
                pydantic_models = self._pydantic_models.get(snake_case_name, {})
                pydantic_model = pydantic_models.get(model_name)

            if pydantic_model:
                # Create a service instance
                service = BaseCRUDService(
                    model=sqlalchemy_model,
                )
                self._services[model_name] = service
            else:
                logger.warning(
                    f"No Pydantic model found for SQLAlchemy model: {model_name}"
                )

    def get_service(self, entity_name: str) -> BaseCRUDService | None:
        """Get a CRUD service for an entity.

        Args:
            entity_name: Name of the entity (e.g., "User", "Role")

        Returns:
            CRUD service instance or None if not found

        """
        return self._services.get(entity_name)

    def get_all_services(self) -> dict[str, BaseCRUDService]:
        """Get all registered CRUD services.

        Returns:
            Dictionary mapping entity names to service instances

        """
        return self._services.copy()

    def get_sqlalchemy_model(self, entity_name: str) -> type[DeclarativeBase] | None:
        """Get SQLAlchemy model class for an entity.

        Args:
            entity_name: Name of the entity

        Returns:
            SQLAlchemy model class or None

        """
        return self._sqlalchemy_models.get(entity_name)

    def get_pydantic_model(self, entity_name: str) -> type[BaseModel] | None:
        """Get Pydantic model class for an entity.

        Args:
            entity_name: Name of the entity

        Returns:
            Pydantic model class or None

        """
        # Try exact match first (for models like User, Role, Team, Tenant)
        models = self._pydantic_models.get(entity_name, {})
        pydantic_model = models.get(entity_name)

        # If not found, try lowercase/snake_case key
        if not pydantic_model:
            snake_case_name = _pascal_to_snake(entity_name)
            models = self._pydantic_models.get(snake_case_name, {})
            pydantic_model = models.get(entity_name)

        return pydantic_model


# Singleton instance
service_factory = DynamicServiceFactory()
