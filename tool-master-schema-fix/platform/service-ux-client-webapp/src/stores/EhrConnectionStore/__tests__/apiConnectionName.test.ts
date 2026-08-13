import { describe, expect, it } from 'vitest'
import { getApiConnectionName } from '../apiConnectionName'

describe('getApiConnectionName', () => {
  it('returns the Paragon connection name for paragon', () => {
    expect(getApiConnectionName('paragon')).toBe('Paragon API Connection')
  })

  it('returns the Athena connection name for athena', () => {
    expect(getApiConnectionName('athena')).toBe('Athena API Connection')
  })

  it('normalizes casing and whitespace before lookup', () => {
    expect(getApiConnectionName('  Paragon  ')).toBe('Paragon API Connection')
  })

  it('keeps the historical Athena name for unknown or missing vendors', () => {
    expect(getApiConnectionName('epic')).toBe('Athena API Connection')
    expect(getApiConnectionName(undefined)).toBe('Athena API Connection')
    expect(getApiConnectionName(null)).toBe('Athena API Connection')
  })
})
