import { match } from 'ts-pattern'
import { getPresetEnvOverride } from '@/src/libs/envVars/helpers'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'

/**
 * Returns environment variables for the onboarding Vite server.
 */
export async function getServiceUxClientWebappOnboardingEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceUxClientWebappOnboarding'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => ({
      VITE_AG_GRID_LICENSE_KEY:
        getPresetEnvOverride(preset_.envVars, 'VITE_AG_GRID_LICENSE_KEY') ??
        (await kube.getAgGridLicenseKey())
    }))
    .exhaustive()
}
