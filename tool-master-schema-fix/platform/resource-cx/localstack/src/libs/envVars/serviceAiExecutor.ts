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
 * Returns environment variables for the service-ai-executor based on the preset configuration.
 */
export async function serviceAiExecutorEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  const redisPreset = preset.getValue('redis')

  return match(preset.getValue('serviceAiExecutor'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const otelEndpoint = getPresetEnvOverride(
        preset_.envVars,
        'OTEL_EXPORTER_OTLP_ENDPOINT'
      )
      const launchDarklyKey = getPresetEnvOverride(
        preset_.envVars,
        'LAUNCHDARKLY_SDK_KEY'
      )

      return {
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
          FEATURE_FLAG_SERVICE_URL: preset.getUrl(
            preset.getValue('serviceAiFeatureFlag')
          ),
          WORKFLOW_SERVICE_URL: preset.getUrl(
            preset.getValue('serviceAiWorkflow')
          )
        }),
        REDIS_URL: redisPreset.enabled === 'localDocker' ? redisPreset.url : '',
        OTEL_EXPORTER_OTLP_ENDPOINT:
          otelEndpoint ?? (await kube.getOtelExporterOtlpEndpoint()),
        LAUNCHDARKLY_SDK_KEY:
          launchDarklyKey ?? (await kube.getLaunchDarklyKeySecret())
      }
    })
    .exhaustive()
}
