export type VersionedFeatureFlagValue = {
  defaultVersion?: number
  versions?: Array<{
    value: number
    enabled: boolean
  }>
}

/**
 * Returns whether the requested version is explicitly enabled in the flag payload.
 * Use this for version-specific routes or flows where the caller already knows
 * which version it is trying to access.
 */
export function isVersionedFeatureFlagEnabled(
  featureFlagValue: VersionedFeatureFlagValue | undefined,
  expectedVersion: number
): boolean {
  if (!featureFlagValue) {
    return false
  }

  return (
    featureFlagValue.versions?.some(
      version => version.enabled && version.value === expectedVersion
    ) === true
  )
}
