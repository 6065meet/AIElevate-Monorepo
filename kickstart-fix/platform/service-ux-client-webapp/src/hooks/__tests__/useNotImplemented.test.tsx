import { renderHook } from '@testing-library/react'
import { vi } from 'vitest'
import { useToast } from '@/src/hooks/useToast'
import { TestWrapper } from '@/src/test/TestWrapper'
import { useNotImplemented } from '../useNotImplemented'

vi.mock('@/src/hooks/useToast', () => ({
  useToast: vi.fn()
}))

describe('useNotImplemented', () => {
  const mockToast = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    // Setup mock for useToast
    vi.mocked(useToast).mockReturnValue({
      toast: mockToast,
      toasts: [],
      dismiss: vi.fn()
    })
  })

  it('should call console.warn with the feature name', () => {
    // Spy on console.warn
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { result } = renderHook(() => useNotImplemented(), {
      wrapper: TestWrapper
    })
    result.current.handleNotImplemented({ feature: 'test feature' })

    expect(consoleSpy).toHaveBeenCalledWith(
      'Not implemented feature:',
      'test feature'
    )

    // Clean up
    consoleSpy.mockRestore()
  })

  it('should show a toast with default title and description', () => {
    const { result } = renderHook(() => useNotImplemented(), {
      wrapper: TestWrapper
    })
    result.current.handleNotImplemented({ feature: 'test feature' })

    expect(mockToast).toHaveBeenCalledWith({
      description:
        '“test feature” is under construction. Please check back later.',
      title: 'Feature “test feature” coming soon!',
      variant: 'destructive'
    })
  })

  it('should use custom title when provided', () => {
    const { result } = renderHook(() => useNotImplemented(), {
      wrapper: TestWrapper
    })
    result.current.handleNotImplemented({
      feature: 'test feature',
      title: 'Custom Title'
    })

    expect(mockToast).toHaveBeenCalledWith({
      title: 'Custom Title',
      description:
        '“test feature” is under construction. Please check back later.',
      variant: 'destructive'
    })
  })

  it('should use custom message when provided', () => {
    const { result } = renderHook(() => useNotImplemented(), {
      wrapper: TestWrapper
    })
    result.current.handleNotImplemented({
      feature: 'test feature',
      message: 'Custom message about this feature'
    })

    expect(mockToast).toHaveBeenCalledWith({
      title: 'Feature “test feature” coming soon!',
      description: 'Custom message about this feature',
      variant: 'destructive'
    })
  })

  it('should use both custom title and message when provided', () => {
    const { result } = renderHook(() => useNotImplemented(), {
      wrapper: TestWrapper
    })
    result.current.handleNotImplemented({
      feature: 'test feature',
      title: 'Custom Title',
      message: 'Custom message about this feature'
    })

    expect(mockToast).toHaveBeenCalledWith({
      title: 'Custom Title',
      description: 'Custom message about this feature',
      variant: 'destructive'
    })
  })
})
