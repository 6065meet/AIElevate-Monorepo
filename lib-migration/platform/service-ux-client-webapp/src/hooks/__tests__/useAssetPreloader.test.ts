import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { LOTTIE_ASSETS } from '../../config/assets'
import { AssetPreloader, useAssetPreloader } from '../useAssetPreloader'

// Mock fetch
// global.fetch = vi.fn()

describe('useAssetPreloader', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    environment = testContext.createEnvironment()

    // Set up default axios mocks for common endpoints
    environment.spies.axiosMockAdapter
      .onGet('/api/organizations')
      .reply(200, [])
    environment.spies.axiosMockAdapter
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.axiosMockAdapter
      .onAny()
      .reply(404, { error: 'Not mocked' })

    vi.clearAllMocks()
    // Reset the singleton instance
    ;(AssetPreloader as any).instance = undefined
  })

  it('should preload lottie asset successfully with GET request', async () => {
    const mockResponse = { ok: true, status: 200 }
    ;(global.fetch as any).mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useAssetPreloader(), { wrapper })
    const testUrl = LOTTIE_ASSETS.PAGE_NOT_FOUND

    await act(async () => {
      await result.current.preloadAsset(testUrl)
    })

    expect(global.fetch).toHaveBeenCalledWith(
      testUrl,
      expect.objectContaining({
        method: 'GET',
        mode: 'cors',
        cache: 'force-cache'
      })
    )

    expect(result.current.isAssetLoaded(testUrl)).toBe(true)
    expect(result.current.getPreloadState(testUrl)).toEqual({
      isLoaded: true,
      error: false
    })
  })
  it('should preload jpg asset successfully with HEAD request', async () => {
    const mockResponse = { ok: true, status: 200 }
    ;(global.fetch as any).mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useAssetPreloader(), { wrapper })
    const testUrl = 'http://example.com/image.jpg'

    await act(async () => {
      await result.current.preloadAsset(testUrl)
    })

    expect(global.fetch).toHaveBeenCalledWith(
      testUrl,
      expect.objectContaining({
        method: 'HEAD',
        mode: 'cors',
        cache: 'force-cache'
      })
    )

    expect(result.current.isAssetLoaded(testUrl)).toBe(true)
    expect(result.current.getPreloadState(testUrl)).toEqual({
      isLoaded: true,
      error: false
    })
  })

  it('should handle preload errors gracefully', async () => {
    const mockError = new Error('Network error')
    ;(global.fetch as any).mockRejectedValue(mockError)

    const { result } = renderHook(() => useAssetPreloader(), { wrapper })
    const testUrl = LOTTIE_ASSETS.ERROR_PAGE

    await act(async () => {
      try {
        await result.current.preloadAsset(testUrl)
      } catch (error) {
        // Expected to throw
      }
    })

    expect(result.current.isAssetLoaded(testUrl)).toBe(false)
    expect(result.current.getPreloadState(testUrl)).toEqual({
      isLoaded: false,
      error: true
    })
  })

  it('should return existing promise for concurrent preload requests', async () => {
    const mockResponse = { ok: true, status: 200 }
    ;(global.fetch as any).mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useAssetPreloader(), { wrapper })
    const testUrl = LOTTIE_ASSETS.PAGE_NOT_FOUND

    // Start two preload requests concurrently
    const promise1 = result.current.preloadAsset(testUrl)
    const promise2 = result.current.preloadAsset(testUrl)

    await act(async () => {
      await Promise.all([promise1, promise2])
    })

    // Should only call fetch once due to promise deduplication
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('should use singleton pattern correctly', () => {
    const instance1 = AssetPreloader.getInstance()
    const instance2 = AssetPreloader.getInstance()

    expect(instance1).toBe(instance2)
  })

  describe('Link preloading', () => {
    beforeEach(() => {
      // Clear any existing preload links
      document.head.innerHTML = ''
    })

    it('should preload asset using link element when type is "link"', async () => {
      const { result } = renderHook(() => useAssetPreloader(), { wrapper })
      const testUrl = 'http://example.com/image.jpg'

      // Mock the link element to simulate successful load
      const originalCreateElement = document.createElement.bind(document)
      document.createElement = vi.fn((tagName: string) => {
        if (tagName === 'link') {
          const link = originalCreateElement(tagName) as HTMLLinkElement
          // Simulate successful load immediately when onload is set
          Object.defineProperty(link, 'onload', {
            set: function (handler) {
              this._onload = handler
              if (handler) {
                setTimeout(() => handler(new Event('load')), 0)
              }
            },
            get: function () {
              return this._onload
            }
          })
          return link
        }
        return originalCreateElement(tagName)
      })

      await act(async () => {
        await result.current.preloadAsset(testUrl, 'link')
      })

      // Check that a link element was created
      const preloadLink = document.querySelector('link[rel="preload"]')
      expect(preloadLink).toBeTruthy()
      expect(preloadLink?.getAttribute('href')).toBe(testUrl)
      expect(preloadLink?.getAttribute('as')).toBe('fetch')
      expect(preloadLink?.getAttribute('crossorigin')).toBe('anonymous')

      expect(result.current.isAssetLoaded(testUrl)).toBe(true)
      expect(result.current.getPreloadState(testUrl)).toEqual({
        isLoaded: true,
        error: false
      })

      // Restore mocks
      document.createElement = originalCreateElement
    })

    it('should not create duplicate link elements for same URL', async () => {
      const { result } = renderHook(() => useAssetPreloader(), { wrapper })
      const testUrl = 'http://example.com/image.jpg'

      // Mock the link element to simulate successful load
      const originalCreateElement = document.createElement.bind(document)
      document.createElement = vi.fn((tagName: string) => {
        if (tagName === 'link') {
          const link = originalCreateElement(tagName) as HTMLLinkElement
          // Simulate successful load immediately when onload is set
          Object.defineProperty(link, 'onload', {
            set: function (handler) {
              this._onload = handler
              if (handler) {
                setTimeout(() => handler(new Event('load')), 0)
              }
            },
            get: function () {
              return this._onload
            }
          })
          return link
        }
        return originalCreateElement(tagName)
      })

      // Create first preload
      await act(async () => {
        await result.current.preloadAsset(testUrl, 'link')
      })

      const initialLinkCount = document.querySelectorAll(
        'link[rel="preload"]'
      ).length

      // Try to preload the same URL again
      await act(async () => {
        await result.current.preloadAsset(testUrl, 'link')
      })

      const finalLinkCount = document.querySelectorAll(
        'link[rel="preload"]'
      ).length
      expect(finalLinkCount).toBe(initialLinkCount)

      // Restore mocks
      document.createElement = originalCreateElement
    })

    it('should handle link preload errors', async () => {
      const { result } = renderHook(() => useAssetPreloader(), { wrapper })
      const testUrl = 'http://example.com/nonexistent.jpg'

      // Mock the link element to simulate an error
      const originalCreateElement = document.createElement.bind(document)
      document.createElement = vi.fn((tagName: string) => {
        if (tagName === 'link') {
          const link = originalCreateElement(tagName) as HTMLLinkElement
          // Simulate error immediately when onerror is set
          Object.defineProperty(link, 'onerror', {
            set: function (handler) {
              this._onerror = handler
              if (handler) {
                setTimeout(() => handler(new Event('error')), 0)
              }
            },
            get: function () {
              return this._onerror
            }
          })
          return link
        }
        return originalCreateElement(tagName)
      })

      await act(async () => {
        try {
          await result.current.preloadAsset(testUrl, 'link')
        } catch (error) {
          // Expected to throw
        }
      })

      expect(result.current.isAssetLoaded(testUrl)).toBe(false)
      expect(result.current.getPreloadState(testUrl)).toEqual({
        isLoaded: false,
        error: true
      })

      // Restore mocks
      document.createElement = originalCreateElement
    })

    it('should add critical preload links via static method', () => {
      const criticalAssets = [
        'http://example.com/critical1.jpg',
        'http://example.com/critical2.png',
        'http://example.com/critical3.svg'
      ]

      AssetPreloader.addCriticalPreloadLinks(criticalAssets, console.warn)

      criticalAssets.forEach(url => {
        const preloadLink = document.querySelector(`link[href="${url}"]`)
        expect(preloadLink).toBeTruthy()
        expect(preloadLink?.getAttribute('rel')).toBe('preload')
        expect(preloadLink?.getAttribute('as')).toBe('fetch')
        expect(preloadLink?.getAttribute('crossorigin')).toBe('anonymous')
      })
    })

    it('should not duplicate critical preload links', () => {
      const criticalAssets = ['http://example.com/critical.jpg']

      // Add links first time
      AssetPreloader.addCriticalPreloadLinks(criticalAssets, console.warn)
      const initialLinkCount = document.querySelectorAll(
        'link[rel="preload"]'
      ).length

      // Try to add the same links again
      AssetPreloader.addCriticalPreloadLinks(criticalAssets, console.warn)
      const finalLinkCount = document.querySelectorAll(
        'link[rel="preload"]'
      ).length

      expect(finalLinkCount).toBe(initialLinkCount)
    })

    it('should handle errors gracefully in addCriticalPreloadLinks', () => {
      // Mock console.warn to check if error is logged
      const consoleWarnSpy = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => {})

      // Mock document.createElement to throw an error
      const originalCreateElement = document.createElement
      document.createElement = vi.fn(() => {
        throw new Error('DOM manipulation failed')
      })

      // Should not throw an error
      expect(() => {
        AssetPreloader.addCriticalPreloadLinks(
          ['http://example.com/test.jpg'],
          console.warn
        )
      }).not.toThrow()

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        'Failed to add critical preload links:',
        expect.any(Error)
      )

      // Restore mocks
      document.createElement = originalCreateElement
      consoleWarnSpy.mockRestore()
    })

    it('should resolve immediately when preload link already exists in DOM', async () => {
      const testUrl = 'http://example.com/existing.jpg'

      // Manually add a preload link to the DOM
      const existingLink = document.createElement('link')
      existingLink.rel = 'preload'
      existingLink.href = testUrl
      existingLink.as = 'fetch'
      existingLink.crossOrigin = 'anonymous'
      document.head.appendChild(existingLink)

      const { result } = renderHook(() => useAssetPreloader(), { wrapper })

      const startTime = Date.now()
      await act(async () => {
        await result.current.preloadAsset(testUrl, 'link')
      })
      const endTime = Date.now()

      // Should resolve quickly since link already exists
      expect(endTime - startTime).toBeLessThan(100)
      expect(result.current.isAssetLoaded(testUrl)).toBe(true)
    })
  })
})
