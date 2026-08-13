import { describe, expect, it, vi } from 'vitest'
import {
  CLAIM_FLOW_VERSION_ROUTE_TARGETS,
  resolveClaimFlowRouteVersions
} from '../claimFlowVersioning'

describe('resolveClaimFlowRouteVersions', () => {
  it('returns no default when no targets are provided', () => {
    const result = resolveClaimFlowRouteVersions(undefined, [])

    expect(result.enabledVersions).toEqual([])
    expect(result.defaultVersion).toBeNull()
  })

  it('returns no default when no versions are enabled', () => {
    const result = resolveClaimFlowRouteVersions(
      {
        versions: [
          { value: 1, enabled: false },
          { value: 2, enabled: false }
        ],
        defaultVersion: 2
      },
      CLAIM_FLOW_VERSION_ROUTE_TARGETS
    )

    expect(result.enabledVersions).toEqual([])
    expect(result.defaultVersion).toBeNull()
  })

  it('uses configured default when it is enabled', () => {
    const result = resolveClaimFlowRouteVersions(
      {
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: true }
        ],
        defaultVersion: 1
      },
      CLAIM_FLOW_VERSION_ROUTE_TARGETS
    )

    expect(result.enabledVersions.map(target => target.version)).toEqual([1, 2])
    expect(result.defaultVersion?.version).toBe(1)
  })

  it('falls back to highest enabled version when configured default is disabled', () => {
    const onWarning = vi.fn()

    const result = resolveClaimFlowRouteVersions(
      {
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: false }
        ],
        defaultVersion: 2
      },
      CLAIM_FLOW_VERSION_ROUTE_TARGETS,
      onWarning
    )

    expect(result.defaultVersion?.version).toBe(1)
    expect(onWarning).toHaveBeenCalledTimes(1)
  })

  it('falls back to highest enabled version when configured default is unknown', () => {
    const onWarning = vi.fn()

    const result = resolveClaimFlowRouteVersions(
      {
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: true }
        ],
        defaultVersion: 3
      },
      CLAIM_FLOW_VERSION_ROUTE_TARGETS,
      onWarning
    )

    expect(result.defaultVersion?.version).toBe(2)
    expect(onWarning).toHaveBeenCalledTimes(1)
  })
})
