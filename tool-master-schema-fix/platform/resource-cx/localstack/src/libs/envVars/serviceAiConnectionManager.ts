import { match } from 'ts-pattern'
import {
  getPresetEnvOverride,
  omitBlankEnvVars
} from '@/src/libs/envVars/helpers'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-connection-manager based on the preset configuration.
 */
export async function serviceAiConnectionManagerEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiConnectionManager'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const connectionSecretKey = getPresetEnvOverride(
        preset_.envVars,
        'CONNECTION_SECRET_KEY'
      )

      return {
        PORT: extractPort(preset_.url),
        DEBUG_PORT: preset_.debugPort,
        ...omitBlankEnvVars({
          DATA_SERVICE_URL: preset.getUrl(preset.getValue('serviceAiData')),
          RELATIONAL_DATA_SERVICE_URL: preset.getUrl(
            preset.getValue('serviceAiRelationalData')
          )
        }),
        CONNECTION_SECRET_KEY:
          connectionSecretKey ?? (await kube.getConnectionSecretKey())
      }
    })
    .exhaustive()
}
