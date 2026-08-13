import { notFound, redirect } from '@tanstack/react-router'
import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import type { ClaimFlowRedirectTarget } from '@/src/routes/claim-flow/-urlMapper'
import type { RouterContext, ValidRoutePath } from '@/src/types/router'

export interface VersionedRouteEntry {
  version: number
  accessFlag: FeatureFlagDomain.FeatureFlagKey
  to: ValidRoutePath
}

export interface VersionedIndexGuardConfig {
  /**
   * Designates the default version. Two forms are accepted:
   *
   * - **number** — directly names the default version (e.g. `2`). Simple and
   *   explicit when the default is fixed at deploy time.
   * - **FeatureFlagKey** — a flag whose *numeric* value names the default
   *   version at runtime. Useful when the default needs to vary per org/env.
   *
   * When absent, the highest enabled version wins.
   * If the resolved version is not enabled, the guard throws `notFound()`.
   */
  defaultVersion?: FeatureFlagDomain.FeatureFlagKey | number
  versions: VersionedRouteEntry[]
}

/**
 * Creates a `beforeLoad` hook for a versioned index route.
 *
 * Resolution order:
 * 1. Resolve `defaultVersion` to a numeric version number:
 *    - If it is already a number, use it directly.
 *    - If it is a feature flag key, read its numeric value from the flag store.
 * 2. If the resolved number matches an enabled version → redirect there.
 * 3. If the resolved number matches a disabled version → fall back to the
 *    highest enabled version (the default may be gated per org/env).
 * 4. If `defaultVersion` is absent (or the flag has no numeric value),
 *    redirect to the highest enabled version.
 * 5. If no versions are enabled → 404.
 */
