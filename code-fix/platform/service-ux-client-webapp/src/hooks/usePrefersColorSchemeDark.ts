import { useEffect, useState } from 'react'
import { usePrintMedia } from './usePrintMedia'
import { useStores } from './useStores'

export function usePrefersColorSchemeDark() {
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [currentLocation, setCurrentLocation] = useState(window.location.href)
  const isPrintMode = usePrintMedia()
  const { userStore } = useStores()

  // Effect to listen for location changes
  useEffect(() => {
    const updateLocation = () => {
      setCurrentLocation(window.location.href)
    }

    // Listen for browser back/forward navigation
    window.addEventListener('popstate', updateLocation)

    // Override history methods to catch programmatic navigation
    const originalPushState = history.pushState
    const originalReplaceState = history.replaceState

    history.pushState = (...args) => {
      originalPushState.apply(history, args)
      updateLocation()
    }

    history.replaceState = (...args) => {
      originalReplaceState.apply(history, args)
      updateLocation()
    }

    return () => {
      window.removeEventListener('popstate', updateLocation)
      history.pushState = originalPushState
      history.replaceState = originalReplaceState
    }
  }, [])

  useEffect(() => {
    // Check if we're on the DashboardPrintRoute
    const isDashboardPrintRoute =
      window.location.pathname === '/dashboard-print'
    // If printing or on the print route, or if the user is on a login route, force light mode
    if (
      isDashboardPrintRoute ||
      ((isPrintMode || window.location.search.includes('print=true')) &&
        !userStore.isLoginRoute)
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
  }, [currentLocation, isPrintMode, userStore.isLoginRoute])

  return isDarkMode
}
