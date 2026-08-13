import { describe, expect, it } from 'vitest'
import {
  filterEcosystemDefinition,
  parseOnlySelection,
  validateSelectedAppNames
} from '../src/utils/ecosystemSelection'

describe('ecosystem selection helpers', () => {
  it('parses selected apps from --only forms and preserves unrelated args', () => {
    expect(
      parseOnlySelection([
        '--preset',
        'default',
        '--only',
        'ai-data,localakv',
        '--env',
        'dev',
        '--only=redis'
      ])
    ).toEqual({
      selectedAppNames: ['ai-data', 'localakv', 'redis'],
      remainingArgs: ['--preset', 'default', '--env', 'dev']
    })
  })

  it('fails when --only is missing a value', () => {
    expect(() => parseOnlySelection(['--only'])).toThrow(
      'The `--only` option requires a comma-separated app list.'
    )
  })

  it('validates selected app names against generated apps', () => {
    expect(() =>
      validateSelectedAppNames(
        [{ name: 'ai-data' }, { name: 'localakv' }],
        ['ai-data', 'redis']
      )
    ).toThrow('Unknown app name(s) for --only: redis.')
  })

  it('filters apps and ports metadata to the selected app subset', () => {
    const filtered = filterEcosystemDefinition(
      {
        apps: [
          { name: 'ai-data', env: { PORT: '8002' } },
          { name: 'localakv', env: { PORT: '3700' } },
          { name: 'redis', env: { REDIS_PORT: '6379' } }
        ],
        ports: {
          'ai-data': { port: '8002', debugPort: '5679' },
          localakv: { port: '3700' },
          redis: { port: '6379' }
        }
      },
      ['ai-data', 'localakv']
    )

    expect(filtered.apps.map(app => app.name)).toEqual(['ai-data', 'localakv'])
    expect(filtered.ports).toEqual({
      'ai-data': { port: '8002', debugPort: '5679' },
      localakv: { port: '3700' }
    })
  })
})
