import { match } from 'ts-pattern'
import { getPresetEnvOverride } from '@/src/libs/envVars/helpers'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-relational-data based on the preset configuration.
 *
 * PostgreSQL connection credentials (host, port, user, password) are sourced from
 * Azure Key Vault via the localakv service. Only POSTGRES_DATABASE is set directly.
 * AKV integration is currently only available in the dev environment.
 */
export async function getServiceAiRelationalDataEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceAiRelationalData'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const isDev = preset.platformEnvironment === 'dev'
      const postgresDatabase = match(preset.getValue('postgres'))
        .with({ enabled: 'localDocker' }, () => 'relational_db')
        .with({ enabled: 'kubePortForward' }, () => 'postgres')
        .with({ enabled: false }, () => 'postgres')
        .exhaustive()
      const launchDarklyKey = getPresetEnvOverride(
        preset_.envVars,
        'LAUNCHDARKLY_SDK_KEY'
      )
      const akvVaultName = getPresetEnvOverride(
        preset_.envVars,
        'AKV_VAULT_NAME'
      )
      const otelEndpoint = getPresetEnvOverride(
        preset_.envVars,
        'OTEL_EXPORTER_OTLP_ENDPOINT'
      )

      return {
        PORT: extractPort(preset_.url),
        DEBUG_PORT: preset_.debugPort,
        POSTGRES_DATABASE: postgresDatabase,
        ENVIRONMENT: 'local',
        PROMETHEUS_ENABLED: 'false',
        AILEVATE_CUSTOMER_ENVIRONMENT: 'local',
        LAUNCHDARKLY_SDK_KEY:
          launchDarklyKey ?? (await kube.getLaunchDarklyKeySecret()),
        REDIS_URL: match(preset.getValue('redis'))
          .with({ enabled: false }, () => '')
          .with({ enabled: 'localDocker' }, ({ url }) => url)
          .exhaustive(),
        REDIS_KEY_PREFIX: `service-ai-relational-data:local:${process.env.USER ?? 'local'}`,
        ...(isDev && {
          AKV_MODE: match(preset.getValue('localakv'))
            .with({ enabled: false }, () => 'remote')
            .with({ enabled: 'local' }, () => 'local')
            .exhaustive(),
          AKV_VAULT_NAME: akvVaultName ?? (await kube.getAkvVaultName()),
          LOCAL_AKV_BASE_URL: match(preset.getValue('localakv'))
            .with({ enabled: false }, () => '')
            .with({ enabled: 'local' }, ({ url }) => url)
            .exhaustive()
        }),
        OTEL_EXPORTER_OTLP_ENDPOINT:
          otelEndpoint ?? (await kube.getOtelExporterOtlpEndpoint())
      }
    })
    .exhaustive()
}
