import { describe, expect, it } from 'vitest'
import { isLazyRouteLoadError } from '../isLazyRouteLoadError'

describe('isLazyRouteLoadError', () => {
  it('should return true for "Failed to fetch dynamically imported module" errors', () => {
    const error = new Error(
      'Failed to fetch dynamically imported module: https://example.com/assets/route-xyz.js'
    )
    expect(isLazyRouteLoadError(error)).toBe(true)
  })

  it('should return true for "Importing a module script failed" errors', () => {
    const error = new Error('Importing a module script failed.')
    expect(isLazyRouteLoadError(error)).toBe(true)
  })

  it('should return true for ChunkLoadError by name', () => {
    const error = new Error('Loading chunk 123 failed.')
    error.name = 'ChunkLoadError'
    expect(isLazyRouteLoadError(error)).toBe(true)
  })

  it('should return true for "Loading chunk" errors', () => {
    const error = new Error('Loading chunk vendors~route-123 failed.')
    expect(isLazyRouteLoadError(error)).toBe(true)
  })

  it('should return true for "Failed to fetch" JS file errors', () => {
    const error = new Error(
      'Failed to fetch https://example.com/assets/route-abc.js'
    )
    expect(isLazyRouteLoadError(error)).toBe(true)
  })

  it('should return true for generic dynamically imported module errors', () => {
    const error = new Error('Error with dynamically imported module')
    expect(isLazyRouteLoadError(error)).toBe(true)
  })

  it('should return true for route loading errors', () => {
    const error = new Error('Error loading lazy route component')
    expect(isLazyRouteLoadError(error)).toBe(true)
  })

  it('should return false for regular errors', () => {
    const error = new Error('Something went wrong')
    expect(isLazyRouteLoadError(error)).toBe(false)
  })

  it('should return false for network errors without JS file context', () => {
    const error = new Error('Failed to fetch')
    expect(isLazyRouteLoadError(error)).toBe(false)
  })

  it('should return false for API errors', () => {
    const error = new Error('Failed to fetch https://api.example.com/data')
    expect(isLazyRouteLoadError(error)).toBe(false)
  })

  it('should return false for null or undefined', () => {
    expect(isLazyRouteLoadError(null)).toBe(false)
    expect(isLazyRouteLoadError(undefined)).toBe(false)
  })

  it('should handle non-Error objects', () => {
    expect(
      isLazyRouteLoadError('Failed to fetch dynamically imported module')
    ).toBe(true)
    expect(isLazyRouteLoadError('Some other error')).toBe(false)
  })

  it('should be case-insensitive', () => {
    const error = new Error('FAILED TO FETCH DYNAMICALLY IMPORTED MODULE')
    expect(isLazyRouteLoadError(error)).toBe(true)
  })
})
