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
  SERVER_ERROR:
    'data:image/webp;base64,UklGRlIHAABXRUJQVlA4IEYHAACwNQCdASriAKoAPpFCm0klpCKhLBTp2LASCU3bq8O2Xjzr6+5/vHPX+HyCX2/RHlE9Xe3v8xfmzem3ek/Qr6Y3IM/FWZ4+K+O6Dvodm5b1pvPz/rqg0l48Cb8369pPjpqlSPlqdHjHuto8onaqhmajbhdyHX/25SXtO5sYHlCwHnCeee5V7xQ6QhqrEM5XTtfWflnXKAtNmj3UhrE3zRNI0IPlBD0tt8afidCR/63q99F91ZxTQuwWNNDDwQaTEW10wY+RwG54LrZgurbaWfhY9zX0m+EUPVc1TnWZU+z/rHwjAqCLR8CvACPg9CbkwXOG6RlgStwPkJJBK8D2M57n7UjVNi0+/v40dkna/erK57iDu5zQx3z9ubQcWlAYhLm+NJ38LrLXmH9bOGILjZSFe8CUZNptLbQV3cGKUzqHExxrDjZpAv+WY75T0M4s8rW7YYmwv9rlZsLhSZFYPUzefqUr0EEbQxL0Ot26O2GeamfxeYo27ZBJPJXL8jB54ItOTCVAJgedn4LUvcVZxpRokaWv0+l0M58PiSl9cIBfAkaIzBGZOL1omGkwOiED5M1JNYCDe0AA/vshgFMkpQTnHG6de0wY41qCD7IpnkBfzjEWpQ2zGcKhM+iVsuUrK4dj6eVYE3D9XzTuADDLGdDh1S6nfgYKTt3zfU5lttTU5Z4+hVeLTD7XEjZvcmBxqVRu8aLpzRN34jyDAcHX+UrVibDAueXqGjF9ShfWl4JqbUBnm9qALwpJMNagEaD1alwI7YQC7sCYettYbDXNVQiImjDYnoXnHNxNQV0g8dF9hLcIDjbfLEkEJso2H9+Bo5gbZO/FZ7H+4/PG3yNYlmm2wHFcZmyDGAaga7CcclIHm5k+q+cvzwsBpBSVD+qzpbQsax9K3yCN9GRYU9rGlieq1ct9BWUkewbh8KwtVsleeLlXyFe0t7wFSIdRTY5+2w8A2MJxOR9U2fhHlK4Iz2NAkHWHkbgAP2HPm+maCluAOJHK8AKQkyNNN6lJJdTxMgOwpI+N0DMGql6Wm3fv2swOIkF7hjaN/WO2+3x6WJ71hevzbdLl0gZ7yvMKpvGgg6UKR3/tVOSTNsOKuTMh+WjoASGcpau6sGImLMdXhWJyMSk41fsShdfHe16+xNKpSznDka43lcXpEoJMsnnA+8VLZEFRMPZlE7C9/3QXnhxTJ/Et/cUVcxEmpqnGu9mVsCn4vfBteRlA9EvUt6O2TkKWSOYmL41VwUKbCrIFUXo4PS83GQLGdowOdhOC7OjDhLZ6lGJoABvewqFdfBXXTus1cxEoq6FgqdZMa37PiN/zcdEIgIdpsOUmo8tmqOk3VIXKtpF4du9Cp9KP+X+x7F1nn7frkGQkp6Kmqrslq7OwDc+6j/8ld8+Yo5nwqWL4o+1btO1P4FAy7A8cvMQmqsgcAXAsEcn11ZG2cGmHCFeTCs8eFM+uulhPWfahTER/oCyYeZ7njrZkIgQmACE7dvq+GBqKaGuURgYT3VC4DUz1TCVMdi7c19y7WugGYmR1VDheWgCBdx+91+0gB65ojpMRRfXqLW/HzdoFml0FzDSzWgtoGojANr46QWxuOBRzEgpJb+p31dCyhoXH7A0ysSfVWFF55ZNNNbakJq5WKzxFZoUAHbVN0Vtgf30iVdsFTr1FnqMJ0jqLIUWgCZ8pNpJ0fz8/JbjjjrGIklYA9xX/TIjmWdM/o6/zsPoK1ti1fOtTRHaTZkMVg+0u82Zt6vVK+TDkboDIkraYy+5B5LpQWVJGyca/bAdoJ/60WtIPYEyVNwNhTQR2a1IFDbgFeM1aFjX9obDC386FdZx2LwqpbU/wrllJj5sdpoQrO1/jBcCUGUaQECASIGjBZqj50aY7rlCF9rz/4i6kFv4f6oWe6eOuWhBT5M7lWV6n+GU2Iz8nqGEG8ZZjiLTlhwc9St3bVy8OeLq5adK8NPtgsVJq860ECjNhMVt9Np/HKudAJwLiE42dIf+yCKCNCNWRKi3m6O9FYXNhdhqW311+Pb927+FiReDFdSE2m5tVV5LlXYONQztSFkm35dnehOUU1ngJzByD7a97ljVWnqTaTz2RpZSqXem+8Ra/m2PeikL/TPe4Dgx6t0W+klH35m9ryJACkzBIuDEke+z6SB6xChRsZxsCw1dpQrY+cPDBaZLT87OGQeDVXLmR3Ys5k3dQHT7THg6XAz64e6PZUCVGpPsG45zjiwA7dFq60KwP5+yBSEac6YVc0pz1anZcqXsYed6BoFBDiCm+twqQ7jLdyIWYiAFEzszSC22CTex/5vbm2wZ1tTW+RXRKHt3/Qqoub3PsHo2qep/XjPKrhDQ+MRev0EZLpHpwF91obQKl1DfkHQ0JDnCH/m3WlS+vCtPw2vYJb97pTXBLs1AWzFhvr+yj1dIZ/DP5R1lFrqIYK4Ba8J2V5FY0ybu/jFnYZ4OBbl7hBHVj4ZTUMhxO+CkswAAAAAAAAAAAAA=='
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
