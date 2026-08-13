import type React from 'react'
import { useCriticalAssetPreloader } from '@/src/hooks/useCriticalAssetPreloader'

interface AppWithPreloaderProps {
  children: React.ReactNode
}

/**
 * Wrapper component that handles critical asset preloading for the entire app
 */
export const AppWithPreloader: React.FC<AppWithPreloaderProps> = ({
  children
}) => {
  // This hook will start preloading critical assets immediately when the app mounts
  useCriticalAssetPreloader()
  return <>{children}</>
}
