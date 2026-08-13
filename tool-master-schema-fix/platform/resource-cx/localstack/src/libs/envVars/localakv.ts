import { match } from 'ts-pattern'
import type { KubeAccessor } from '@/src/libs/helpers/KubeClusterHelper'
import type { PresetAccessor } from '@/src/libs/helpers/PresetLoader'
import type { EnvVars } from '@/src/types'
import { extractPort } from '@/src/utils/urls'

type LocalAkvSeedSecret = {
  value: string
  contentType?: string
}

/**
 * Returns environment variables for the localakv service.
 */
export async function getLocalAkvEnvVars(
  preset: PresetAccessor,
  kube: KubeAccessor
): Promise<EnvVars> {
  return match(preset.getValue('localakv'))
    .with({ enabled: false }, () => ({}))
    .with({ enabled: 'local' }, async preset_ => {
      const allAkvSecrets = await kube.getAllAkvSecrets()
      const seedSecretOverrides = extractSeedSecretOverrides(
        allAkvSecrets,
        preset_.envVars
      )

      return {
        LOCALAKV_HOST: '127.0.0.1',
        PORT: extractPort(preset_.url),
        LOCALAKV_STORAGE: 'file',
        LOCALAKV_DATA_FILE: '.data/secrets.json',
        LOCALAKV_LOG_LEVEL: 'info',
        LOCALAKV_SEED_STRATEGY: 'reset',
        LOCALAKV_SEED_SECRETS_JSON: JSON.stringify(
          buildLocalAkvSeedSecrets(allAkvSecrets, seedSecretOverrides)
        )
      }
    })
    .exhaustive()
}

/**
 * Builds a LocalAKV-compatible startup seed payload from an AKV secret map.
 */
function buildLocalAkvSeedSecrets(
  allAkvSecrets: Record<string, string>,
  overrides: Record<string, string> = {}
): Record<string, LocalAkvSeedSecret> {
  const mergedSecrets = {
    ...allAkvSecrets,
    ...overrides
  }

  return Object.fromEntries(
    Object.entries(mergedSecrets).map(([name, value]) => [
      name,
      {
        value,
        contentType: 'text/plain'
      }
    ])
  )
}

/**
 * Builds seed overrides and new local-only seeds from preset env vars.
 *
 * For each env-var entry:
 * - If the key (or its normalized kebab-case form) matches an existing AKV
 *   secret, the value overrides the AKV secret.
 * - Otherwise the key is normalized to kebab-case and added as a new
 *   local-only seed. This allows presets to supply infra credentials
 *   (e.g. PostgreSQL) without requiring those secrets to exist in Azure.
 */
function extractSeedSecretOverrides(
  allAkvSecrets: Record<string, string>,
  envVars: EnvVars | undefined
): Record<string, string> {
  if (!envVars) {
    return {}
  }

  const existingSecretKeys = new Set(Object.keys(allAkvSecrets))
  const seeds: Record<string, string> = {}

  for (const [key, value] of Object.entries(envVars)) {
    if (existingSecretKeys.has(key)) {
      seeds[key] = value
      continue
    }

    const normalizedKey = key.toLowerCase().replaceAll('_', '-')
    if (existingSecretKeys.has(normalizedKey)) {
      seeds[normalizedKey] = value
      continue
    }

    // Not in AKV — add as a new local-only seed (normalized to kebab-case)
    seeds[normalizedKey] = value
  }

  return seeds
}
