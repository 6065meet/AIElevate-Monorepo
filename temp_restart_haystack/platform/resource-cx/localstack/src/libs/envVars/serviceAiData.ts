import { match } from 'ts-pattern'
import type { KubeClusterHelper } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetLoader } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ai-data based on the preset configuration.
 */
export async function getServiceAiDataEnvVars(
  preset: PresetLoader,
  kube: KubeClusterHelper
): Promise<EnvVars> {
  const kubeVars = await kube.getVars()

  return match(preset.getValue('serviceAiData'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, preset_ => ({
      PORT: extractPort(preset_.url),
      DEBUG_PORT: preset_.debugPort,
      AKV_VAULT_NAME: kubeVars.akvVaultName,
      AKV_ES_URL: match(preset.getValue('akv'))
        .with({ enabled: false }, () => '')
        .with({ enabled: true }, ({ esUrl }) => esUrl)
        .exhaustive(),
      AKV_ES_USER: kubeVars.akvEsUser,
      AKV_ES_PASSWORD: kubeVars.akvEsPassword,
      REDIS_URL: match(preset.getValue('redis'))
        .with({ enabled: false }, () => '')
        .with({ enabled: 'localDocker' }, ({ url }) => url)
        .exhaustive()
    }))
    .exhaustive()
}
