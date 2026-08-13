import { getPresetEnvOverride } from '@/src/libs/envVars/helpers'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'

type OpenAiRuntimeEnvVarOptions = {
  preset: PresetAccessor
  kube: KubeAccessor
  envVars: EnvVars | undefined
  fallbackEnvVars?: EnvVars
}

export async function resolveOpenAiRuntimeEnvVars({
  preset,
  kube,
  envVars,
  fallbackEnvVars
}: OpenAiRuntimeEnvVarOptions): Promise<EnvVars> {
  const ollamaPreset = preset.getValue('ollama')
  const chatOpenAiApiKey =
    getPresetEnvOverride(envVars, 'CHAT_OPENAI_API_KEY') ??
    getPresetEnvOverride(fallbackEnvVars, 'CHAT_OPENAI_API_KEY') ??
    (ollamaPreset.enabled === 'localDocker'
      ? 'local'
      : await kube.getOpenAiApiKey())
  const gptModelName =
    getPresetEnvOverride(envVars, 'GPT_MODEL_NAME') ??
    getPresetEnvOverride(fallbackEnvVars, 'GPT_MODEL_NAME') ??
    (ollamaPreset.enabled === 'localDocker' ? ollamaPreset.model : undefined)

  return {
    CHAT_OPENAI_API_KEY: chatOpenAiApiKey,
    OPENAI_API_KEY: chatOpenAiApiKey,
    ...(gptModelName ? { GPT_MODEL_NAME: gptModelName } : {})
  }
}
