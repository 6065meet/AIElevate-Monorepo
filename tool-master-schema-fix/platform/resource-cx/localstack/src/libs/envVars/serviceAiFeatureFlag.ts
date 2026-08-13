import { match } from 'ts-pattern'
import { getPresetEnvOverride } from '@/src/libs/envVars/helpers'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for service-ai-feature-flag.
 */
export async function getServiceAiFeatureFlagEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiFeatureFlag'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const launchDarklyKey = getPresetEnvOverride(
        preset_.envVars,
        'LAUNCHDARKLY_SDK_KEY'
      )
      const defaultFlagFallbacks = getPresetEnvOverride(
        preset_.envVars,
        'DEFAULT_FLAG_FALLBACKS'
      )

      return {
        PORT: extractPort(preset_.url),
        DEBUG_PORT: preset_.debugPort,
        SERVICE_NAME: 'service-ai-feature-flag',
        // Feature flag contexts should target the selected platform environment
        // when a real LaunchDarkly key is used; local fallback presets override
        // the SDK key to keep evaluation offline.
        AILEVATE_CUSTOMER_ENVIRONMENT: preset.platformEnvironment,
        LAUNCHDARKLY_SDK_KEY:
          launchDarklyKey ?? (await kube.getLaunchDarklyKeySecret()),
        DEFAULT_FLAG_FALLBACKS: defaultFlagFallbacks ?? '{}'
      }
    })
    .exhaustive()
}
