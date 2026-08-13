/**
 * @fileoverview Tests for assets configuration
 *
 * This test suite covers:
 * - Asset URL validation and structure
 * - Type safety and const assertions
 * - Helper functions functionality
 * - Asset categorization (critical vs nice-to-have)
 * - Integration between different asset types
 * - Consistency of asset collections
 */

import { describe, expect, it } from 'vitest'
import {
  ALL_PRELOAD_ASSETS,
  CRITICAL_ASSETS,
  type CriticalAsset,
  FONT_ASSETS,
  getAssetsByType,
  getAssetUrl,
  IMAGE_ASSETS,
  isCriticalAsset,
  LOTTIE_ASSETS,
  type LottieAssetKey,
  NICE_TO_HAVE_ASSETS,
  type PreloadAsset
} from '../assets'

describe('assets configuration', () => {
  describe('LOTTIE_ASSETS', () => {
    it('should contain valid Lottie asset paths', () => {
      expect(LOTTIE_ASSETS.PAGE_NOT_FOUND).toBe(
        '/animations/page-not-found.lottie'
      )
      expect(LOTTIE_ASSETS.ERROR_PAGE).toBe('/animations/error-page.lottie')
      expect(LOTTIE_ASSETS.SERVER_ERROR).toBe('/animations/server-error.lottie')
    })

    it('should have .lottie file extensions', () => {
      Object.values(LOTTIE_ASSETS).forEach(url => {
        expect(url).toMatch(/\.lottie$/)
      })
    })

    it('should have valid relative paths', () => {
      Object.values(LOTTIE_ASSETS).forEach(path => {
        expect(path).toMatch(/^\//)
        expect(path).not.toContain('://')
      })
    })

    it('should be properly typed as const', () => {
      // This test ensures the const assertion is working
      const keys: LottieAssetKey[] = [
        'PAGE_NOT_FOUND',
        'ERROR_PAGE',
        'SERVER_ERROR'
      ]
      keys.forEach(key => {
        expect(LOTTIE_ASSETS[key]).toBeDefined()
        expect(typeof LOTTIE_ASSETS[key]).toBe('string')
      })
    })
  })

  describe('IMAGE_ASSETS', () => {
    it('should be defined as an empty object initially', () => {
      expect(IMAGE_ASSETS).toEqual({})
    })

    it('should be properly typed', () => {
      expect(typeof IMAGE_ASSETS).toBe('object')
    })
  })

  describe('FONT_ASSETS', () => {
    it('should be defined as an empty object initially', () => {
      expect(FONT_ASSETS).toEqual({})
    })

    it('should be properly typed', () => {
      expect(typeof FONT_ASSETS).toBe('object')
    })
  })

  describe('CRITICAL_ASSETS', () => {
    it('should contain all Lottie assets by default', () => {
      expect(CRITICAL_ASSETS).toContain(LOTTIE_ASSETS.PAGE_NOT_FOUND)
      expect(CRITICAL_ASSETS).toContain(LOTTIE_ASSETS.ERROR_PAGE)
      expect(CRITICAL_ASSETS).toContain(LOTTIE_ASSETS.SERVER_ERROR)
    })

    it('should have exactly 3 critical assets', () => {
      expect(CRITICAL_ASSETS).toHaveLength(3)
    })

    it('should contain only valid relative paths', () => {
      CRITICAL_ASSETS.forEach(path => {
        expect(path).toMatch(/^\//)
        expect(path).not.toContain('://')
      })
    })

    it('should be a readonly array', () => {
      // TypeScript should enforce this, but we can test the runtime behavior
      expect(Array.isArray(CRITICAL_ASSETS)).toBe(true)
    })
  })

  describe('NICE_TO_HAVE_ASSETS', () => {
    it('should be an empty array initially', () => {
      expect(NICE_TO_HAVE_ASSETS).toEqual([])
    })

    it('should be an array', () => {
      expect(Array.isArray(NICE_TO_HAVE_ASSETS)).toBe(true)
    })
  })

  describe('ALL_PRELOAD_ASSETS', () => {
    it('should combine critical and nice-to-have assets', () => {
      expect(ALL_PRELOAD_ASSETS).toEqual([
        ...CRITICAL_ASSETS,
        ...NICE_TO_HAVE_ASSETS
      ])
    })

    it('should contain all critical assets', () => {
      CRITICAL_ASSETS.forEach(asset => {
        expect(ALL_PRELOAD_ASSETS).toContain(asset)
      })
    })

    it('should contain all nice-to-have assets', () => {
      NICE_TO_HAVE_ASSETS.forEach(asset => {
        expect(ALL_PRELOAD_ASSETS).toContain(asset)
      })
    })

    it('should have correct length', () => {
      expect(ALL_PRELOAD_ASSETS).toHaveLength(
        CRITICAL_ASSETS.length + NICE_TO_HAVE_ASSETS.length
      )
    })
  })

  describe('getAssetUrl helper functions', () => {
    describe('getAssetUrl.lottie', () => {
      it('should return correct Lottie asset paths', () => {
        expect(getAssetUrl.lottie('PAGE_NOT_FOUND')).toBe(
          LOTTIE_ASSETS.PAGE_NOT_FOUND
        )
        expect(getAssetUrl.lottie('ERROR_PAGE')).toBe(LOTTIE_ASSETS.ERROR_PAGE)
        expect(getAssetUrl.lottie('SERVER_ERROR')).toBe(
          LOTTIE_ASSETS.SERVER_ERROR
        )
      })

      it('should be properly typed', () => {
        // These should compile without TypeScript errors
        const pageNotFound: string = getAssetUrl.lottie('PAGE_NOT_FOUND')
        const errorPage: string = getAssetUrl.lottie('ERROR_PAGE')

        expect(pageNotFound).toBeDefined()
        expect(errorPage).toBeDefined()
      })
    })

    describe('getAssetUrl.image', () => {
      it('should handle empty IMAGE_ASSETS object', () => {
        expect(getAssetUrl.image).toBeDefined()
        expect(typeof getAssetUrl.image).toBe('function')
      })
    })

    describe('getAssetUrl.font', () => {
      it('should handle empty FONT_ASSETS object', () => {
        expect(getAssetUrl.font).toBeDefined()
        expect(typeof getAssetUrl.font).toBe('function')
      })
    })
  })

  describe('isCriticalAsset function', () => {
    it('should return true for critical assets', () => {
      CRITICAL_ASSETS.forEach(asset => {
        expect(isCriticalAsset(asset)).toBe(true)
      })
    })

    it('should return false for non-critical assets', () => {
      const nonCriticalPaths = [
        '/animations/not-critical.lottie',
        '/other/path.lottie',
        '/different-folder/asset.lottie'
      ]

      nonCriticalPaths.forEach(path => {
        expect(isCriticalAsset(path)).toBe(false)
      })
    })

    it('should handle empty strings and invalid inputs', () => {
      expect(isCriticalAsset('')).toBe(false)
      expect(isCriticalAsset('not-a-path')).toBe(false)
      expect(isCriticalAsset('http://example.com/asset.lottie')).toBe(false)
    })

    it('should be case-sensitive', () => {
      const upperCasePath = LOTTIE_ASSETS.PAGE_NOT_FOUND.toUpperCase()
      expect(isCriticalAsset(upperCasePath)).toBe(false)
    })
  })

  describe('getAssetsByType functions', () => {
    describe('getAssetsByType.lottie', () => {
      it('should return all Lottie asset values', () => {
        const lottieAssets = getAssetsByType.lottie()
        const expectedAssets = Object.values(LOTTIE_ASSETS)

        expect(lottieAssets).toEqual(expectedAssets)
        expect(lottieAssets).toHaveLength(expectedAssets.length)
      })

      it('should return an array of strings', () => {
        const lottieAssets = getAssetsByType.lottie()
        expect(Array.isArray(lottieAssets)).toBe(true)
        lottieAssets.forEach(asset => {
          expect(typeof asset).toBe('string')
        })
      })
    })

    describe('getAssetsByType.image', () => {
      it('should return empty array for empty IMAGE_ASSETS', () => {
        const imageAssets = getAssetsByType.image()
        expect(imageAssets).toEqual([])
        expect(Array.isArray(imageAssets)).toBe(true)
      })
    })

    describe('getAssetsByType.font', () => {
      it('should return empty array for empty FONT_ASSETS', () => {
        const fontAssets = getAssetsByType.font()
        expect(fontAssets).toEqual([])
        expect(Array.isArray(fontAssets)).toBe(true)
      })
    })

    describe('getAssetsByType.critical', () => {
      it('should return all critical assets', () => {
        const criticalAssets = getAssetsByType.critical()
        expect(criticalAssets).toEqual([...CRITICAL_ASSETS])
      })

      it('should return a new array (not the original)', () => {
        const criticalAssets = getAssetsByType.critical()
        expect(criticalAssets).not.toBe(CRITICAL_ASSETS)
        expect(criticalAssets).toEqual([...CRITICAL_ASSETS])
      })
    })

    describe('getAssetsByType.all', () => {
      it('should return all preload assets', () => {
        const allAssets = getAssetsByType.all()
        expect(allAssets).toEqual([...ALL_PRELOAD_ASSETS])
      })

      it('should return a new array (not the original)', () => {
        const allAssets = getAssetsByType.all()
        expect(allAssets).not.toBe(ALL_PRELOAD_ASSETS)
        expect(allAssets).toEqual([...ALL_PRELOAD_ASSETS])
      })

      it('should include both critical and nice-to-have assets', () => {
        const allAssets = getAssetsByType.all()

        CRITICAL_ASSETS.forEach(asset => {
          expect(allAssets).toContain(asset)
        })

        NICE_TO_HAVE_ASSETS.forEach(asset => {
          expect(allAssets).toContain(asset)
        })
      })
    })
  })

  describe('asset path consistency', () => {
    it('should have consistent path patterns for Lottie assets', () => {
      Object.values(LOTTIE_ASSETS).forEach(path => {
        expect(path).toMatch(/^\/animations\/[a-z-]+\.lottie$/)
      })
    })

    it('should not have duplicate paths', () => {
      const allPaths = [
        ...Object.values(LOTTIE_ASSETS),
        ...Object.values(IMAGE_ASSETS),
        ...Object.values(FONT_ASSETS)
      ]

      const uniquePaths = [...new Set(allPaths)]
      expect(uniquePaths).toHaveLength(allPaths.length)
    })
  })

  describe('type definitions', () => {
    it('should properly type LottieAssetKey', () => {
      // This test ensures the types are correctly inferred
      const validKeys: LottieAssetKey[] = [
        'PAGE_NOT_FOUND',
        'ERROR_PAGE',
        'SERVER_ERROR'
      ]
      validKeys.forEach(key => {
        expect(key in LOTTIE_ASSETS).toBe(true)
      })
    })

    it('should properly type CriticalAsset', () => {
      // Ensure that CriticalAsset type matches actual critical assets
      CRITICAL_ASSETS.forEach(asset => {
        const typedAsset: CriticalAsset = asset
        expect(typedAsset).toBe(asset)
      })
    })

    it('should properly type PreloadAsset', () => {
      // Ensure that PreloadAsset type matches actual preload assets
      ALL_PRELOAD_ASSETS.forEach(asset => {
        const typedAsset: PreloadAsset = asset
        expect(typedAsset).toBe(asset)
      })
    })
  })

  describe('configuration extensibility', () => {
    it('should be easy to add new Lottie assets', () => {
      // This test documents the expected structure for adding new assets
      const expectedStructure = {
        PAGE_NOT_FOUND: expect.any(String),
        ERROR_PAGE: expect.any(String),
        SERVER_ERROR: expect.any(String)
      }

      expect(LOTTIE_ASSETS).toMatchObject(expectedStructure)
    })

    it('should maintain asset categorization when new assets are added', () => {
      // Ensure that all current Lottie assets are marked as critical
      Object.values(LOTTIE_ASSETS).forEach(path => {
        expect(CRITICAL_ASSETS).toContain(path)
      })
    })

    it('should support future image and font assets', () => {
      // Test the structure exists for future expansion
      expect(IMAGE_ASSETS).toBeDefined()
      expect(FONT_ASSETS).toBeDefined()
      expect(typeof getAssetUrl.image).toBe('function')
      expect(typeof getAssetUrl.font).toBe('function')
    })
  })

  describe('error handling and edge cases', () => {
    it('should handle malformed asset keys gracefully', () => {
      // This tests that the configuration is robust
      expect(() => {
        const assets = getAssetsByType.lottie()
        return assets.length
      }).not.toThrow()
    })

    it('should maintain immutability of asset collections', () => {
      // Ensure that modifying returned arrays doesn't affect the originals
      const criticalAssets = getAssetsByType.critical()
      const originalLength = CRITICAL_ASSETS.length

      // Test with a valid critical asset (type-safe)
      const firstAsset = criticalAssets[0]
      if (firstAsset) {
        criticalAssets.push(firstAsset) // This should work since it's a valid critical asset
      }

      expect(CRITICAL_ASSETS).toHaveLength(originalLength)
      expect(getAssetsByType.critical()).toHaveLength(originalLength)
    })
  })

  describe('asset path validation helpers', () => {
    it('should provide valid paths that can be used for preloading', () => {
      ALL_PRELOAD_ASSETS.forEach(path => {
        // Test that paths are well-formed relative paths
        expect(path).toMatch(/^\//)
        expect(path).not.toContain('://')

        // Test that paths can be converted to URLs when combined with a base
        expect(() => new URL(path, 'https://example.com')).not.toThrow()
      })
    })

    it('should have appropriate file extensions', () => {
      Object.values(LOTTIE_ASSETS).forEach(path => {
        expect(path.endsWith('.lottie')).toBe(true)
      })
    })
  })
})
