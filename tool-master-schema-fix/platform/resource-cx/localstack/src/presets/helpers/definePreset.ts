import type { Preset } from '@/src/types'
import { PresetSchema } from '@/src/types'

type PresetMetadata = Pick<Preset, 'whenToUse' | 'description'>
type PresetServices = Omit<Preset, keyof PresetMetadata>

/**
 * Builds a complete Preset from a partial definition.
 *
 * Every service NOT included in the builder function is automatically
 * set to `{ enabled: false }`. There is no inheritance — a preset is
 * the full, explicit truth of what runs.
 *
 * The assembled preset is validated against `PresetSchema` at runtime,
 * catching missing keys or malformed service configs.
 *
 * @example
 * ```ts
 * export default definePreset(
 *   {
 *     whenToUse: 'AI service work',
 *     description: 'Runs AI services locally with ES port-forwarded.'
 *   },
 *   () => ({
 *     elasticSearch: { enabled: 'kubePortForward', localPort: '9200', remotePort: '9200' },
 *     serviceAiGateway: { enabled: 'local', url: 'http://localhost:8000', debugPort: '5678' },
 *   })
 * )
 * ```
 */
export function definePreset(
  metadata: PresetMetadata,
  build: () => Partial<PresetServices>
): Preset {
  return PresetSchema.parse({
    ...metadata,
    elasticSearch: { enabled: false },
    postgres: { enabled: false },
    redis: { enabled: false },
    localakv: { enabled: false },
    ollama: { enabled: false },
    serviceUxClientWebapp: { enabled: false },
    serviceUxClientWebappOnboarding: { enabled: false },
    serviceUxApiWebapp: { enabled: false },
    serviceUxReportGenerator: { enabled: false },
    serviceAiGateway: { enabled: false },
    serviceAiFeatureFlag: { enabled: false },
    serviceAiData: { enabled: false },
    serviceAiRelationalData: { enabled: false },
    serviceAiConnectionManager: { enabled: false },
    serviceAiWorkflow: { enabled: false },
    serviceAiLlm: { enabled: false },
    serviceAiClaim: { enabled: false },
    serviceAiExecutor: { enabled: false },
    ...build()
  })
}
