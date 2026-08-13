import type { EnvVars } from '@/src/types'

/**
 * Returns a preset env override when it is explicitly defined, including empty strings.
 */
export function getPresetEnvOverride(
  envVars: EnvVars | undefined,
  key: string
): string | undefined {
  if (!envVars || !Object.hasOwn(envVars, key)) {
    return undefined
  }

  return envVars[key]
}

/**
 * Drops generated URL env vars for dependencies that are disabled in the preset.
 *
 * PresetLoader returns an empty string for disabled services. That is useful as
 * metadata, but exporting it as an env var overrides application defaults with
 * invalid configuration.
 */
export function omitBlankEnvVars(envVars: EnvVars): EnvVars {
  return Object.fromEntries(
    Object.entries(envVars).filter(([, value]) => value !== '')
  )
}
