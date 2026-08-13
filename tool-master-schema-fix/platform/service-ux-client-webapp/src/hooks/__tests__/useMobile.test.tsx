import { act, renderHook } from '@testing-library/react'
import { vi } from 'vitest'
import { isMobileViewport, useIsMobile } from '../useMobile'

describe('useIsMobile', () => {
  const mockMatchMedia = vi.fn()
  const mockAddEventListener = vi.fn()
  const mockRemoveEventListener = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    global.window.matchMedia = mockMatchMedia
    mockMatchMedia.mockReturnValue({
      matches: false,
      addEventListener: mockAddEventListener,
      removeEventListener: mockRemoveEventListener
    })
  })

  it('should return true for mobile width', () => {
    global.window.innerWidth = 767
    mockMatchMedia.mockReturnValue({
      matches: true,
      addEventListener: mockAddEventListener,
      removeEventListener: mockRemoveEventListener
    })
    const { result } = renderHook(() => useIsMobile())
    expect(result.current).toBe(true)
  })

  it('should return false for desktop width', () => {
    global.window.innerWidth = 1024
    mockMatchMedia.mockReturnValue({
      matches: false,
      addEventListener: mockAddEventListener,
      removeEventListener: mockRemoveEventListener
    })
    const { result } = renderHook(() => useIsMobile())
    expect(result.current).toBe(false)
  })

  it('treats the breakpoint itself as desktop', () => {
    expect(isMobileViewport(767)).toBe(true)
    expect(isMobileViewport(768)).toBe(false)
  })

  it('should add and remove event listeners', () => {
    const { unmount } = renderHook(() => useIsMobile())
    expect(mockAddEventListener).toHaveBeenCalledWith(
      'change',
      expect.any(Function)
    )
    unmount()
    expect(mockRemoveEventListener).toHaveBeenCalledWith(
      'change',
      expect.any(Function)
    )
  })

  it('should update on media query change', () => {
    global.window.innerWidth = 1024
    const { result } = renderHook(() => useIsMobile())
    expect(result.current).toBe(false)

    global.window.innerWidth = 767
    mockMatchMedia.mockReturnValue({
      matches: true,
      addEventListener: mockAddEventListener,
      removeEventListener: mockRemoveEventListener
    })

    act(() => {
      const changeHandler = mockAddEventListener.mock.calls[0][1]
      changeHandler({ matches: true })
    })

    expect(result.current).toBe(true)
  })
})
