import { match } from 'ts-pattern'
import {
  getPresetEnvOverride,
  omitBlankEnvVars
} from '@/src/libs/envVars/helpers'
import { resolveOpenAiRuntimeEnvVars } from '@/src/libs/envVars/openAi'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { _getTruepayCsvFilesVolumePath } from '@/src/utils/paths'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-workflow based on the preset configuration.
 */
export async function serviceAiWorkflowEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiWorkflow'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const launchDarklyKey = getPresetEnvOverride(
        preset_.envVars,
        'LAUNCHDARKLY_SDK_KEY'
      )
      const llmPreset = preset.getValue('serviceAiLlm')

      return {
        PORT: extractPort(preset_.url),
        DEBUG_PORT: preset_.debugPort,
        DEBUG: 'false',
        ...omitBlankEnvVars({
          DATA_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiData')),
          FEATURE_FLAG_SERVICE_URL: preset.getUrl(
            preset.getValue('serviceAiFeatureFlag')
          ),
          LLM_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiLlm')),
          CLAIM_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiClaim'))
        }),
        LAUNCHDARKLY_SDK_KEY:
          launchDarklyKey ?? (await kube.getLaunchDarklyKeySecret()),
        ...(await resolveOpenAiRuntimeEnvVars({
          preset,
          kube,
          envVars: preset_.envVars,
          fallbackEnvVars:
            llmPreset.enabled === 'local' ? llmPreset.envVars : undefined
        })),
        CSV_FILES_VOLUME_PATH: _getTruepayCsvFilesVolumePath()
      }
    })
    .exhaustive()
}
