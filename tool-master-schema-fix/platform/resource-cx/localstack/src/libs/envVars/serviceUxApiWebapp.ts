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
 * Returns environment variables for the service-ux-api-webapp based on the preset configuration.
 */
export async function getServiceUxApiWebappEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceUxApiWebapp'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const sendGridApiKey = getPresetEnvOverride(
        preset_.envVars,
        'SEND_GRID_API_KEY'
      )
      const launchDarklyKey = getPresetEnvOverride(
        preset_.envVars,
        'LAUNCHDARKLY_SDK_KEY'
      )
      const clientWebappUrl = preset.getUrl(
        preset.getValue('serviceUxClientWebapp')
      )
      const apiGatewayUrl = preset.getUrl(preset.getValue('serviceAiGateway'))
      const reportGeneratorUrl = preset.getUrl(
        preset.getValue('serviceUxReportGenerator')
      )

      return {
        PORT: extractPort(preset_.url),
        NODE_ENV: 'local',
        SESSION_SECRET: 'local-session-secret',
        ...omitBlankEnvVars({
          APP_BASE_URL: clientWebappUrl ? `${clientWebappUrl}/api` : '',
          CLIENT_WEBAPP_REDIRECT_URL: clientWebappUrl
            ? `${clientWebappUrl}/login/return`
            : '',
          CLIENT_ONBOARDING_WEBAPP_REDIRECT_URL: clientWebappUrl
            ? `${clientWebappUrl}/onboarding/#/login/return`
            : '',
          API_GATEWAY_URL: apiGatewayUrl,
          PDF_GENERATOR_URL: reportGeneratorUrl
        }),
        RELATIONAL_DATA_REQUEST_TIMEOUT_MS: '10000',
        SEND_GRID_API_KEY: sendGridApiKey ?? (await kube.getSendGridApiKey()),
        SEND_GRID_FROM: 'noreply@ailevate.com',
        LAUNCHDARKLY_SDK_KEY:
          launchDarklyKey ?? (await kube.getLaunchDarklyKeySecret())
      }
    })
    .exhaustive()
}
