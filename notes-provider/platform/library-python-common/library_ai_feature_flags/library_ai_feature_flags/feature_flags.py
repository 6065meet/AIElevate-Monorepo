"""Feature flag service for LaunchDarkly integration.
A generic, reusable library for any Python service.
"""

from ldclient import LDClient, Config, Context
from typing import Any, Optional, Dict
from library_ai_logging.logging_config import setup_logging

logger = setup_logging("library-ai-feature-flags")


class FeatureFlagService:
    """Generic feature flag service for any Python service."""
    
    def __init__(self, sdk_key: Optional[str] = None, environment: str = "dev-env"):
        """Initialize for any service.
        
        Args:
            sdk_key: LaunchDarkly SDK key (provided by the service)
            environment: Environment name (provided by the service)
        """
        self._client = None
        self._sdk_key = sdk_key
        self._environment = environment
        self._initialize_client()
    
    def _initialize_client(self):
        """Initialize LaunchDarkly client."""
        if self._sdk_key:
            config = Config(sdk_key=self._sdk_key)
            self._client = LDClient(config=config)
            logger.info(f"LaunchDarkly client initialized for environment: {self._environment}")
        else:
            logger.warning("LaunchDarkly SDK key not found, using default values for all flags")
    
    def is_enabled(self, flag_key: str, default: bool = False, **context_attributes) -> bool:
        """Check if a feature flag is enabled.
        
        Args:
            flag_key: The feature flag key to evaluate
            default: Default value if LaunchDarkly is unavailable
            **context_attributes: Context attributes (service_name, environment, etc.)
            
        Returns:
            bool: True if enabled, False otherwise
        """
        if not self._client:
            logger.warning(f"LaunchDarkly client not available, using default for '{flag_key}': {default}")
            return default
        
        try:
            # Service MUST provide context attributes including 'service_name'
            service_name = context_attributes.get('service_name', 'unknown-service')
            
            context_builder = Context.builder(service_name) \
                .kind("service") \
                .name(service_name) \
                .set("environment", self._environment)
            
            # Add any additional context attributes
            for key, value in context_attributes.items():
                if key != 'service_name':  # service_name is already used as the key
                    context_builder.set(key, value)
            
            context = context_builder.build()
            
            flag_value = self._client.variation(flag_key, context, default)
            logger.info(f"Feature flag '{flag_key}' evaluated to: {flag_value} for service: {service_name}")
            return flag_value
        except Exception as e:
            logger.error(f"Error evaluating feature flag '{flag_key}': {str(e)}")
            return default
    
    def get_variation_detail(self, flag_key: str, default: Any = None, **context_attributes) -> Dict[str, Any]:
        """Get detailed flag evaluation.
        
        Args:
            flag_key: The feature flag key to evaluate
            default: Default value if LaunchDarkly is unavailable
            **context_attributes: Context attributes (service_name, environment, etc.)
            
        Returns:
            dict: Detailed evaluation result
        """
        if not self._client:
            logger.warning(f"LaunchDarkly client not available, using default for '{flag_key}': {default}")
            return {"value": default, "reason": {"kind": "ERROR"}}
        
        try:
            # Service MUST provide context attributes including 'service_name'
            service_name = context_attributes.get('service_name', 'unknown-service')
            
            context_builder = Context.builder(service_name) \
                .kind("service") \
                .name(service_name) \
                .set("environment", self._environment)
            
            # Add any additional context attributes
            for key, value in context_attributes.items():
                if key != 'service_name':
                    context_builder.set(key, value)
            
            context = context_builder.build()
            
            detail = self._client.variation_detail(flag_key, context, default)
            logger.info(f"Feature flag '{flag_key}' variation: {detail.value} for service: {service_name}")
            return {
                "value": detail.value,
                "variation_index": detail.variation_index,
                "reason": detail.reason
            }
        except Exception as e:
            logger.error(f"Error getting variation for feature flag '{flag_key}': {str(e)}")
            return {"value": default, "reason": {"kind": "ERROR", "error": str(e)}}
    
    def close(self):
        """Close the LaunchDarkly client connection."""
        if self._client:
            self._client.close()
            logger.info("LaunchDarkly client closed")

    @property
    def is_initialized(self) -> bool:
        """Check if the LaunchDarkly client is initialized."""
        return self._client is not None
    
    @property
    def environment(self) -> str:
        """Get the current environment."""
        return self._environment