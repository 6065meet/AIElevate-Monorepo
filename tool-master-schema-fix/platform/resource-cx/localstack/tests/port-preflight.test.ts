import { describe, expect, it, vi } from 'vitest'
import {
  assertNoPortConflicts,
  findPortConflicts
} from '../src/utils/portPreflight'

describe('port preflight utilities', () => {
  it('reports conflicts from metadata-backed usage', async () => {
    const checkPortAvailability = vi.fn(async (port: number) => port !== 8002)

    await expect(
      findPortConflicts(
        {
          apps: [{ name: 'ai-data', env: { PORT: '8002' } }],
          ports: { 'ai-data': { port: '8002', debugPort: '5679' } }
        },
        checkPortAvailability
      )
    ).resolves.toEqual([{ port: 8002, apps: ['ai-data'] }])
  })

  it('throws when required ports are already in use', async () => {
    const checkPortAvailability = vi.fn(async (_port: number) => false)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      await expect(
        assertNoPortConflicts(
          {
            apps: [{ name: 'localakv', env: { PORT: '3700' } }]
          },
          checkPortAvailability
        )
      ).rejects.toThrow('Resolve the port conflicts and retry.')
    } finally {
      errorSpy.mockRestore()
    }
  })
})
