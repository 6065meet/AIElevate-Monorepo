import { match } from 'ts-pattern'
import { omitBlankEnvVars } from '@/src/libs/envVars/helpers'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-claim based on the preset configuration.
 */
export async function serviceAiClaimEnvVars(
  preset: PresetAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiClaim'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, preset_ => ({
      PORT: extractPort(preset_.url),
      DEBUG_PORT: preset_.debugPort,
      ...omitBlankEnvVars({
        DATA_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiData')),
        RELATIONAL_DATA_SERVICE_URL: preset.getUrl(
          preset.getValue('serviceAiRelationalData')
        ),
        CONNECTIONS_SERVICE_URL: preset.getUrl(
          preset.getValue('serviceAiConnectionManager')
        ),
        EXECUTOR_SERVICE_URL: preset.getUrl(
          preset.getValue('serviceAiExecutor')
        )
      })
    }))
    .exhaustive()
}
