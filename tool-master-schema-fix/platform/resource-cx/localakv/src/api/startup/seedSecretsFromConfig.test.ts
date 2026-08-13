import { describe, expect, it, vi } from 'vitest'
import type { LocalAkvConfig } from '@/api/config'
import { InMemorySecretRepository } from '@/api/repositories/InMemorySecretRepository'
import { SecretService } from '@/api/services/SecretService'
import { seedSecretsFromConfig } from '@/api/startup/seedSecretsFromConfig'

/**
 * Creates a baseline config for seed tests.
 */
function createBaseConfig(): LocalAkvConfig {
  return {
    host: '127.0.0.1',
    port: 0,
    storage: 'memory',
    dataFile: '.data/test-secrets.json',
    logLevel: 'error',
    seedSecrets: {},
    seedStrategy: 'if-missing'
  }
}

/**
 * Startup seeding behavior tests.
 */
describe('seedSecretsFromConfig', () => {
  /**
   * Verifies if-missing strategy skips already existing secrets.
   */
  it('seeds only missing secrets with if-missing strategy', async () => {
    const repository = new InMemorySecretRepository()
    const secretService = new SecretService(repository)
    const logger = { info: vi.fn() }

    await secretService.upsert('db-password', {
      value: 'existing'
    })

    const result = await seedSecretsFromConfig({
      config: {
        ...createBaseConfig(),
        seedStrategy: 'if-missing',
        seedSecrets: {
          'db-password': { value: 'new-value' },
          'jwt-key': { value: 'seed-value' }
        }
      },
      secretService,
      logger
    })

    const dbPassword = await secretService.get('db-password')
    const jwtKey = await secretService.get('jwt-key')

    expect(result).toEqual({ seeded: 1, skipped: 1 })
    expect(dbPassword?.value).toBe('existing')
    expect(jwtKey?.value).toBe('seed-value')
    expect(logger.info).toHaveBeenCalled()
  })

  /**
   * Verifies reset strategy replaces existing secret values.
   */
  it('replaces existing secrets with reset strategy', async () => {
    const repository = new InMemorySecretRepository()
    const secretService = new SecretService(repository)
    const logger = { info: vi.fn() }

    await secretService.upsert('db-password', {
      value: 'existing'
    })
    await secretService.upsert('legacy-only', {
      value: 'stale'
    })

    const result = await seedSecretsFromConfig({
      config: {
        ...createBaseConfig(),
        seedStrategy: 'reset',
        seedSecrets: {
          'db-password': { value: 'new-value' }
        }
      },
      secretService,
      logger
    })

    const dbPassword = await secretService.get('db-password')
    const legacyOnly = await secretService.get('legacy-only')

    expect(result).toEqual({ seeded: 1, skipped: 0 })
    expect(dbPassword?.value).toBe('new-value')
    expect(legacyOnly).toBeNull()
  })

  /**
   * Verifies reset strategy clears all existing secrets even without seed entries.
   */
  it('clears all secrets when reset strategy has no seed entries', async () => {
    const repository = new InMemorySecretRepository()
    const secretService = new SecretService(repository)
    const logger = { info: vi.fn() }

    await secretService.upsert('legacy-only', {
      value: 'stale'
    })

    const result = await seedSecretsFromConfig({
      config: {
        ...createBaseConfig(),
        seedStrategy: 'reset',
        seedSecrets: {}
      },
      secretService,
      logger
    })

    const remaining = await secretService.list({})

    expect(result).toEqual({ seeded: 0, skipped: 0 })
    expect(remaining.items).toHaveLength(0)
  })
})
