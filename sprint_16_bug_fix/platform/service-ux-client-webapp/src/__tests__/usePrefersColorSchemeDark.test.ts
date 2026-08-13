import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { usePrefersColorSchemeDark } from '../hooks/usePrefersColorSchemeDark'

// Mock the useStores hook
const mockUserStore = { isLoginRoute: false }
vi.mock('../hooks/useStores', () => ({
  useStores: () => ({ userStore: mockUserStore })
}))

// Mock the usePrintMedia hook
const mockUsePrintMedia = vi.fn().mockReturnValue(false)
vi.mock('../hooks/usePrintMedia', () => ({
  usePrintMedia: () => mockUsePrintMedia()
}))

// Mock the @tanstack/react-router module
const mockUseMatches = vi.fn().mockReturnValue([])
const mockUseSearch = vi.fn().mockReturnValue({ print: false })
vi.mock('@tanstack/react-router', () => ({
  useMatches: () => mockUseMatches(),
  useSearch: () => mockUseSearch()
}))

describe('usePrefersColorSchemeDark', () => {
  // Store the original implementation of matchMedia to restore it later
  const originalMatchMedia = window.matchMedia

  beforeEach(() => {
    // Reset the mocks before each test
    mockUseMatches.mockReturnValue([])
    mockUseSearch.mockReturnValue({ print: false })
    mockUsePrintMedia.mockReturnValue(false)

    // Mock matchMedia API
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(), // deprecated but needed for some tests
        removeListener: vi.fn(), // deprecated but needed for some tests
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn()
      }))
    })
  })

  afterEach(() => {
    // Restore original matchMedia
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: originalMatchMedia
    })
  })

  test('should return false for light mode preference', () => {
    // Set up the mock to return false for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(false)
  })

  test('should return true for dark mode preference', () => {
    // Set up the mock to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(true)
  })

  test('should update when system preference changes', () => {
    // Set up a mock that allows simulating preference changes
    let listener: ((e: MediaQueryListEvent) => void) | null = null

    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: (
        event: string,
        cb: (e: MediaQueryListEvent) => void
      ) => {
        if (event === 'change') listener = cb
      },
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(false)

    // Verify that event listener was added
    expect(window.matchMedia).toHaveBeenCalledWith(
      '(prefers-color-scheme: dark)'
    )

    // Simulate a change in system preference
    act(() => {
      if (listener) {
        listener({
          matches: true,
          media: '(prefers-color-scheme: dark)'
        } as MediaQueryListEvent)
      }
    })

    // Hook should now reflect updated preference
    expect(result.current).toBe(true)
  })

  test('should clean up event listeners on unmount', () => {
    const removeEventListener = vi.fn()

    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener,
      dispatchEvent: vi.fn()
    }))

    const { unmount } = renderHook(() => usePrefersColorSchemeDark())

    unmount()

    // Verify cleanup occurred
    expect(removeEventListener).toHaveBeenCalled()
  })

  test('should force light mode when specified in the route', () => {
    // Mock the route to specify light mode
    mockUseMatches.mockReturnValue([{ route: { id: 'print' } }])

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(false)
  })

  test('should not force light mode for non-print routes', () => {
    // Mock the route to a non-print value
    mockUseMatches.mockReturnValue([{ routeId: 'home' }])

    // Set up the mock to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true, // System prefers dark mode
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(true) // System preference should be used (dark mode)
  })

  test('should force light mode when on the dashboard-print route', () => {
    // Mock being on the dashboard print route
    mockUseMatches.mockReturnValue([
      {
        routeId: '/dashboard-print',
        pathname: '/dashboard-print'
      }
    ])

    // Set up matchMedia to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true, // System prefers dark mode
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    // Even though system prefers dark mode, hook should return false when on print route
    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(false)
  })

  test('should keep light mode when system changes to dark mode while on dashboard-print route', () => {
    // Mock being on the dashboard print route
    mockUseMatches.mockReturnValue([
      {
        routeId: '/dashboard-print',
        pathname: '/dashboard-print'
      }
    ])

    // Set up a mock that allows simulating preference changes
    let listener: ((e: MediaQueryListEvent) => void) | null = null

    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false, // Initially light mode
      media: query,
      addEventListener: (
        event: string,
        cb: (e: MediaQueryListEvent) => void
      ) => {
        if (event === 'change') listener = cb
      },
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(false)

    // Simulate system changing to dark mode
    act(() => {
      if (listener) {
        listener({
          matches: true,
          media: '(prefers-color-scheme: dark)'
        } as MediaQueryListEvent)
      }
    })

    // Hook should still return false (light mode) when on print route
    expect(result.current).toBe(false)
  })

  test('should respect system dark mode preference when not on dashboard-print route', () => {
    // Mock being on a non-print route
    mockUseMatches.mockReturnValue([
      {
        routeId: '/dashboard',
        pathname: '/dashboard'
      }
    ])

    // Set up the mock to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(true)
  })

  test('should force light mode when print parameter is true in URL', () => {
    // Mock print parameter in URL
    mockUseSearch.mockReturnValue({ print: true })

    // Set up the mock to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true, // System prefers dark mode
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(false) // Should force light mode
  })

  test('should respect system preference when print parameter is false', () => {
    // Mock print parameter not in URL
    mockUseSearch.mockReturnValue({ print: false })
    // Ensure print media is also false
    mockUsePrintMedia.mockReturnValue(false)

    // Set up the mock to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true, // System prefers dark mode
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(true) // Should use system preference (dark mode)
  })

  test('should not force light mode when on login route even if print parameter is true', () => {
    // Mock print parameter in URL
    mockUseSearch.mockReturnValue({ print: true })

    // Mock being on login route
    mockUserStore.isLoginRoute = true

    // Set up the mock to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true, // System prefers dark mode
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(true) // Should use system preference (dark mode)

    // Reset for other tests
    mockUserStore.isLoginRoute = false
  })

  test('should force light mode when print media is active', () => {
    // Mock print media being active
    mockUsePrintMedia.mockReturnValue(true)

    // Set up the mock to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true, // System prefers dark mode
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(false) // Should force light mode when printing
  })

  test('should not force light mode when print media is active but on login route', () => {
    // Mock print media being active
    mockUsePrintMedia.mockReturnValue(true)

    // Mock being on login route
    mockUserStore.isLoginRoute = true

    // Set up the mock to return true for dark mode preference
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true, // System prefers dark mode
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrefersColorSchemeDark())
    expect(result.current).toBe(true) // Should use system preference (dark mode) on login route

    // Reset for other tests
    mockUserStore.isLoginRoute = false
  })
})
