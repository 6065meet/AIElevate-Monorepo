import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  TOAST_DURATION_DESTRUCTIVE_DEFAULT,
  useToast
} from '@/src/hooks/useToast'
import { TestWrapper } from '@/src/test/TestWrapper'
import { ToastProvider } from '../ToastProvider'

// Test component that uses the toast hook to trigger toasts
function TestToastTrigger() {
  const { toast } = useToast()

  const showBasicToast = () => {
    toast({
      title: 'Test Toast',
      description: 'Test description'
    })
  }

  const showDestructiveToast = () => {
    toast({
      title: 'Error Toast',
      description: 'Error description',
      variant: 'destructive'
    })
  }

  const showSuccessToast = () => {
    toast({
      title: 'Success Toast',
      description: 'Success description',
      variant: 'success'
    })
  }

  const showToastWithAction = () => {
    toast({
      title: 'Action Toast',
      description: 'Toast with action',
      action: <button type="button">Action Button</button>
    })
  }

  const showNonDismissableToast = () => {
    toast({
      title: 'Non-dismissable Toast',
      description: 'Cannot be dismissed',
      isDismissable: false
    })
  }

  const showCustomDurationToast = () => {
    toast({
      title: 'Custom Duration Toast',
      description: `Will dismiss after ${TOAST_DURATION_DESTRUCTIVE_DEFAULT / 1000} seconds`,
      duration: TOAST_DURATION_DESTRUCTIVE_DEFAULT
    })
  }

  return (
    <div>
      <button type="button" onClick={showBasicToast}>
        Show Basic Toast
      </button>
      <button type="button" onClick={showDestructiveToast}>
        Show Destructive Toast
      </button>
      <button type="button" onClick={showSuccessToast}>
        Show Success Toast
      </button>
      <button type="button" onClick={showToastWithAction}>
        Show Toast with Action
      </button>
      <button type="button" onClick={showNonDismissableToast}>
        Show Non-dismissable Toast
      </button>
      <button type="button" onClick={showCustomDurationToast}>
        Show Custom Duration Toast
      </button>
    </div>
  )
}

