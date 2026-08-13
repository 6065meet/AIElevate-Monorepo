import { useBlocker } from '@tanstack/react-router'
import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import UnsavedChangesDialog from '@/src/components/ui/unsavedChangesPrompt'
import { TestWrapper } from '@/src/test/TestWrapper'

// Mock tanstack router
vi.mock('@tanstack/react-router', () => ({
  useBlocker: vi.fn()
}))

// Mock the design system dialog
vi.mock('@ailevate/design-system', () => ({
  Dialog: ({
    children,
    isOpen
  }: {
    children: React.ReactNode
    isOpen: boolean
  }) => (isOpen ? <dialog open>{children}</dialog> : null),
  Button: ({ children, onClick, variant, ...props }: any) => (
    <button onClick={onClick} {...props}>
      {children}
    </button>
  )
}))

describe('UnsavedChangesDialog', () => {
  const mockOnLeave = vi.fn()
  const mockProceed = vi.fn()
  const mockReset = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    // Setup the useBlocker mock for each test
    vi.mocked(useBlocker).mockReturnValue({
      proceed: mockProceed,
      reset: mockReset,
      status: 'blocked'
    } as any)
  })

  it('renders dialog when blocker is active', () => {
    render(
      <TestWrapper>
        <UnsavedChangesDialog hasUnsavedChanges={true} onLeave={mockOnLeave} />
      </TestWrapper>
    )

    // Check if dialog title and message are rendered
    expect(screen.getByText('Leave without Saving?')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Any unsaved changes will be lost. Are you sure you want to leave this page?'
      )
    ).toBeInTheDocument()

    // Check if buttons are rendered
    expect(screen.getByText('Back')).toBeInTheDocument()
    expect(screen.getByText('Leave Anyway')).toBeInTheDocument()
  })

  it('does not render dialog when blocker is not active', () => {
    vi.mocked(useBlocker).mockReturnValue({
      proceed: mockProceed,
      reset: mockReset,
      status: 'unblocked'
    } as any)

    render(
      <TestWrapper>
        <UnsavedChangesDialog hasUnsavedChanges={true} onLeave={mockOnLeave} />
      </TestWrapper>
    )

    // Dialog should not be visible
    expect(screen.queryByText('Unsaved Changes')).not.toBeInTheDocument()
  })

  it('calls reset when clicking Stay button', () => {
    render(
      <TestWrapper>
        <UnsavedChangesDialog hasUnsavedChanges={true} onLeave={mockOnLeave} />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Back'))

    expect(mockReset).toHaveBeenCalled()
    expect(mockProceed).not.toHaveBeenCalled()
    expect(mockOnLeave).not.toHaveBeenCalled()
  })

  it('calls proceed and onLeave when clicking Leave button', () => {
    render(
      <TestWrapper>
        <UnsavedChangesDialog hasUnsavedChanges={true} onLeave={mockOnLeave} />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Leave Anyway'))

    expect(mockProceed).toHaveBeenCalled()
    expect(mockOnLeave).toHaveBeenCalled()
    expect(mockReset).not.toHaveBeenCalled()
  })

  it('respects hasUnsavedChanges prop in useBlocker configuration', () => {
    render(
      <TestWrapper>
        <UnsavedChangesDialog hasUnsavedChanges={true} onLeave={mockOnLeave} />
      </TestWrapper>
    )

    expect(useBlocker).toHaveBeenCalledWith({
      shouldBlockFn: expect.any(Function),
      disabled: false,
      withResolver: true
    })

    vi.clearAllMocks()

    render(
      <TestWrapper>
        <UnsavedChangesDialog hasUnsavedChanges={false} onLeave={mockOnLeave} />
      </TestWrapper>
    )

    expect(useBlocker).toHaveBeenCalledWith({
      shouldBlockFn: expect.any(Function),
      disabled: true,
      withResolver: true
    })
  })
})
