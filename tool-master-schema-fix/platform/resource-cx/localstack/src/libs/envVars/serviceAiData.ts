import { randomUUID } from 'node:crypto'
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
 * Local Docker Elasticsearch is recreated from scratch by localstack, so
 * service-ai-data must not reuse a prior bootstrap-ready epoch.
 */
function getLocalElasticsearchBuildId(
  preset: PresetAccessor
): string | undefined {
  return match(preset.getValue('elasticSearch'))
    .with({ enabled: 'localDocker' }, () => `local-es-${randomUUID()}`)
    .otherwise(() => undefined)
}

/**
 * Returns environment variables for the service-ai-data based on the preset configuration.
 */
export async function getServiceAiDataEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiData'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const localElasticsearchBuildId = getLocalElasticsearchBuildId(preset)
      const akvVaultName = getPresetEnvOverride(
        preset_.envVars,
        'AKV_VAULT_NAME'
      )
      const launchDarklyKey = getPresetEnvOverride(
        preset_.envVars,
        'LAUNCHDARKLY_SDK_KEY'
      )

      return {
        PORT: extractPort(preset_.url),
        DEBUG_PORT: preset_.debugPort,
        AKV_MODE: match(preset.getValue('localakv'))
          .with({ enabled: false }, () => 'remote')
          .with({ enabled: 'local' }, () => 'local')
          .exhaustive(),
        AKV_VAULT_NAME: akvVaultName ?? (await kube.getAkvVaultName()),
        LOCAL_AKV_BASE_URL: match(preset.getValue('localakv'))
          .with({ enabled: false }, () => '')
          .with({ enabled: 'local' }, ({ url }) => url)
          .exhaustive(),
        CONNECTIONS_MODE: 'remote',
        ...omitBlankEnvVars({
          CONNECTIONS_SERVICE_URL: preset.getUrl(
            preset.getValue('serviceAiConnectionManager')
          ),
          FEATURE_FLAG_SERVICE_URL: preset.getUrl(
            preset.getValue('serviceAiFeatureFlag')
          )
        }),
        LAUNCHDARKLY_SDK_KEY:
          launchDarklyKey ?? (await kube.getLaunchDarklyKeySecret()),
        REDIS_URL: match(preset.getValue('redis'))
          .with({ enabled: false }, () => '')
          .with({ enabled: 'localDocker' }, ({ url }) => url)
          .exhaustive(),
        REDIS_KEY_PREFIX: `service-ai-data:local:${process.env.USER ?? 'local'}`,
        ...(localElasticsearchBuildId
          ? {
              AILEVATE_CUSTOMER_BUILD_ID: localElasticsearchBuildId
            }
          : {})
      }
    })
    .exhaustive()
}
