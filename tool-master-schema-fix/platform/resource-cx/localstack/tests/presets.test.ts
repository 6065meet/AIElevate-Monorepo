import { describe, expect, it } from 'vitest'
import { ZodError } from 'zod'
import { definePreset } from '../src/presets/helpers/definePreset'
import { services } from '../src/presets/helpers/serviceCatalog'
import type { Preset } from '../src/types'

/**
 * Helper: list every service key the Preset type expects.
 * If a new service is added to PresetSchema, add it here too.
 */
const testPresetMetadata = {
  whenToUse: 'Local CX-only workflow.',
  description: 'Test preset.'
}

const ALL_SERVICE_KEYS: (keyof Omit<Preset, 'whenToUse' | 'description'>)[] = [
  'elasticSearch',
  'postgres',
  'redis',
  'localakv',
  'ollama',
  'serviceUxClientWebapp',
  'serviceUxClientWebappOnboarding',
  'serviceUxApiWebapp',
  'serviceUxReportGenerator',
  'serviceAiGateway',
  'serviceAiFeatureFlag',
  'serviceAiData',
  'serviceAiRelationalData',
  'serviceAiConnectionManager',
  'serviceAiWorkflow',
  'serviceAiLlm',
  'serviceAiClaim',
  'serviceAiExecutor'
]

describe('definePreset', () => {
  it('fills every unlisted service with { enabled: false }', () => {
    const preset = definePreset(testPresetMetadata, () => ({
      elasticSearch: {
        enabled: 'localDocker',
        ...services.elasticSearch.localDocker
      },
      serviceAiGateway: { enabled: 'local', ...services.serviceAiGateway }
    }))

    // The two listed services are enabled
    expect(preset.elasticSearch.enabled).toBe('localDocker')
    expect(preset.serviceAiGateway.enabled).toBe('local')

    // Every other service is disabled
    for (const key of ALL_SERVICE_KEYS) {
      if (key === 'elasticSearch' || key === 'serviceAiGateway') {
        continue
      }

      expect(preset[key]).toEqual({ enabled: false })
    }
  })

  it('sets preset metadata from the first argument', () => {
    const preset = definePreset(testPresetMetadata, () => ({}))

    expect(preset.whenToUse).toBe('Local CX-only workflow.')
    expect(preset.description).toBe('Test preset.')
  })

  it('rejects empty preset metadata', () => {
    expect(() =>
      definePreset({ whenToUse: '', description: 'Test preset.' }, () => ({}))
    ).toThrow(ZodError)
    expect(() =>
      definePreset(
        { whenToUse: 'Local CX-only workflow.', description: '' },
        () => ({})
      )
    ).toThrow(ZodError)
  })

  it('accepts a preset with all services explicitly defined', () => {
    const preset = definePreset(testPresetMetadata, () => ({
      elasticSearch: {
        enabled: 'kubePortForward',
        ...services.elasticSearch.kubePortForward
      },
      postgres: {
        enabled: 'kubePortForward',
        ...services.postgres.kubePortForward
      },
      redis: { enabled: 'localDocker', ...services.redis.localDocker },
      ollama: { enabled: 'localDocker', ...services.ollama.localDocker },
      localakv: {
        enabled: 'local',
        url: services.localakv.local.url,
        envVars: services.localakv.local.baseEnvVars
      },
      serviceUxClientWebapp: {
        enabled: 'local',
        ...services.serviceUxClientWebapp
      },
      serviceUxClientWebappOnboarding: {
        enabled: 'local',
        ...services.serviceUxClientWebappOnboarding
      },
      serviceUxApiWebapp: { enabled: 'local', ...services.serviceUxApiWebapp },
      serviceUxReportGenerator: {
        enabled: 'local',
        ...services.serviceUxReportGenerator
      },
      serviceAiGateway: { enabled: 'local', ...services.serviceAiGateway },
      serviceAiFeatureFlag: {
        enabled: 'local',
        ...services.serviceAiFeatureFlag
      },
      serviceAiData: { enabled: 'local', ...services.serviceAiData },
      serviceAiRelationalData: {
        enabled: 'local',
        ...services.serviceAiRelationalData
      },
      serviceAiConnectionManager: {
        enabled: 'local',
        ...services.serviceAiConnectionManager
      },
      serviceAiWorkflow: { enabled: 'local', ...services.serviceAiWorkflow },
      serviceAiLlm: { enabled: 'local', ...services.serviceAiLlm },
      serviceAiClaim: { enabled: 'local', ...services.serviceAiClaim },
      serviceAiExecutor: { enabled: 'local', ...services.serviceAiExecutor }
    }))

    // Spot-check a few
    expect(preset.description).toBe('Test preset.')
    expect(preset.elasticSearch.enabled).toBe('kubePortForward')
    expect(preset.ollama.enabled).toBe('localDocker')
    expect(preset.serviceAiFeatureFlag.enabled).toBe('local')
    expect(preset.serviceAiData.enabled).toBe('local')
    if (preset.serviceAiData.enabled !== false) {
      expect(preset.serviceAiData.url).toBe('http://localhost:8002')
    }
  })

  it('rejects kubePortForward without localPort', () => {
    expect(() =>
      definePreset(testPresetMetadata, () => ({
        // Missing localPort — should fail Zod validation
        elasticSearch: { enabled: 'kubePortForward', remotePort: '9200' } as any
      }))
    ).toThrow(ZodError)
  })

  it('rejects an unknown enabled mode', () => {
    expect(() =>
      definePreset(testPresetMetadata, () => ({
        elasticSearch: { enabled: 'nonsense' } as any
      }))
    ).toThrow(ZodError)
  })

  it('ZodError includes descriptive issue messages', () => {
    try {
      definePreset(testPresetMetadata, () => ({
        elasticSearch: { enabled: 'localDocker' } as any
        // missing localPort
      }))
      // Should have thrown
      expect.fail('Expected ZodError to be thrown')
    } catch (error) {
      expect(error).toBeInstanceOf(ZodError)
      const zodError = error as ZodError
      expect(zodError.issues.length).toBeGreaterThan(0)
      // Every issue has a message and a path
      for (const issue of zodError.issues) {
        expect(issue.message).toBeTruthy()
        expect(issue.path).toBeTruthy()
      }
    }
  })
})
