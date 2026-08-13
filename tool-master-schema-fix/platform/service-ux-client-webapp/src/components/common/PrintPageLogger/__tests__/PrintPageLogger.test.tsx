import { useIsFetching, useIsMutating } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PrintPageLogger from '..'

// Keep this seam narrow: PrintPageLogger reacts to the current React Query
// activity counters, while createPdfLogger remains real and is verified through
// the console markers it emits.
vi.mock('@tanstack/react-query')

const useIsFetchingMock = vi.mocked(useIsFetching)
const useIsMutatingMock = vi.mocked(useIsMutating)

describe('PrintPageLogger', () => {
  let infoSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.useRealTimers()
    vi.useFakeTimers()
    infoSpy = vi.spyOn(console, 'info').mockImplementation(vi.fn())
    useIsFetchingMock.mockReturnValue(0)
    useIsMutatingMock.mockReturnValue(0)
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))
    vi.restoreAllMocks()
  })

  it('starts logging on mount and stops logging on unmount', () => {
    const { unmount } = render(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )

    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(infoSpy).toHaveBeenCalledWith('__PAGE_LOADING__')

    unmount()
    infoSpy.mockClear()
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(infoSpy).not.toHaveBeenCalled()
  })

  it('logs ready when fetching is done', () => {
    const { rerender } = render(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )

    useIsFetchingMock.mockReturnValue(1)
    rerender(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )

    useIsFetchingMock.mockReturnValue(0)
    rerender(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )

    act(() => {
      vi.advanceTimersByTime(2000)
    })

    expect(infoSpy).toHaveBeenCalledWith('__PAGE_READY__')
  })

  it('does not log ready if no query or mutation has started', () => {
    render(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )

    act(() => {
      vi.advanceTimersByTime(2500)
    })

    expect(infoSpy).not.toHaveBeenCalledWith('__PAGE_READY__')
  })

  it('does not log ready twice after it is already ready', () => {
    const { rerender } = render(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )

    useIsFetchingMock.mockReturnValue(1)
    rerender(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )
    useIsFetchingMock.mockReturnValue(0)
    rerender(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(infoSpy).toHaveBeenCalledWith('__PAGE_READY__')
    infoSpy.mockClear()

    useIsFetchingMock.mockReturnValue(1)
    rerender(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )
    useIsFetchingMock.mockReturnValue(0)
    rerender(
      <PrintPageLogger>
        <div>Child</div>
      </PrintPageLogger>
    )
    act(() => {
      vi.advanceTimersByTime(2000)
    })

    expect(infoSpy).not.toHaveBeenCalledWith('__PAGE_READY__')
  })

  it('renders its children', () => {
    const { getByText } = render(
      <PrintPageLogger>
        <div>Hello World</div>
      </PrintPageLogger>
    )
    expect(getByText('Hello World')).toBeInTheDocument()
  })
})
