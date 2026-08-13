import { useMatches, useSearch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { usePrintMedia } from './usePrintMedia'
import { useStores } from './useStores'

export function usePrefersColorSchemeDark() {
  const [isDarkMode, setIsDarkMode] = useState(false)
  const matches = useMatches()
  const { print } = useSearch({ strict: false })
  const isPrintMode = usePrintMedia()
  const { userStore } = useStores()

  useEffect(() => {
    // Check if we're on the DashboardPrintRoute
    const isDashboardPrintRoute = matches.some(
      match => match.routeId === '/dashboard-print'
    )
    // If printing or on the print route, or if the user is on a login route, force light mode
    if (
      isDashboardPrintRoute ||
      ((print === true || isPrintMode) && !userStore.isLoginRoute)
    ) {
      setIsDarkMode(false)
      return
    }

    // Check initial preference
    const darkModeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    setIsDarkMode(darkModeMediaQuery.matches)

    // Listen for changes
    const listener = (e: MediaQueryListEvent) => {
      // Only update if we're not on the print route
      if (!isDashboardPrintRoute) {
        setIsDarkMode(e.matches)
      }
    }

    darkModeMediaQuery.addEventListener('change', listener)
    return () => darkModeMediaQuery.removeEventListener('change', listener)
  }, [matches, print, isPrintMode, userStore.isLoginRoute])

  return isDarkMode
}
