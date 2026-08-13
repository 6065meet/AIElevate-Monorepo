import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'

export type VersionFlagEntry = NonNullable<
  FeatureFlagDomain.VersionFlag['versions']
>[number]
export type VersionFlagValue = FeatureFlagDomain.VersionFlag

export interface VersionedRouteTarget<
  TPath extends string = string,
  TVersion extends number = number
> {
  version: TVersion
  to: TPath
}

export interface ResolvedVersionedRouteState<
  TPath extends string = string,
  TVersion extends number = number
> {
  enabledVersions: VersionedRouteTarget<TPath, TVersion>[]
  defaultVersion: VersionedRouteTarget<TPath, TVersion> | null
}

export interface ResolveVersionedRouteTargetsOptions<
  TPath extends string,
  TVersion extends number
> {
  flagKey: string
  flagValue: VersionFlagValue | undefined
  targets: readonly VersionedRouteTarget<TPath, TVersion>[]
  onWarning?: (message: string) => void
}

/**
 * Resolves enabled and default route versions from a versioned feature flag.
 */
export function resolveVersionedRouteTargets<
  TPath extends string,
  TVersion extends number
>({
  flagKey,
  flagValue,
  targets,
  onWarning
}: ResolveVersionedRouteTargetsOptions<
  TPath,
  TVersion
>): ResolvedVersionedRouteState<TPath, TVersion> {
  if (targets.length === 0) {
    return {
      enabledVersions: [],
      defaultVersion: null
    }
  }

  const knownVersionMap = new Map<
    number,
    VersionedRouteTarget<TPath, TVersion>
  >(targets.map(target => [target.version, target]))
  const enabledVersionValues = new Set<number>()

  for (const entry of flagValue?.versions ?? []) {
    if (!entry.enabled) continue
    if (!knownVersionMap.has(entry.value)) continue

    enabledVersionValues.add(entry.value)
  }

  const enabledVersions = targets.filter(target =>
    enabledVersionValues.has(target.version)
  )

  if (enabledVersions.length === 0) {
    return {
      enabledVersions,
      defaultVersion: null
    }
  }

  if (typeof flagValue?.defaultVersion === 'number') {
    const targetVersion = enabledVersions.find(
      target => target.version === flagValue.defaultVersion
    )

    if (targetVersion) {
      return {
        enabledVersions,
        defaultVersion: targetVersion
      }
    }

    const knownVersions = targets.map(target => target.version)

    if (knownVersionMap.has(flagValue.defaultVersion)) {
      onWarning?.(
        `Feature flag "${flagKey}" points to version ${flagValue.defaultVersion} but it is not enabled. Falling back to the highest enabled version.`
      )
    } else {
      onWarning?.(
        `Feature flag "${flagKey}" returned unknown defaultVersion (${flagValue.defaultVersion}). Known versions: [${knownVersions.join(', ')}]. Falling back to the highest enabled version.`
      )
    }
  }

  const fallbackVersion = enabledVersions.reduce((highest, current) =>
    current.version > highest.version ? current : highest
  )

  return {
    enabledVersions,
    defaultVersion: fallbackVersion
  }
}
