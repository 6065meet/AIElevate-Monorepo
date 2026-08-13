import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { hideInitialLoader, showInitialLoader } from '../initialLoader'

describe('initialLoader helper', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('is a no-op when document is undefined', () => {
    const originalDocument = global.document
    // @ts-expect-error - intentionally setting document to undefined for testing
    global.document = undefined

    expect(() => showInitialLoader()).not.toThrow()
    expect(() => hideInitialLoader()).not.toThrow()

    global.document = originalDocument
  })

  it('show removes hidden, aria-hidden, and inert', () => {
    document.body.innerHTML =
      '<div id="initial-loader" hidden="true" aria-hidden="true" inert></div>'

    showInitialLoader()

    const loader = document.getElementById('initial-loader')
    expect(loader).not.toBeNull()
    expect(loader?.hasAttribute('hidden')).toBe(false)
    expect(loader?.hasAttribute('aria-hidden')).toBe(false)
    expect(loader?.hasAttribute('inert')).toBe(false)
  })

  it('hide applies hidden, aria-hidden, and inert', () => {
    document.body.innerHTML = '<div id="initial-loader"></div>'

    hideInitialLoader()

    const loader = document.getElementById('initial-loader')
    expect(loader).not.toBeNull()
    expect(loader?.getAttribute('hidden')).toBe('true')
    expect(loader?.getAttribute('aria-hidden')).toBe('true')
    expect(loader?.hasAttribute('inert')).toBe(true)
  })

  it('show creates the loader when missing', () => {
    document.body.innerHTML = '<div id="root"></div>'

    showInitialLoader()

    const loader = document.getElementById('initial-loader')
    expect(loader).not.toBeNull()
    expect(loader?.parentElement?.id).toBe('root')
    expect(loader?.querySelector('.initial-triple-dot')).not.toBeNull()
  })
})
