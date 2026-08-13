import { useIsFetching, useIsMutating } from '@tanstack/react-query'
import { render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPdfLogger } from '@/src/libs/helpers/pdf/createPdfLogger'

import PrintPageLogger from '..'

vi.mock('@/src/libs/helpers/pdf/createPdfLogger')
vi.mock('@tanstack/react-query')

const useIsFetchingMock = vi.mocked(useIsFetching)
const useIsMutatingMock = vi.mocked(useIsMutating)
const createPdfLoggerMock = vi.mocked(createPdfLogger)

describe('PrintPageLogger', () => {
  let logger: ReturnType<typeof createPdfLogger>

  beforeEach(() => {
    logger = {
      start: vi.fn(),
      ready: vi.fn(),
      terminate: vi.fn(),
      isReady: vi.fn().mockReturnValue(false)
    }
    createPdfLoggerMock.mockReturnValue(logger)
    useIsFetchingMock.mockReturnValue(0)
    useIsMutatingMock.mockReturnValue(0)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should start the logger on mount and terminate on unmount', () => {
    const { unmount } = render(
      <PrintPageLogger>
        (<div>Child</div>)
      </PrintPageLogger>
    )

    expect(createPdfLoggerMock).toHaveBeenCalledWith(console)
    expect(logger.start).toHaveBeenCalled()

    unmount()
    expect(logger.terminate).toHaveBeenCalled()
  })

  it('should call ready when fetching and mutating are done', async () => {
    const { rerender } = render(
      <PrintPageLogger>
        (<div>Child</div>)
      </PrintPageLogger>
    )

    // Start fetching
    useIsFetchingMock.mockReturnValue(1)
    rerender(
      <PrintPageLogger>
        (<div>Child</div>)
      </PrintPageLogger>
    )

    // Finish fetching
    useIsFetchingMock.mockReturnValue(0)
    rerender(
      <PrintPageLogger>
        (<div>Child</div>)
      </PrintPageLogger>
    )

    await waitFor(() => {
      expect(logger.ready).toHaveBeenCalled()
    })
  })

  it('should not call ready if not started fetching/mutating', () => {
    render(
      <PrintPageLogger>
        (<div>Child</div>)
      </PrintPageLogger>
    )
    expect(logger.ready).not.toHaveBeenCalled()
  })

  it('should not call ready if already ready', () => {
    vi.mocked(logger.isReady).mockReturnValue(true)

    const { rerender } = render(
      <PrintPageLogger>
        (<div>Child</div>)
      </PrintPageLogger>
    )

    useIsFetchingMock.mockReturnValue(1)
    rerender(
      <PrintPageLogger>
        (<div>Child</div>)
      </PrintPageLogger>
    )

    useIsFetchingMock.mockReturnValue(0)
    rerender(
      <PrintPageLogger>
        (<div>Child</div>)
      </PrintPageLogger>
    )

    expect(logger.ready).not.toHaveBeenCalled()
  })

  it('should render its children', () => {
    const { getByText } = render(
      <PrintPageLogger>
        <div>Hello World</div>
      </PrintPageLogger>
    )
    expect(getByText('Hello World')).toBeInTheDocument()
  })
})
