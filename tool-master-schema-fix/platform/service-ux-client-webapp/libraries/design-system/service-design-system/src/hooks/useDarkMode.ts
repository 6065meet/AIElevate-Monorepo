import { useEffect, useState } from 'react'

const isCurrentlyDarkMode = () => {
  const html = document.documentElement
  const body = document.body

  // Check for explicit classes first
  if (html.classList.contains('dark') || body.classList.contains('dark')) {
    return true
  }

  if (html.classList.contains('light') || body.classList.contains('light')) {
    return false
  }

  // Check for print media query
  const printMediaQuery = window.matchMedia('print')
  if (printMediaQuery.matches) {
    return true
  }

  // Fallback to system preference
  const darkModeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  return darkModeMediaQuery.matches
}

// Shared state management for dark mode
class DarkModeManager {
  private listeners = new Set<() => void>()
  private observer: MutationObserver | null = null
  private mediaQuery: MediaQueryList | null = null
  private mediaQueryListener: (() => void) | null = null
  private printMediaQuery: MediaQueryList | null = null
  private printMediaQueryListener: (() => void) | null = null
  private isInitialized = false
  private isObservingBody = false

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

    // Set up MutationObserver
    this.observer = new MutationObserver(() => {
      // Check if body element became available and start observing it
      if (!this.isObservingBody && document.body && this.observer) {
        this.observer.observe(document.body, {
          attributes: true,
          attributeFilter: ['class']
        })
        this.isObservingBody = true
      }

      this.notifyListeners()
    })

    this.observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    })

    // Observe body if it exists at initialization time
    if (document.body) {
      this.observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['class']
      })
      this.isObservingBody = true
    }

    // Set up media query listener
    this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    this.mediaQueryListener = () => {
      this.notifyListeners()
    }
    this.mediaQuery.addEventListener('change', this.mediaQueryListener)

    // Set up print media query listener
    this.printMediaQuery = window.matchMedia('print')
    this.printMediaQueryListener = () => {
      this.notifyListeners()
    }
    this.printMediaQuery.addEventListener(
      'change',
      this.printMediaQueryListener
    )
  }

  private cleanup() {
    if (this.observer) {
      this.observer.disconnect()
      this.observer = null
    }
    if (this.mediaQuery && this.mediaQueryListener) {
      this.mediaQuery.removeEventListener('change', this.mediaQueryListener)
      this.mediaQuery = null
      this.mediaQueryListener = null
    }
    if (this.printMediaQuery && this.printMediaQueryListener) {
      this.printMediaQuery.removeEventListener(
        'change',
        this.printMediaQueryListener
      )
      this.printMediaQuery = null
      this.printMediaQueryListener = null
    }
    this.isInitialized = false
    this.isObservingBody = false
  }
}

const darkModeManager = new DarkModeManager()

export function useDarkMode() {
  const [isDarkMode, setIsDarkMode] = useState(isCurrentlyDarkMode())

  useEffect(() => {
    const updateDarkMode = () => {
      setIsDarkMode(isCurrentlyDarkMode())
    }

    // Subscribe to the shared dark mode manager
    const unsubscribe = darkModeManager.subscribe(updateDarkMode)

    return unsubscribe
  }, [])

  return isDarkMode
}
