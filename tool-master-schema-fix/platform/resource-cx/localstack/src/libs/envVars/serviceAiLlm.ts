import { match } from 'ts-pattern'
import {
  getPresetEnvOverride,
  omitBlankEnvVars
} from '@/src/libs/envVars/helpers'
import { resolveOpenAiRuntimeEnvVars } from '@/src/libs/envVars/openAi'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-llm based on the preset configuration.
 */
export async function serviceAiLlmEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiLlm'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const vllmApiUrl = getPresetEnvOverride(preset_.envVars, 'VLLM_API_URL')
      const ollamaPreset = preset.getValue('ollama')
      const ollamaApiUrl =
        ollamaPreset.enabled === 'localDocker' ? `${ollamaPreset.url}/v1` : ''

      return {
        PORT: extractPort(preset_.url),
        DEBUG_PORT: preset_.debugPort,
        ...omitBlankEnvVars({
          DATA_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiData'))
        }),
        VLLM_API_URL:
          vllmApiUrl ?? (ollamaApiUrl || (await kube.getVllmApiUrl())),
        ...(await resolveOpenAiRuntimeEnvVars({
          preset,
          kube,
          envVars: preset_.envVars
        }))
      }
    })
    .exhaustive()
}
