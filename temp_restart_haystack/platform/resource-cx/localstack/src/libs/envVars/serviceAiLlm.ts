import { match } from 'ts-pattern'
import type { KubeClusterHelper } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetLoader } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-llm based on the preset configuration.
 */
export async function serviceAiLlmEnvVars(
  preset: PresetLoader,
  kube: KubeClusterHelper
): Promise<EnvVars> {
  const kubeVars = await kube.getVars()

  return match(preset.getValue('serviceAiLlm'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, preset_ => ({
      PORT: extractPort(preset_.url),
      DEBUG_PORT: preset_.debugPort,
      DATA_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiData')),
      VLLM_API_URL: kubeVars.vllmApiUrl,
      CHAT_OPENAI_API_KEY: kubeVars.openAiApiKey
    }))
    .exhaustive()
}
