import { describe, expect, it } from 'vitest'
import { getSafeLocale } from './dates'

describe('getSafeLocale', () => {
  it('normalizes ICU-style locale variants', () => {
    expect(getSafeLocale('en-US@posix')).toBe('en-US')
  })

  it('normalizes underscore-separated locale tags', () => {
    expect(getSafeLocale('en_US')).toBe('en-US')
  })

  it('falls back to en-US for empty locale', () => {
    expect(getSafeLocale('')).toBe('en-US')
  })

  it('falls back to en-US for invalid locale tags', () => {
    expect(getSafeLocale('not-a-real-locale-tag-@@@')).toBe('en-US')
  })
})
