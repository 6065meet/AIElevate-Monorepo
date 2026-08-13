import { useEffect } from 'react'

type LoaderCleanup = () => void
type LoaderHandler = () => unknown

export interface UseLoaderOptions {
  onLoad?: LoaderHandler
  onUnload?: () => void
}

/**
 * Runs explicit load and unload handlers on mount/unmount.
 */
export function useLoader(options: UseLoaderOptions): void {
  const { onLoad, onUnload } = options

  useEffect(() => {
    const cleanup = onLoad?.()

    return () => {
      if (typeof cleanup === 'function') {
        cleanup()
      }

      onUnload?.()
    }
  }, [])
}
