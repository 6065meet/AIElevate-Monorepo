import type { Meta, StoryObj } from '@storybook/react'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { ToastSelectors } from '@/service-design-system/selectors/components/Toast'
import { Toaster } from './Toaster'
import { useToast } from './useToast'

/**
 * Demo triggers for the imperative toast API. The Toaster renders the toasts
 * into a document-level portal (`#toast-container`), so the play function
 * queries `document.body` rather than the story canvas.
 */
function ToastDemo() {
  const { toast } = useToast()

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() =>
          toast({
            title: 'Default toast',
            description: 'A neutral informational message.'
          })
        }
      >
        Show default toast
      </button>
      <button
        type="button"
        onClick={() =>
          toast({
            title: 'Destructive toast',
            description: 'Something went wrong.',
            variant: 'destructive'
          })
        }
      >
        Show destructive toast
      </button>
      <button
        type="button"
        onClick={() =>
          toast({
            title: 'Success toast',
            description: 'The action completed successfully.',
            variant: 'success'
          })
        }
      >
        Show success toast
      </button>
      <button
        type="button"
        onClick={() =>
          toast({
            title: 'Loading toast',
            variant: 'loading',
            duration: Number.POSITIVE_INFINITY
          })
        }
      >
        Show loading toast
      </button>
    </div>
  )
}

export default {
  title: 'Components/Toast',
  component: Toaster,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: `
The toast system provides transient notifications raised imperatively via the
\`toast(...)\` function or the \`useToast()\` hook.

- Mount the \`Toaster\` component once near the root of the app.
- Raise notifications from anywhere with \`toast({ title, description, variant })\`.
- Variants: \`default\`, \`destructive\`, \`success\`, \`warning\`, \`info\`, and
  \`loading\` (AI-14862). Destructive and success toasts auto-dismiss after
  \`TOAST_DURATION_DESTRUCTIVE_DEFAULT\` / \`TOAST_DURATION_SUCCESS\` unless an
  explicit \`duration\` is passed (\`Number.POSITIVE_INFINITY\` keeps a toast
  until dismissed). Loading toasts compose a \`LoadingSpinner\`, hide the
  close button by default, and are dismissed programmatically — pass an
  infinite duration and call \`dismiss()\` when the work completes.
- The close button's accessible name is configurable via the
  \`closeButtonAriaLabel\` prop (default: "Hide notification").
        `
      }
    }
  }
} satisfies Meta<typeof Toaster>

type Story = StoryObj<typeof Toaster>

export const Playground: Story = {
  render: () => (
    <>
      <Toaster />
      <ToastDemo />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Toasts portal into a document-level container outside the canvas.
    const body = within(canvasElement.ownerDocument.body)

    // Default variant
    await userEvent.click(
      canvas.getByRole('button', { name: 'Show default toast' })
    )
    await waitFor(() => {
      expect(body.getByTestId(ToastSelectors.title)).toHaveTextContent(
        'Default toast'
      )
    })
    await expect(body.getByTestId(ToastSelectors.container)).toBeVisible()
    await expect(
      body.getByTestId(ToastSelectors.description)
    ).toHaveTextContent('A neutral informational message.')
    await expect(body.getByTestId(ToastSelectors.closeButton)).toHaveAttribute(
      'aria-label',
      'Hide notification'
    )

    // Destructive variant replaces the default toast (toast limit is 1)
    await userEvent.click(
      canvas.getByRole('button', { name: 'Show destructive toast' })
    )
    await waitFor(() => {
      expect(body.getByTestId(ToastSelectors.title)).toHaveTextContent(
        'Destructive toast'
      )
    })

    // Success variant replaces the destructive toast
    await userEvent.click(
      canvas.getByRole('button', { name: 'Show success toast' })
    )
    await waitFor(() => {
      expect(body.getByTestId(ToastSelectors.title)).toHaveTextContent(
        'Success toast'
      )
    })

    // Loading variant composes a LoadingSpinner and hides the close button
    await userEvent.click(
      canvas.getByRole('button', { name: 'Show loading toast' })
    )
    await waitFor(() => {
      expect(body.getByTestId(ToastSelectors.title)).toHaveTextContent(
        'Loading toast'
      )
    })
    await expect(
      body.getByTestId(ToastSelectors.loadingAnimation)
    ).toBeVisible()
    await expect(
      body.queryByTestId(ToastSelectors.closeButton)
    ).not.toBeInTheDocument()
  }
}
