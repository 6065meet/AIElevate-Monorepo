import { match } from 'ts-pattern'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

/**
 * Returns environment variables for the service-ux-report-generator based on the preset configuration.
 */
export async function getServiceUxReportGeneratorEnvVars(
  preset: PresetAccessor
): Promise<EnvVars> {
  return match(preset.getValue('serviceUxReportGenerator'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'kubePortForward' }, () => ({}))
    .with({ enabled: 'local' }, preset_ => ({
      PORT: extractPort(preset_.url)
    }))
    .exhaustive()
}
