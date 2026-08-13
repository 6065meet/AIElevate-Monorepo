/**
 * Preset `envVars` that keep `service-ai-feature-flag` evaluation offline.
 *
 * An empty SDK key stops the env var builder reaching out to kube for the real
 * LaunchDarkly secret, which makes the facade fall back to each caller's
 * supplied default. Presets that want a specific local value should override
 * `DEFAULT_FLAG_FALLBACKS` with a JSON object of flag key to value.
 */
export const localFeatureFlagEnvVars = {
  LAUNCHDARKLY_SDK_KEY: '',
  DEFAULT_FLAG_FALLBACKS: '{}'
}
