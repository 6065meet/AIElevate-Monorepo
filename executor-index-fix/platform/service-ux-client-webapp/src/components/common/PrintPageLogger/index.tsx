import { useIsFetching, useIsMutating } from '@tanstack/react-query'
import { type ReactNode, useEffect, useRef } from 'react'
import { createPdfLogger } from '@/src/libs/helpers/pdf/createPdfLogger'

export interface PrintPageLoggerProps {
  children: ReactNode
}

/**
 * Wrap a printable component to add log messages during the loading status of the page.
 */
export default function PrintPageLogger(props: PrintPageLoggerProps) {
  const fetching = useIsFetching()
  const mutating = useIsMutating()

  const loggerRef = useRef<ReturnType<typeof createPdfLogger> | null>(null)
  const hasStartedRef = useRef(false)

  // Create/start once, terminate on unmount
  useEffect(() => {
    const logger = createPdfLogger(console)

    loggerRef.current = logger
    logger.start()

    return () => {
      loggerRef.current?.terminate()
      loggerRef.current = null
    }
  }, [])

  useEffect(() => {
    const logger = loggerRef.current

    if (!logger) {
      return
    }

    // Set the page as ready is at least one query has started
    if (fetching > 0 || mutating > 0) {
      hasStartedRef.current = true
    }

    if (
      hasStartedRef.current &&
      !logger.isReady() &&
      fetching === 0 &&
      mutating === 0
    ) {
      logger.ready()
    }
  }, [fetching, mutating])

  return props.children
}
