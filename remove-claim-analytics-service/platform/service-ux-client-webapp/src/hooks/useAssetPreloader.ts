import { useCallback, useState } from 'react'
import { useDebugLog } from './useDebugLog'

interface PreloadState {
  isLoaded: boolean
  error: boolean
}

interface AssetPreloaderHook {
  preloadAsset: (url: string, type?: 'fetch' | 'link') => Promise<void>
  getPreloadState: (url: string) => PreloadState
  isAssetLoaded: (url: string) => boolean
}

type LoggerFunction = (...args: Parameters<typeof console.warn>) => void

class AssetPreloader {
  private static instance: AssetPreloader
  private preloadedAssets: Map<string, PreloadState> = new Map()
  private preloadPromises: Map<string, Promise<void>> = new Map()
  private logger: LoggerFunction | null = null

  public static getInstance(): AssetPreloader {
    if (!AssetPreloader.instance) {
      AssetPreloader.instance = new AssetPreloader()
    }
    return AssetPreloader.instance
  }

  setLogger(logger: LoggerFunction): void {
    this.logger = logger
  }

  async preloadAsset(
    url: string,
    type: 'fetch' | 'link' = 'fetch'
  ): Promise<void> {
    // Return existing promise if already preloading
    if (this.preloadPromises.has(url)) {
      const existingPromise = this.preloadPromises.get(url)
      if (existingPromise) {
        return existingPromise
      }
    }

    // Return immediately if already loaded successfully
    if (this.preloadedAssets.get(url)?.isLoaded) {
      return Promise.resolve()
    }

    const promise = this.performPreload(url, type)
    this.preloadPromises.set(url, promise)

    try {
      await promise
    } finally {
      this.preloadPromises.delete(url)
    }
  }

  private async performPreload(
    url: string,
    type: 'fetch' | 'link'
  ): Promise<void> {
    try {
      this.preloadedAssets.set(url, { isLoaded: false, error: false })

      if (type === 'fetch') {
        // For Lottie files, we might want to fetch the full content
        if (url.endsWith('.lottie')) {
          const response = await fetch(url, {
            mode: 'cors',
            method: 'GET',
            cache: 'force-cache' // Use cache if available
          })
          if (!response.ok) {
            throw new Error(
              `Failed to preload lottie asset ${url}: ${response.status}`
            )
          }
        } else {
          // Use fetch for more control and error handling
          const response = await fetch(url, {
            method: 'HEAD', // Only check if resource exists
            mode: 'cors',
            cache: 'force-cache' // Use cache if available
          })

          if (!response.ok) {
            throw new Error(
              `Failed to preload asset ${url}: ${response.status}`
            )
          }
        }
      } else {
        // Use link preload for browser-native preloading
        await this.createLinkPreload(url)
      }

      this.preloadedAssets.set(url, { isLoaded: true, error: false })
    } catch (error) {
      const message = `Failed to preload asset ${url}:`
      if (this.logger) {
        this.logger(message, error)
      }
      this.preloadedAssets.set(url, { isLoaded: false, error: true })
      throw error
    }
  }

  private async createLinkPreload(url: string): Promise<void> {
    return await new Promise((resolve, reject) => {
      // Check if preload link already exists
      const existingLink = document.querySelector(`link[href="${url}"]`)
      if (existingLink) {
        resolve()
        return
      }

      const link = document.createElement('link')
      link.rel = 'preload'
      link.href = url
      link.as = 'fetch'
      link.crossOrigin = 'anonymous'

      link.onload = () => resolve()
      link.onerror = () => reject(new Error(`Failed to preload ${url}`))

      document.head.appendChild(link)
    })
  }

  /**
   * Add HTML preload links for critical assets early in the page load
   * This should be called as early as possible
   */
  static addCriticalPreloadLinks(
    criticalAssets: readonly string[],
    warn?: LoggerFunction
  ): void {
    try {
      criticalAssets.forEach(url => {
        // Check if preload link already exists
        const existingLink = document.querySelector(`link[href="${url}"]`)
        if (existingLink) return

        const link = document.createElement('link')
        link.rel = 'preload'
        link.href = url
        link.as = 'fetch'
        link.crossOrigin = 'anonymous'

        document.head.appendChild(link)
      })
    } catch (error) {
      // Use provided warn logger if available, otherwise fallback to console.warn
      if (warn) {
        warn('Failed to add critical preload links:', error)
      }
    }
  }

  getPreloadState(url: string): PreloadState {
    return this.preloadedAssets.get(url) || { isLoaded: false, error: false }
  }

  isAssetLoaded(url: string): boolean {
    return this.preloadedAssets.get(url)?.isLoaded ?? false
  }
}

export function useAssetPreloader(): AssetPreloaderHook {
  const [, forceUpdate] = useState(false)
  const preloader = AssetPreloader.getInstance()
  const debugLog = useDebugLog()

  // Set the logger on the preloader instance
  preloader.setLogger(debugLog.warn)

  const triggerUpdate = useCallback(() => forceUpdate(prev => !prev), [])

  const preloadAsset = useCallback(
    async (url: string, type: 'fetch' | 'link' = 'fetch') => {
      try {
        await preloader.preloadAsset(url, type)
      } finally {
        triggerUpdate()
      }
    },
    [preloader, triggerUpdate]
  )

  const getPreloadState = useCallback(
    (url: string) => preloader.getPreloadState(url),
    [preloader]
  )

  const isAssetLoaded = useCallback(
    (url: string) => preloader.isAssetLoaded(url),
    [preloader]
  )

  return {
    preloadAsset,
    getPreloadState,
    isAssetLoaded
  }
}

export { AssetPreloader }
