import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isOnLoginPage } from '../isOnLoginPage'

describe('isOnLoginPage', () => {
  // Mock document.querySelector
  let originalQuerySelector: typeof document.querySelector

  beforeEach(() => {
    originalQuerySelector = document.querySelector
    document.querySelector = vi.fn()
  })

  afterEach(() => {
    document.querySelector = originalQuerySelector
  })

  it('returns true when login-route element is found', () => {
    // Mock that querySelector returns a non-null value for login-route
    vi.mocked(document.querySelector).mockImplementation((selector: string) => {
      if (selector === '[data-testid="login-route"]') {
        return document.createElement('div') as Element
      }
      return null
    })

    expect(isOnLoginPage()).toBe(true)
  })

  it('returns false when login-sub-route element is found', () => {
    // Mock that querySelector returns a non-null value for login-sub-route
    vi.mocked(document.querySelector).mockImplementation((selector: string) => {
      if (selector === '[data-testid="login-sub-route"]') {
        return document.createElement('div') as Element
      }
      return null
    })

    expect(isOnLoginPage()).toBe(false)
  })

  it('returns false when neither login element is found', () => {
    // Mock that querySelector always returns null
    vi.mocked(document.querySelector).mockReturnValue(null)

    expect(isOnLoginPage()).toBe(false)
  })

  it('returns false when document is undefined', () => {
    // Mock document as undefined
    const originalDocument = global.document
    // @ts-ignore - intentionally setting document to undefined for testing
    global.document = undefined

    expect(isOnLoginPage()).toBe(false)

    global.document = originalDocument
  })
})