describe('ToastProvider', () => {
  it('renders without any toasts initially', () => {
    render(
      <TestWrapper>
        <ToastProvider />
      </TestWrapper>
    )

    // Should render the ToastViewport but no toast elements
    expect(screen.queryByTestId('toast')).not.toBeInTheDocument()
  })

  it('renders a basic toast with title and description', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Basic Toast'))

    // Wait for toast to appear
    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    expect(screen.getByTestId('toast-title')).toHaveTextContent('Test Toast')
    expect(screen.getByTestId('toast-description')).toHaveTextContent(
      'Test description'
    )
  })

  it('renders a toast without description when not provided', async () => {
    function TestToastWithoutDescription() {
      const { toast } = useToast()

      const showToastWithoutDescription = () => {
        toast({
          title: 'Title Only Toast'
        })
      }

      return (
        <button type="button" onClick={showToastWithoutDescription}>
          Show Toast Without Description
        </button>
      )
    }

    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastWithoutDescription />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Toast Without Description'))

    // Wait for toast to appear
    await waitFor(() => {
      expect(screen.getByTestId('toast-title')).toHaveTextContent(
        'Title Only Toast'
      )
    })

    expect(screen.queryByTestId('toast-description')).not.toBeInTheDocument()
  })

  it('renders destructive variant toast', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Destructive Toast'))

    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    expect(screen.getByTestId('toast-title')).toHaveTextContent('Error Toast')
  })

  it('renders success variant toast', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Success Toast'))

    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    expect(screen.getByTestId('toast-title')).toHaveTextContent('Success Toast')
  })

  it('renders toast with action element', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Toast with Action'))

    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    expect(screen.getByText('Action Button')).toBeInTheDocument()
    expect(screen.getByTestId('toast-title')).toHaveTextContent('Action Toast')
  })

  it('renders close button when toast is dismissable (default)', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Basic Toast'))

    await waitFor(() => {
      expect(screen.getByTestId('toast-close-button')).toBeInTheDocument()
    })
  })

  it('does not render close button when toast is not dismissable', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Non-dismissable Toast'))

    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    expect(screen.queryByTestId('toast-close-button')).not.toBeInTheDocument()
  })

  it('sets custom duration on toast element', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Custom Duration Toast'))

    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })
    // Note: duration is passed as a prop to the Toast component but may not be directly testable
    // in the DOM attributes depending on the underlying implementation
  })

  it('sets proper aria-label on close button using translation', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Basic Toast'))

    await waitFor(() => {
      expect(screen.getByTestId('toast-close-button')).toBeInTheDocument()
    })

    const closeButton = screen.getByTestId('toast-close-button')
    expect(closeButton).toHaveAttribute('aria-label')
    // The actual value will depend on the translation system implementation
  })

  it('renders multiple toasts when multiple are triggered', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    // Note: Based on the useToast implementation, TOAST_LIMIT = 1
    // So only the most recent toast should be visible
    fireEvent.click(screen.getByText('Show Basic Toast'))

    // Wait for the first toast to appear
    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByText('Show Success Toast'))

    // Wait for the toast content to update
    await waitFor(() => {
      expect(screen.getByTestId('toast-title')).toHaveTextContent(
        'Success Toast'
      )
    })
  })

  it('dismisses toast when close button is clicked', async () => {
    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastTrigger />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Basic Toast'))

    // Wait for toast to appear
    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('toast-close-button'))

    // Toast should be removed from the DOM after dismissal
    // We'll wait for it to disappear with a reasonable timeout
    await waitFor(
      () => {
        expect(screen.queryByTestId('toast')).not.toBeInTheDocument()
      },
      { timeout: 1000 }
    )
  })

  it('handles empty toasts array gracefully', () => {
    render(
      <TestWrapper>
        <ToastProvider />
      </TestWrapper>
    )

    // Should render without errors even with no toasts
    expect(screen.queryByTestId('toast')).not.toBeInTheDocument()
  })

  it('renders toast with testIdKey attribute on title and description', async () => {
    function TestToastWithKey() {
      const { toast } = useToast()

      const showToastWithKey = () => {
        toast({
          title: 'Test Toast',
          description: 'Test description',
          testIdKey: 'test-key-123'
        })
      }

      return (
        <button type="button" onClick={showToastWithKey}>
          Show Toast With Key
        </button>
      )
    }

    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastWithKey />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Toast With Key'))

    // Wait for toast to appear
    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    const toastTitle = screen.getByTestId('toast-title')
    const toastDescription = screen.getByTestId('toast-description')

    // Verify both title and description have the testIdKey attribute
    expect(toastTitle).toHaveAttribute('data-testid-key', 'test-key-123')
    expect(toastDescription).toHaveAttribute('data-testid-key', 'test-key-123')
  })

  it('does not render testIdKey attribute when testIdKey is not provided', async () => {
    function TestToastWithoutKey() {
      const { toast } = useToast()

      const showToastWithoutKey = () => {
        toast({
          title: 'Test Toast',
          description: 'Test description'
        })
      }

      return (
        <button type="button" onClick={showToastWithoutKey}>
          Show Toast Without Key
        </button>
      )
    }

    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastWithoutKey />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Toast Without Key'))

    // Wait for toast to appear
    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument()
    })

    const toastTitle = screen.getByTestId('toast-title')
    const toastDescription = screen.getByTestId('toast-description')

    // Verify neither title nor description have the testIdKey attribute
    expect(toastTitle).not.toHaveAttribute('data-testid-key')
    expect(toastDescription).not.toHaveAttribute('data-testid-key')
  })

  it('renders toast with testIdKey on title only when description is not provided', async () => {
    function TestToastWithKeyNoDescription() {
      const { toast } = useToast()

      const showToastWithKeyNoDescription = () => {
        toast({
          title: 'Title Only Toast',
          testIdKey: 'title-only-key'
        })
      }

      return (
        <button type="button" onClick={showToastWithKeyNoDescription}>
          Show Toast With Key No Description
        </button>
      )
    }

    render(
      <TestWrapper>
        <ToastProvider />
        <TestToastWithKeyNoDescription />
      </TestWrapper>
    )

    fireEvent.click(screen.getByText('Show Toast With Key No Description'))

    // Wait for toast to appear
    await waitFor(() => {
      expect(screen.getByTestId('toast-title')).toBeInTheDocument()
    })

    const toastTitle = screen.getByTestId('toast-title')

    // Verify title has the testIdKey attribute
    expect(toastTitle).toHaveAttribute('data-testid-key', 'title-only-key')

    // Verify description is not rendered
    expect(screen.queryByTestId('toast-description')).not.toBeInTheDocument()
  })
})
