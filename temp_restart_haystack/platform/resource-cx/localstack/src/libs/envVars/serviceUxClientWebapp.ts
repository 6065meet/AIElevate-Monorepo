import { match } from 'ts-pattern'
import type { KubeClusterHelper } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetLoader } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'

/**
 * Returns environment variables for the service-ux-client-webapp based on the preset configuration.
 */
export async function getServiceUxClientWebappEnvVars(
  preset: PresetLoader,
  kube: KubeClusterHelper
): Promise<EnvVars> {
  const kubeVars = await kube.getVars()

  return match(preset.getValue('serviceUxClientWebapp'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, () => ({
      VITE_AG_GRID_LICENSE_KEY: kubeVars.agGridLicenseKey
    }))
    .exhaustive()
}
