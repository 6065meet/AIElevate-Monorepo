import { match } from 'ts-pattern'
import type { KubeClusterHelper } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetLoader } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ux-api-webapp based on the preset configuration.
 */
export async function getServiceUxApiWebappEnvVars(
  preset: PresetLoader,
  kube: KubeClusterHelper
): Promise<EnvVars> {
  const kubeVars = await kube.getVars()

  return match(preset.getValue('serviceUxApiWebapp'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, preset_ => ({
      PORT: extractPort(preset_.url),
      NODE_ENV: 'local',
      SESSION_SECRET: 'local-session-secret',
      APP_BASE_URL: preset.getUrl(preset.getValue('serviceUxClientWebapp')),
      CLIENT_WEBAPP_REDIRECT_URL: `${preset.getUrl(preset.getValue('serviceUxClientWebapp'))}/login/return`,
      MICROSOFT_TENANT_ID: kubeVars.microsoftTenantId,
      MICROSOFT_CLIENT_ID: kubeVars.microsoftClientId,
      MICROSOFT_CLIENT_SECRET: kubeVars.microsoftClientSecret,
      MICROSOFT_REDIRECT_URL: `${preset.getUrl(preset.getValue('serviceUxApiWebapp'))}/auth/openid/return`,
      API_GATEWAY_URL: preset.getUrl(preset.getValue('serviceAiGateway')),
      PDF_GENERATOR_URL: preset.getUrl(
        preset.getValue('serviceUxReportGenerator')
      ),
      SEND_GRID_API_KEY: kubeVars.sendGridApiKey,
      SEND_GRID_FROM: 'noreply@ailevate.com',
      LAUNCHDARKLY_SDK_KEY: kubeVars.launchDarklyKeySecret
    }))
    .exhaustive()
}
