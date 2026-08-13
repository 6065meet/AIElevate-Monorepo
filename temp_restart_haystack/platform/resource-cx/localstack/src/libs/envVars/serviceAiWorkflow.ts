import { match } from 'ts-pattern'
import type { PresetLoader } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { _getTruepayCsvFilesVolumePath } from '@/src/utils/paths'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-workflow based on the preset configuration.
 */
export async function serviceAiWorkflowEnvVars(
  preset: PresetLoader
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiWorkflow'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, preset_ => ({
      PORT: extractPort(preset_.url),
      DEBUG_PORT: preset_.debugPort,
      DATA_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiData')),
      LLM_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiLlm')),
      CSV_FILES_VOLUME_PATH: _getTruepayCsvFilesVolumePath()
    }))
    .exhaustive()
}
