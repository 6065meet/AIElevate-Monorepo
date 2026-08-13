import { describe, expect, it } from 'vitest'
import {
  buildServicePortMetadata,
  isEcosystemApp,
  isEcosystemApps,
  isEcosystemPortsMetadata
} from '../src/utils/ecosystemPorts'

describe('ecosystem ports runtime validation', () => {
  it('accepts a valid PM2 app shape', () => {
    expect(
      isEcosystemApp({
        name: 'ai-data',
        env: { PORT: '8002' },
        args: ['--port', '8002']
      })
    ).toBe(true)
  })

  it('rejects PM2 apps with invalid env or args shapes', () => {
    expect(
      isEcosystemApp({
        name: 'ai-data',
        env: 'PORT=8002'
      })
    ).toBe(false)

    expect(
      isEcosystemApp({
        name: 'ai-data',
        args: ['--port', 8002]
      })
    ).toBe(false)
  })

  it('accepts an apps array only when every entry matches the PM2 app shape', () => {
    expect(
      isEcosystemApps([
        { name: 'ai-data', env: { PORT: '8002' } },
        { name: 'localakv', args: '--port 3700' }
      ])
    ).toBe(true)

    expect(
      isEcosystemApps([
        { name: 'ai-data', env: { PORT: '8002' } },
        { name: 'broken', env: 'PORT=9000' }
      ])
    ).toBe(false)
  })

  it('accepts valid ports metadata and rejects invalid port values', () => {
    expect(
      isEcosystemPortsMetadata({
        'ai-data': { port: '8002', debugPort: '5679' },
        localakv: { port: '3700' }
      })
    ).toBe(true)

    expect(
      isEcosystemPortsMetadata({
        'ai-data': { port: 'not-a-port' }
      })
    ).toBe(false)
  })

  it('detects ollama exposed port metadata', () => {
    expect(
      buildServicePortMetadata({
        name: 'ollama-local',
        env: { OLLAMA_PORT: '11434' }
      })
    ).toEqual({ port: '11434' })
  })
})
