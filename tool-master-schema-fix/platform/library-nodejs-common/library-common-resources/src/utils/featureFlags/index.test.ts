import { describe, expect, it } from 'vitest'
import { isVersionedFeatureFlagEnabled } from './index'

describe('isVersionedFeatureFlagEnabled', () => {
  it('returns false when the feature flag is missing', () => {
    expect(isVersionedFeatureFlagEnabled(undefined, 2)).toBe(false)
  })

  it('returns true when the expected version is explicitly enabled', () => {
    expect(
      isVersionedFeatureFlagEnabled(
        {
          defaultVersion: 2,
          versions: [
            { value: 1, enabled: false },
            { value: 2, enabled: true }
          ]
        },
        2
      )
    ).toBe(true)
  })

  it('returns true when the expected version is enabled but not default', () => {
    expect(
      isVersionedFeatureFlagEnabled(
        {
          defaultVersion: 1,
          versions: [
            { value: 1, enabled: true },
            { value: 2, enabled: true }
          ]
        },
        2
      )
    ).toBe(true)
  })

  it('returns false when the expected version is not explicitly enabled', () => {
    expect(
      isVersionedFeatureFlagEnabled(
        {
          defaultVersion: 2,
          versions: [{ value: 2, enabled: false }]
        },
        2
      )
    ).toBe(false)
  })
})