export function createVersionedIndexGuard(config: VersionedIndexGuardConfig) {
  return function beforeLoad({
    context,
    search
  }: {
    context: RouterContext
    search: Record<string, unknown>
  }) {
    const { rbacStore } = context.rootStore.stores

    const enabledVersions = config.versions.filter(v =>
      rbacStore.isFeatureFlagEnabled(v.accessFlag)
    )

    if (enabledVersions.length === 0) {
      throw notFound()
    }

    const resolvedDefault = resolveDefaultVersionNumber(config, rbacStore)

    if (typeof resolvedDefault === 'number') {
      const targetVersion = enabledVersions.find(
        v => v.version === resolvedDefault
      )

      if (targetVersion) {
        throw redirect({
          to: targetVersion.to,
          search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
          replace: true
        })
      }

      // If no version in the entire config matches the resolved number it is a
      // LaunchDarkly misconfiguration (e.g. a value of 3 when only 1 and 2 are
      // implemented). Warn loudly so the problem is visible, then fall back to
      // the highest enabled version rather than showing a 404.
      const knownVersions = config.versions.map(v => v.version)
      if (!knownVersions.includes(resolvedDefault)) {
        console.warn(
          `[routeVersionGuard] Feature flag "${config.defaultVersion}" returned an unrecognized version number (${resolvedDefault}). ` +
            `Known versions: [${knownVersions.join(', ')}]. Falling back to the highest enabled version.`
        )
      } else {
        console.warn(
          `[routeVersionGuard] Feature flag "${config.defaultVersion}" points to version ${resolvedDefault} but its access flag is disabled. ` +
            `Falling back to the highest enabled version.`
        )
      }
      // Either the configured version's access flag is disabled for this user,
      // or the value is completely unknown — fall back to the highest enabled version.
    }

    // No defaultVersion set (or it's disabled): redirect to the highest
    // enabled version (versions are assumed to be ordered ascending in config).
    throw redirect({
      to: enabledVersions[enabledVersions.length - 1].to,
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
}

/**
 * Resolves a numeric default version from the config without router context.
 * Returns `undefined` when `defaultVersion` is absent or its flag has no
 * numeric value (e.g. boolean `false` for unknown keys).
 */
function resolveDefaultVersionNumber(
  config: VersionedIndexGuardConfig,
  rbacStore: RouterContext['rootStore']['stores']['rbacStore']
): number | undefined {
  const { defaultVersion } = config
  if (typeof defaultVersion === 'number') return defaultVersion
  if (typeof defaultVersion === 'string') {
    const flagValue = rbacStore.getFeatureFlagValue(defaultVersion)
    if (typeof flagValue === 'number') return flagValue
  }
  return undefined
}

/**
 * Resolves the currently active default version entry from the given config.
 * Uses the same resolution logic as `createVersionedIndexGuard`.
 * Throws `notFound()` if no version is accessible.
 */
export function resolveDefaultVersionEntry(
  config: VersionedIndexGuardConfig,
  context: RouterContext
): VersionedRouteEntry {
  const { rbacStore } = context.rootStore.stores

  const enabledVersions = config.versions.filter(v =>
    rbacStore.isFeatureFlagEnabled(v.accessFlag)
  )

  if (enabledVersions.length === 0) {
    throw notFound()
  }

  const resolvedDefault = resolveDefaultVersionNumber(config, rbacStore)

  if (typeof resolvedDefault === 'number') {
    const targetVersion = enabledVersions.find(
      v => v.version === resolvedDefault
    )
    if (targetVersion) return targetVersion

    // If no version in the entire config matches the resolved number it is a
    // LaunchDarkly misconfiguration. Warn so the problem is visible, then fall
    // back to the highest enabled version rather than throwing a 404.
    const knownVersions = config.versions.map(v => v.version)
    if (!knownVersions.includes(resolvedDefault)) {
      console.warn(
        `[routeVersionGuard] Feature flag "${config.defaultVersion}" returned an unrecognised version number (${resolvedDefault}). ` +
          `Known versions: [${knownVersions.join(', ')}]. Falling back to the highest enabled version.`
      )
    } else {
      console.warn(
        `[routeVersionGuard] Feature flag "${config.defaultVersion}" points to version ${resolvedDefault} but its access flag is disabled. ` +
          `Falling back to the highest enabled version.`
      )
    }
    // Either the configured version's access flag is disabled for this user,
    // or the value is completely unknown — fall back to the highest enabled version.
  }

  // No defaultVersion set (or it's disabled): use the highest enabled version.
  return enabledVersions[enabledVersions.length - 1]
}

/**
 * Creates a `beforeLoad` hook for a versioned base route (e.g. `/claim-flow/1`).
 *
 * When the user navigates to a URL under this version but the version's feature
 * flag is disabled, the guard resolves the active default version via
 * `resolveDefaultVersionEntry` and redirects to the equivalent page using the
 * provided `mapToFallback` function. If no version is accessible, throws
 * `notFound()`.
 *
 * When the version is accessible, the guard is a no-op (returns normally).
 */
export function createVersionAccessGuard(
  thisVersionAccessFlag: FeatureFlagDomain.FeatureFlagKey,
  config: VersionedIndexGuardConfig,
  mapToFallback: (
    pathname: string,
    fallback: VersionedRouteEntry
  ) => ClaimFlowRedirectTarget
) {
  return function beforeLoad({
    context,
    location,
    search
  }: {
    context: RouterContext
    location: { pathname: string }
    search: Record<string, unknown>
  }) {
    const { rbacStore } = context.rootStore.stores

    // Version is accessible — allow navigation to proceed normally.
    if (rbacStore.isFeatureFlagEnabled(thisVersionAccessFlag)) return

    // Version is inaccessible — resolve the active fallback and redirect.
    const fallback = resolveDefaultVersionEntry(config, context)
    const target = mapToFallback(location.pathname, fallback)

    throw redirect({
      to: target.to,
      params: target.params,
      search: (prev: Record<string, unknown>) => ({ ...prev, ...search }),
      replace: true
    })
  }
}
