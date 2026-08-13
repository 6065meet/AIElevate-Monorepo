import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorCard } from '../components/ui/ErrorCard'
import { TestWrapper } from '../test/TestWrapper'

const originalClipboard = navigator.clipboard

describe('ErrorCard', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: vi.fn().mockResolvedValue(undefined)
      },
      configurable: true
    })
  })

  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: originalClipboard,
      configurable: true
    })
  })

  it('should render the error card with translated content', () => {
    render(
      <TestWrapper>
        <ErrorCard error={new Error('test error')} />
      </TestWrapper>
    )

    expect(screen.getByTestId('error-card--container')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByTestId('error-card--title')).toBeInTheDocument()
    expect(screen.getByTestId('error-card--message')).toBeInTheDocument()
    expect(screen.getByTestId('error-card--icon')).toBeInTheDocument()
  })

  it('should copy error details to clipboard when copy button is clicked', async () => {
    const error = new Error('copy-me')

    render(
      <TestWrapper>
        <ErrorCard error={error} />
      </TestWrapper>
    )

    fireEvent.click(screen.getByTestId('error-card--copy-button'))

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining('copy-me')
      )
    })
  })

  it('should keep default layout classes while merging custom className', () => {
    render(
      <TestWrapper>
        <ErrorCard error={new Error('x')} className="custom-class" />
      </TestWrapper>
    )

    const card = screen.getByTestId('error-card--container')

    expect(card).toHaveClass('w-full')
    expect(card).toHaveClass('h-full')
    expect(card).toHaveClass('items-center')
    expect(card).toHaveClass('justify-center')
    expect(card).toHaveClass('custom-class')
  })
})
