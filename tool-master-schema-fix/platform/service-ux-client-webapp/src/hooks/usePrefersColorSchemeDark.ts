import { useEffect, useState } from 'react'
import { isEmailDigestReportRoute } from '../libs/helpers/isEmailDigestReportRoute'
import { isPrintRoute } from '../libs/helpers/isPrintRoute'

/**
 * Hook that determines the user's color scheme preference based on:
 * 1. Current route (forces light mode on print routes)
 * 2. Print media query state (forces light mode when printing)
 * 3. System color scheme preference (prefers-color-scheme: dark)
 *
 * This hook is used in InitData.tsx to apply 'dark' and 'light' classes to the
 * <html> and <body> elements, which override the media-query based detection
 * in the design system's useDarkMode hook.
 *
 * The useDarkMode hook checks for explicit 'dark' or 'light' classes first before
 * falling back to media queries, so by applying these classes based on the result
 * of this hook, we can control dark/light mode across the entire application,
 * including forcing light mode during printing.
 *
 * Routes that are always rendered in light mode (print routes and the email digest
 * report route) force light mode regardless of the system preference, since they
 * are either printed or rendered by Puppeteer and must look consistent.
 *
 * Usage example (from InitData.tsx):
 * ```tsx
 * const prefersDark = usePrefersColorSchemeDark()
 *
 * useEffect(() => {
 *   const html = document.documentElement
 *   const body = document.body
 *
 *   body.classList.toggle('dark', prefersDark)
 *   html.classList.toggle('dark', prefersDark)
 *   body.classList.toggle('light', !prefersDark)
 *   html.classList.toggle('light', !prefersDark)
 * }, [prefersDark])
 * ```
 */

const getCurrentColorSchemePreference = () => {
  const printModeQuery = window.matchMedia('print')
  const darkModeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

  // If in print mode, force light mode
  if (printModeQuery.matches) {
    return false
  }

  // Otherwise return system preference
  return darkModeMediaQuery.matches
}

/**
 * Returns true if the current route must always be rendered in light mode,
 * regardless of the system color-scheme preference.
 * - Print routes: user-facing print layouts
 * - Email digest report route: Puppeteer-rendered standalone page
 */
const isLightOnlyRoute = (
  pathname = window.location.pathname,
  search = window.location.search
) => isPrintRoute(pathname, search) || isEmailDigestReportRoute(pathname)

// Shared state management for color scheme preference
class ColorSchemePreferenceManager {
  private listeners = new Set<() => void>()
  private darkModeMediaQuery: MediaQueryList | null = null
  private darkModeMediaQueryListener: (() => void) | null = null
  private printMediaQuery: MediaQueryList | null = null
  private printMediaQueryListener: (() => void) | null = null
  private popstateListener: (() => void) | null = null
  private originalPushState: typeof history.pushState | null = null
  private originalReplaceState: typeof history.replaceState | null = null
  private isInitialized = false

  private notifyListeners() {
    this.listeners.forEach(listener => listener())
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)

    // Initialize observers on first subscription
    if (!this.isInitialized) {
      this.initialize()
    }

    return () => {
      this.listeners.delete(listener)

      // Clean up if no more listeners
      if (this.listeners.size === 0) {
        this.cleanup()
      }
    }
  }

  private initialize() {
    this.isInitialized = true

    // Set up dark mode media query listener
    this.darkModeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    this.darkModeMediaQueryListener = () => {
      this.notifyListeners()
    }
    this.darkModeMediaQuery.addEventListener(
      'change',
      this.darkModeMediaQueryListener
    )

    // Set up print media query listener
    this.printMediaQuery = window.matchMedia('print')
    this.printMediaQueryListener = () => {
      this.notifyListeners()
    }
    this.printMediaQuery.addEventListener(
      'change',
      this.printMediaQueryListener
    )

    // Set up location change listeners
    this.popstateListener = () => {
      this.notifyListeners()
    }
    window.addEventListener('popstate', this.popstateListener)

    // Override history methods to catch programmatic navigation
    this.originalPushState = history.pushState
    this.originalReplaceState = history.replaceState

    history.pushState = (...args) => {
      this.originalPushState?.apply(history, args)
      this.notifyListeners()
    }

    history.replaceState = (...args) => {
      this.originalReplaceState?.apply(history, args)
      this.notifyListeners()
    }
  }

  private cleanup() {
    if (this.darkModeMediaQuery && this.darkModeMediaQueryListener) {
      this.darkModeMediaQuery.removeEventListener(
        'change',
        this.darkModeMediaQueryListener
      )
      this.darkModeMediaQuery = null
      this.darkModeMediaQueryListener = null
    }
    if (this.printMediaQuery && this.printMediaQueryListener) {
      this.printMediaQuery.removeEventListener(
        'change',
        this.printMediaQueryListener
      )
      this.printMediaQuery = null
      this.printMediaQueryListener = null
    }
    if (this.popstateListener) {
      window.removeEventListener('popstate', this.popstateListener)
      this.popstateListener = null
    }
    if (this.originalPushState) {
      history.pushState = this.originalPushState
      this.originalPushState = null
    }
    if (this.originalReplaceState) {
      history.replaceState = this.originalReplaceState
      this.originalReplaceState = null
    }
    this.isInitialized = false
  }
}

const colorSchemePreferenceManager = new ColorSchemePreferenceManager()

/**
 * Returns true if the OS/browser prefers dark color scheme, regardless of any
 * route-level overrides (e.g., light-only routes). Use this when you need the
 * raw system preference independent of the application's forced theme — for
 * example, to select the correct favicon on a route that forces its own light
 * mode for rendering purposes but still wants the favicon to match the browser.
 */
export function useOsColorSchemeDark() {
  const [isDark, setIsDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => setIsDark(mq.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  return isDark
}

export function usePrefersColorSchemeDark() {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    // Check if we're on a light-only route on initial render
    if (isLightOnlyRoute()) {
      return false
    }
    return getCurrentColorSchemePreference()
  })

  useEffect(() => {
    const updatePreference = () => {
      // If on a light-only route, force light mode
      if (isLightOnlyRoute()) {
        setIsDarkMode(false)
        return
      }

      // Otherwise use system preference
      setIsDarkMode(getCurrentColorSchemePreference())
    }

    // Subscribe to the shared color scheme preference manager
    const unsubscribe = colorSchemePreferenceManager.subscribe(updatePreference)

    // Update preference immediately in case route changed
    updatePreference()

    return unsubscribe
  }, [])

  return isDarkMode
}
