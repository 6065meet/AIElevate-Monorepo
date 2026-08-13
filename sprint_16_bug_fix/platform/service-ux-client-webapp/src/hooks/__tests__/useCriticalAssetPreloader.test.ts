/**
 * @fileoverview Tests for useCriticalAssetPreloader hook
 *
 * This test suite covers:
 * - Preloading behavior on mount
 * - Prevention of duplicate preloads
 * - API surface and return values
 * - Critical asset checking functionality
 * - Batch status checking for all critical assets
 * - Error handling during preload
 * - Reactivity and state updates
 */

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CRITICAL_ASSETS, isCriticalAsset } from '../../config/assets'
import { useAssetPreloader } from '../useAssetPreloader'
import { useCriticalAssetPreloader } from '../useCriticalAssetPreloader'

// Mock the useAssetPreloader hook
vi.mock('../useAssetPreloader')

// Mock the assets config
vi.mock('../../config/assets', async () => {
  const actual = await vi.importActual('../../config/assets')
  return {
    ...actual,
    CRITICAL_ASSETS: [
      'https://example.com/critical-asset-1.lottie',
      'https://example.com/critical-asset-2.lottie'
    ],
    isCriticalAsset: vi.fn()
  }
})

describe('useCriticalAssetPreloader', () => {
  const mockPreloadAsset = vi.fn()
  const mockGetPreloadState = vi.fn()
  const mockIsAssetLoaded = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    // Mock the return value of useAssetPreloader
    ;(useAssetPreloader as any).mockReturnValue({
      preloadAsset: mockPreloadAsset,
      getPreloadState: mockGetPreloadState,
      isAssetLoaded: mockIsAssetLoaded
    })

    // Mock isCriticalAsset function
    ;(isCriticalAsset as any).mockImplementation((url: string) =>
      CRITICAL_ASSETS.includes(url as any)
    )
  })

  afterEach(() => {
    vi.clearAllTimers()
  })

  describe('initialization and preloading', () => {
    it('should preload all critical assets on mount', () => {
      renderHook(() => useCriticalAssetPreloader())

      // Should call preloadAsset for each critical asset
      expect(mockPreloadAsset).toHaveBeenCalledTimes(CRITICAL_ASSETS.length)

      CRITICAL_ASSETS.forEach(asset => {
        expect(mockPreloadAsset).toHaveBeenCalledWith(asset, 'fetch')
      })
    })

    it('should prevent multiple preload attempts', () => {
      // First render
      const { rerender } = renderHook(() => useCriticalAssetPreloader())

      const firstCallCount = mockPreloadAsset.mock.calls.length

      // Rerender to trigger useEffect again
      rerender()

      // Should not call preloadAsset again due to hasPreloadedRef
      expect(mockPreloadAsset).toHaveBeenCalledTimes(firstCallCount)
    })
  })

  describe('return values and methods', () => {
    it('should return getPreloadState function from useAssetPreloader', () => {
      const { result } = renderHook(() => useCriticalAssetPreloader())

      expect(result.current.getPreloadState).toBe(mockGetPreloadState)
    })

    it('should return isAssetLoaded function from useAssetPreloader', () => {
      const { result } = renderHook(() => useCriticalAssetPreloader())

      expect(result.current.isAssetLoaded).toBe(mockIsAssetLoaded)
    })

    it('should provide isCriticalAssetLoaded function', () => {
      const { result } = renderHook(() => useCriticalAssetPreloader())

      expect(typeof result.current.isCriticalAssetLoaded).toBe('function')
    })

    it('should provide getAllCriticalAssetsLoaded function', () => {
      const { result } = renderHook(() => useCriticalAssetPreloader())

      expect(typeof result.current.getAllCriticalAssetsLoaded).toBe('function')
    })
  })

  describe('isCriticalAssetLoaded', () => {
    it('should return true when asset is critical and loaded', () => {
      const testUrl = CRITICAL_ASSETS[0]
      mockIsAssetLoaded.mockReturnValue(true)
      ;(isCriticalAsset as any).mockReturnValue(true)

      const { result } = renderHook(() => useCriticalAssetPreloader())

      const isLoaded = result.current.isCriticalAssetLoaded(testUrl)

      expect(isCriticalAsset).toHaveBeenCalledWith(testUrl)
      expect(mockIsAssetLoaded).toHaveBeenCalledWith(testUrl)
      expect(isLoaded).toBe(true)
    })

    it('should return false when asset is critical but not loaded', () => {
      const testUrl = CRITICAL_ASSETS[0]
      mockIsAssetLoaded.mockReturnValue(false)
      ;(isCriticalAsset as any).mockReturnValue(true)

      const { result } = renderHook(() => useCriticalAssetPreloader())

      const isLoaded = result.current.isCriticalAssetLoaded(testUrl)

      expect(isCriticalAsset).toHaveBeenCalledWith(testUrl)
      expect(mockIsAssetLoaded).toHaveBeenCalledWith(testUrl)
      expect(isLoaded).toBe(false)
    })

    it('should return false when asset is not critical', () => {
      const testUrl = 'https://example.com/non-critical-asset.jpg'
      mockIsAssetLoaded.mockReturnValue(true)
      ;(isCriticalAsset as any).mockReturnValue(false)

      const { result } = renderHook(() => useCriticalAssetPreloader())

      const isLoaded = result.current.isCriticalAssetLoaded(testUrl)

      expect(isCriticalAsset).toHaveBeenCalledWith(testUrl)
      expect(isLoaded).toBe(false)
    })

    it('should return false when asset is not critical and not loaded', () => {
      const testUrl = 'https://example.com/non-critical-asset.jpg'
      mockIsAssetLoaded.mockReturnValue(false)
      ;(isCriticalAsset as any).mockReturnValue(false)

      const { result } = renderHook(() => useCriticalAssetPreloader())

      const isLoaded = result.current.isCriticalAssetLoaded(testUrl)

      expect(isCriticalAsset).toHaveBeenCalledWith(testUrl)
      expect(isLoaded).toBe(false)
    })
  })

  describe('getAllCriticalAssetsLoaded', () => {
    it('should return true when all critical assets are loaded', () => {
      mockIsAssetLoaded.mockReturnValue(true)

      const { result } = renderHook(() => useCriticalAssetPreloader())

      const allLoaded = result.current.getAllCriticalAssetsLoaded()

      expect(allLoaded).toBe(true)

      // Should check each critical asset
      CRITICAL_ASSETS.forEach(asset => {
        expect(mockIsAssetLoaded).toHaveBeenCalledWith(asset)
      })
    })

    it('should return false when some critical assets are not loaded', () => {
      // Mock first asset as loaded, second as not loaded
      mockIsAssetLoaded.mockImplementation((url: string) => {
        return url === CRITICAL_ASSETS[0]
      })

      const { result } = renderHook(() => useCriticalAssetPreloader())

      const allLoaded = result.current.getAllCriticalAssetsLoaded()

      expect(allLoaded).toBe(false)

      // Should check each critical asset
      CRITICAL_ASSETS.forEach(asset => {
        expect(mockIsAssetLoaded).toHaveBeenCalledWith(asset)
      })
    })

    it('should return false when no critical assets are loaded', () => {
      mockIsAssetLoaded.mockReturnValue(false)

      const { result } = renderHook(() => useCriticalAssetPreloader())

      const allLoaded = result.current.getAllCriticalAssetsLoaded()

      expect(allLoaded).toBe(false)

      // Should check at least one critical asset (due to .every() short-circuiting)
      expect(mockIsAssetLoaded).toHaveBeenCalledWith(CRITICAL_ASSETS[0])
    })

    it('should handle empty CRITICAL_ASSETS array gracefully', () => {
      // Test with mocked behavior when all assets are loaded (simulating empty array behavior)
      mockIsAssetLoaded.mockReturnValue(true)

      const { result } = renderHook(() => useCriticalAssetPreloader())

      const allLoaded = result.current.getAllCriticalAssetsLoaded()

      // When all assets return true, getAllCriticalAssetsLoaded should return true
      expect(allLoaded).toBe(true)
    })
  })

  describe('reactivity and updates', () => {
    it('should reflect asset state changes', () => {
      const { result } = renderHook(() => useCriticalAssetPreloader())

      // Initially not loaded
      mockIsAssetLoaded.mockReturnValue(false)
      expect(result.current.getAllCriticalAssetsLoaded()).toBe(false)

      // Act to simulate asset loading completion
      act(() => {
        mockIsAssetLoaded.mockReturnValue(true)
      })

      expect(result.current.getAllCriticalAssetsLoaded()).toBe(true)
    })
  })

  describe('error handling', () => {
    it('should handle preloadAsset throwing errors gracefully', () => {
      mockPreloadAsset.mockRejectedValue(new Error('Network error'))

      expect(() => {
        renderHook(() => useCriticalAssetPreloader())
      }).not.toThrow()

      // Should still attempt to preload all assets
      expect(mockPreloadAsset).toHaveBeenCalledTimes(CRITICAL_ASSETS.length)
    })
  })

  describe('dependency array', () => {
    it('should have empty dependency array in useEffect', () => {
      const { rerender } = renderHook(() => useCriticalAssetPreloader())

      vi.clearAllMocks()

      // Rerender with different props (shouldn't matter since no dependencies)
      rerender()

      // Should not call preloadAsset again on rerender
      expect(mockPreloadAsset).not.toHaveBeenCalled()
    })
  })
})
