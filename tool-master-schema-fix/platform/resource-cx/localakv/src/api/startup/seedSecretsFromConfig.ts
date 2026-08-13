import type { LocalAkvConfig } from '@/api/config'
import type { SecretService } from '@/api/services/SecretService'

/**
 * Logger contract used during startup seeding.
 */
type SeedLogger = {
  info: (params: {
    message: string
    metadata?: Record<string, unknown>
  }) => void
}

/**
 * Result summary for startup seeding.
 */
export type SeedResult = {
  seeded: number
  skipped: number
}

/**
 * Applies configured seed secrets according to seed strategy.
 */
export async function seedSecretsFromConfig(params: {
  config: LocalAkvConfig
  secretService: SecretService
  logger: SeedLogger
}): Promise<SeedResult> {
  const entries = Object.entries(params.config.seedSecrets)

  if (params.config.seedStrategy === 'reset') {
    await params.secretService.clearAll()
  }

  if (entries.length === 0) {
    return { seeded: 0, skipped: 0 }
  }

  let seeded = 0
  let skipped = 0

  for (const [name, seedSecret] of entries) {
    if (params.config.seedStrategy === 'if-missing') {
      const existing = await params.secretService.get(name)

      if (existing) {
        skipped += 1
        continue
      }
    }

    await params.secretService.upsert(name, {
      value: seedSecret.value
    })

    seeded += 1
  }

  params.logger.info({
    message: 'Startup seed secrets applied',
    metadata: {
      strategy: params.config.seedStrategy,
      totalConfigured: entries.length,
      seeded,
      skipped
    }
  })

  return { seeded, skipped }
}
