import { beforeEach, describe, expect, it } from 'vitest'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { createTestContext } from '@/src/test/createTestContext'
import { getEhrVendorDisplayName } from '../ehrVendorDisplayName'

describe('getEhrVendorDisplayName', () => {
  const testContext = createTestContext()
  let tUnsafe: I18nHelpers['tUnsafe']

  beforeEach(() => {
    testContext.restoreAll()
    const environment = testContext.createEnvironment()
    tUnsafe = environment.i18n.i18nHelpers.tUnsafe
  })

  it('resolves translated display names for known vendor ids', () => {
    expect(getEhrVendorDisplayName(tUnsafe, 'nextgen', 'raw')).toBe('NextGen')
    expect(getEhrVendorDisplayName(tUnsafe, 'athena', 'raw')).toBe(
      'athenahealth'
    )
    expect(getEhrVendorDisplayName(tUnsafe, 'paragon', 'raw')).toBe(
      'Paragon Denali'
    )
  })

  it('normalizes casing and whitespace before lookup', () => {
    expect(getEhrVendorDisplayName(tUnsafe, '  Paragon  ', 'raw')).toBe(
      'Paragon Denali'
    )
  })

  it('falls back to the provided name for unknown vendor ids', () => {
    expect(getEhrVendorDisplayName(tUnsafe, 'epic', 'Epic Systems')).toBe(
      'Epic Systems'
    )
  })

  it('falls back to the provided name when the vendor id is missing', () => {
    expect(getEhrVendorDisplayName(tUnsafe, undefined, 'Some Vendor')).toBe(
      'Some Vendor'
    )
    expect(getEhrVendorDisplayName(tUnsafe, null, 'Some Vendor')).toBe(
      'Some Vendor'
    )
    expect(getEhrVendorDisplayName(tUnsafe, '  ', 'Some Vendor')).toBe(
      'Some Vendor'
    )
  })
})
