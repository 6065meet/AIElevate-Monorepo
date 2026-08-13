import { match } from 'ts-pattern'
import type { PresetLoader } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-gateway based on the preset configuration.
 */
export async function getServiceAiGatewayEnvVars(
  preset: PresetLoader
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiGateway'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, preset_ => ({
      PORT: extractPort(preset_.url),
      DEBUG_PORT: preset_.debugPort,
      DATA_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiData')),
      CONNECTION_MANAGER_SERVICE_URL: preset.getUrl(
        preset.getValue('serviceAiConnectionManager')
      ),
      WORKFLOW_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiWorkflow')),
      LLM_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiLlm'))
    }))
    .exhaustive()
}
