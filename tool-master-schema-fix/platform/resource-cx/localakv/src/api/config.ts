import path from 'node:path'
import { config as loadEnv } from 'dotenv'
import { z } from 'zod'

loadEnv()

/**
 * Schema describing one seed secret input.
 */
const SeedSecretInputSchema = z.object({
  value: z.string()
})

/**
 * Schema describing the full seed secret map.
 */
const SeedSecretsSchema = z.record(z.string(), SeedSecretInputSchema)

/**
 * Supported startup seed merge strategies.
 */
export type SeedStrategy = 'if-missing' | 'reset'

/**
 * Runtime seed secret input type.
 */
export type SeedSecretInput = z.infer<typeof SeedSecretInputSchema>

/**
 * Runtime configuration for the API service.
 */
export type LocalAkvConfig = {
  host: string
  port: number
  storage: 'file' | 'memory'
  dataFile: string
  logLevel: 'debug' | 'info' | 'warn' | 'error'
  seedSecrets: Record<string, SeedSecretInput>
  seedStrategy: SeedStrategy
}

/**
 * Reads API configuration from environment variables.
 */
export function getConfig(): LocalAkvConfig {
  const host = process.env.LOCALAKV_HOST || '127.0.0.1'
  const port = Number.parseInt(process.env.PORT || '3701', 10)
  const storage = process.env.LOCALAKV_STORAGE === 'memory' ? 'memory' : 'file'
  const dataFile = process.env.LOCALAKV_DATA_FILE || '.data/secrets.json'
  const logLevel = parseLogLevel(process.env.LOCALAKV_LOG_LEVEL)
  const seedSecrets = parseSeedSecrets(process.env.LOCALAKV_SEED_SECRETS_JSON)
  const seedStrategy = parseSeedStrategy(process.env.LOCALAKV_SEED_STRATEGY)

  return {
    host,
    port: Number.isNaN(port) ? 3701 : port,
    storage,
    dataFile: path.resolve(process.cwd(), dataFile),
    logLevel,
    seedSecrets,
    seedStrategy
  }
}

/**
 * Normalizes a configured log level.
 */
function parseLogLevel(input?: string): LocalAkvConfig['logLevel'] {
  if (input === 'debug' || input === 'warn' || input === 'error') {
    return input
  }

  return 'info'
}

/**
 * Parses seed strategy from environment.
 */
function parseSeedStrategy(input?: string): SeedStrategy {
  if (input === 'reset') {
    return 'reset'
  }

  return 'if-missing'
}

/**
 * Parses and validates JSON seed secret configuration.
 */
function parseSeedSecrets(input?: string): Record<string, SeedSecretInput> {
  if (!input) {
    return {}
  }

  try {
    const parsedInput = JSON.parse(input)
    return SeedSecretsSchema.parse(parsedInput)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Invalid seed secret JSON'

    throw new Error(`LOCALAKV_SEED_SECRETS_JSON is invalid: ${message}`)
  }
}
