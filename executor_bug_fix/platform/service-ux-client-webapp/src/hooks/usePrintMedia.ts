import { useEffect, useState } from 'react'

/**
 * Custom hook to detect print media mode
 * Returns true when the browser is in print mode (@media print)
 */
export function usePrintMedia() {
  const [isPrintMode, setIsPrintMode] = useState(false)

  useEffect(() => {
    // Check initial print media state
    const printMediaQuery = window.matchMedia('print')
    setIsPrintMode(printMediaQuery.matches)

    // Listen for changes to print media state
    const handleMediaChange = (event: MediaQueryListEvent) => {
      setIsPrintMode(event.matches)
    }

    printMediaQuery.addEventListener('change', handleMediaChange)

    return () => {
      printMediaQuery.removeEventListener('change', handleMediaChange)
    }
  }, [])

  return isPrintMode
}
