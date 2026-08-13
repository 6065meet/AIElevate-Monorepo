/**
 * Centralized configuration for critical assets that need to be preloaded
 * This ensures consistency across the application and makes it easy to manage URLs
 */

export const LOTTIE_ASSETS = {
  // 404 Page Animation
  PAGE_NOT_FOUND: '/animations/page-not-found.lottie',

  // Error Page Animation
  ERROR_PAGE: '/animations/error-page.lottie',

  // Server Error Animation
  SERVER_ERROR: '/animations/server-error.lottie'

  // Add more Lottie animations here as needed
  // LOADING_SPINNER: 'https://lottie.host/...',
  // SUCCESS_ANIMATION: 'https://lottie.host/...',
} as const

export const IMAGE_ASSETS = {
  // Add critical images here
  // LOGO: 'https://example.com/logo.png',
  // HERO_IMAGE: 'https://example.com/hero.jpg',
} as const

export const FONT_ASSETS = {
  // Add critical fonts here
  // PRIMARY_FONT: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
} as const

/**
 * All critical assets that should be preloaded immediately when the app starts
 * These assets are essential for core functionality and error handling
 */
export const CRITICAL_ASSETS = [
  LOTTIE_ASSETS.PAGE_NOT_FOUND,
  LOTTIE_ASSETS.ERROR_PAGE,
  LOTTIE_ASSETS.SERVER_ERROR
  // Add other critical assets here as needed
] as const

/**
 * Assets that should be preloaded but are not critical (can fail without breaking core functionality)
 */
export const NICE_TO_HAVE_ASSETS = [
  // Add non-critical assets here
] as const

/**
 * All assets that should be preloaded (critical + nice-to-have)
 */
export const ALL_PRELOAD_ASSETS = [
  ...CRITICAL_ASSETS,
  ...NICE_TO_HAVE_ASSETS
] as const

/**
 * Type definitions for asset categories
 */
export type LottieAssetKey = keyof typeof LOTTIE_ASSETS
export type ImageAssetKey = keyof typeof IMAGE_ASSETS
export type FontAssetKey = keyof typeof FONT_ASSETS
export type CriticalAsset = (typeof CRITICAL_ASSETS)[number]
export type PreloadAsset = (typeof ALL_PRELOAD_ASSETS)[number]

/**
 * Helper functions to get assets by category
 */
export const getAssetUrl = {
  lottie: (key: LottieAssetKey) => LOTTIE_ASSETS[key],
  image: (key: ImageAssetKey) => IMAGE_ASSETS[key],
  font: (key: FontAssetKey) => FONT_ASSETS[key]
} as const

/**
 * Check if an asset URL is considered critical
 */
export const isCriticalAsset = (url: string): url is CriticalAsset => {
  return CRITICAL_ASSETS.includes(url as CriticalAsset)
}

/**
 * Get all assets of a specific type
 */
export const getAssetsByType = {
  lottie: () => Object.values(LOTTIE_ASSETS),
  image: () => Object.values(IMAGE_ASSETS),
  font: () => Object.values(FONT_ASSETS),
  critical: () => [...CRITICAL_ASSETS],
  all: () => [...ALL_PRELOAD_ASSETS]
} as const
