import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { usePrintMedia } from '../usePrintMedia'

describe('usePrintMedia', () => {
  // Store the original implementation of matchMedia to restore it later
  const originalMatchMedia = window.matchMedia

  // Assertion required (single site): the hook's change listener only reads
  // matches/media, and jsdom provides no way to construct a real
  // MediaQueryListEvent.
  function makeMediaQueryListEvent(
    matches: boolean,
    media = 'print'
  ): MediaQueryListEvent {
    return { matches, media } as MediaQueryListEvent
  }

  beforeEach(() => {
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

  test('should return false when not in print mode', () => {
    // Set up the mock to return false for print media
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrintMedia())
    expect(result.current).toBe(false)
  })

  test('should return true when in print mode', () => {
    // Set up the mock to return true for print media
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrintMedia())
    expect(result.current).toBe(true)
  })

  test('should call matchMedia with "print" query', () => {
    const mockMatchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    window.matchMedia = mockMatchMedia

    renderHook(() => usePrintMedia())

    expect(mockMatchMedia).toHaveBeenCalledWith('print')
  })

  test('should add event listener for media query changes', () => {
    const addEventListener = vi.fn()

    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener,
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    renderHook(() => usePrintMedia())

    expect(addEventListener).toHaveBeenCalledWith(
      'change',
      expect.any(Function)
    )
  })

  test('should update state when print mode changes', () => {
    // Set up a mock that allows simulating print mode changes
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

    const { result } = renderHook(() => usePrintMedia())
    expect(result.current).toBe(false)

    // Simulate entering print mode
    act(() => {
      if (listener) {
        listener(makeMediaQueryListEvent(true, 'print'))
      }
    })

    // Hook should now reflect print mode
    expect(result.current).toBe(true)

    // Simulate exiting print mode
    act(() => {
      if (listener) {
        listener(makeMediaQueryListEvent(false, 'print'))
      }
    })

    // Hook should now reflect non-print mode
    expect(result.current).toBe(false)
  })

  test('should clean up event listeners on unmount', () => {
    const removeEventListener = vi.fn()
    const addEventListener = vi.fn()

    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener,
      removeEventListener,
      dispatchEvent: vi.fn()
    }))

    const { unmount } = renderHook(() => usePrintMedia())

    // Get the listener function that was added
    const addedListener = addEventListener.mock.calls[0]?.[1]

    unmount()

    // Verify cleanup occurred with the same listener function
    expect(removeEventListener).toHaveBeenCalledWith('change', addedListener)
  })

  test('should handle initial print mode state correctly', () => {
    // Test case where print mode is already active when hook initializes
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))

    const { result } = renderHook(() => usePrintMedia())

    // Should immediately reflect the initial print mode state
    expect(result.current).toBe(true)
  })

  test('should handle multiple state changes correctly', () => {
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

    const { result } = renderHook(() => usePrintMedia())
    expect(result.current).toBe(false)

    // Simulate multiple rapid changes
    act(() => {
      if (listener) {
        // Enter print mode
        listener(makeMediaQueryListEvent(true, 'print'))
      }
    })
    expect(result.current).toBe(true)

    act(() => {
      if (listener) {
        // Exit print mode
        listener(makeMediaQueryListEvent(false, 'print'))
      }
    })
    expect(result.current).toBe(false)

    act(() => {
      if (listener) {
        // Enter print mode again
        listener(makeMediaQueryListEvent(true, 'print'))
      }
    })
    expect(result.current).toBe(true)
  })
})
