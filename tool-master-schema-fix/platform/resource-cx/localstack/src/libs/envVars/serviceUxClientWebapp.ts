import { match } from 'ts-pattern'
import { getPresetEnvOverride } from '@/src/libs/envVars/helpers'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'

/**
 * Returns environment variables for the service-ux-client-webapp based on the preset configuration.
 */
export async function getServiceUxClientWebappEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceUxClientWebapp'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => ({
      VITE_AG_GRID_LICENSE_KEY:
        getPresetEnvOverride(preset_.envVars, 'VITE_AG_GRID_LICENSE_KEY') ??
        (await kube.getAgGridLicenseKey())
    }))
    .exhaustive()
}
