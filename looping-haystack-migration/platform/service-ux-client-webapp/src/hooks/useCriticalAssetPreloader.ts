import { useEffect, useRef } from 'react'
import { CRITICAL_ASSETS, isCriticalAsset } from '../config/assets'
import { useAssetPreloader } from './useAssetPreloader'

export function useCriticalAssetPreloader() {
  const { preloadAsset, getPreloadState, isAssetLoaded } = useAssetPreloader()
  const hasPreloadedRef = useRef(false)

  useEffect(() => {
    // Prevent multiple preload attempts
    if (hasPreloadedRef.current) {
      return
    }
    hasPreloadedRef.current = true

    // Preload all critical assets in parallel
    CRITICAL_ASSETS.forEach(asset => {
      preloadAsset(asset, 'fetch')
    })
  }, []) // Empty dependency array - only run once on mount

  return {
    getPreloadState,
    isAssetLoaded,
    isCriticalAssetLoaded: (url: string) => {
      return isCriticalAsset(url) && isAssetLoaded(url)
    },
    getAllCriticalAssetsLoaded: () => {
      return CRITICAL_ASSETS.every(asset => isAssetLoaded(asset))
    }
  }
}
