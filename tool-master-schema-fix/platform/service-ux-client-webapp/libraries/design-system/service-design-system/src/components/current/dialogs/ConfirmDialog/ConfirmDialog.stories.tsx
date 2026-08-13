import type { Meta, StoryObj } from '@storybook/react-vite'
import { AlertTriangle, Trash } from 'lucide-react'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { ConfirmDialog, type ConfirmDialogProps } from './ConfirmDialog'

/**
 * Shared play function for all Confirm stories
 */
const playFunction = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: ConfirmDialogProps
}) => {
  const canvas = within(canvasElement)

  // Wait for the dialog to be visible
  await waitFor(() => {
    // Dialog should be visible if defaultOpen is true
    if (args.defaultOpen) {
      const dialogContent = document.querySelector('[role="dialog"]')
      expect(
        dialogContent,
        'Dialog should be visible when defaultOpen is true'
      ).toBeInTheDocument()
    }
  })

  // If we have a trigger button, find it and click it
  if (args.triggerButtonLabel) {
    const triggerButton = canvas.getByText(args.triggerButtonLabel.toString())
    expect(
      triggerButton,
      `Trigger button with text "${args.triggerButtonLabel}" should be visible`
    ).toBeInTheDocument()

    await userEvent.click(triggerButton)

    // Wait for dialog to appear after clicking trigger
    await waitFor(() => {
      const dialogContent = document.querySelector('[role="dialog"]')
      expect(
        dialogContent,
        'Dialog should appear after clicking trigger button'
      ).toBeInTheDocument()
    })
  }

  // Get dialog element for further tests
  const dialogElement = document.querySelector('[role="dialog"]') as HTMLElement
  const dialog = within(dialogElement)

  // Check dialog title
  if (args.title) {
    expect(
      dialog.getByText(args.title.toString(), { exact: false }),
      `Dialog title "${args.title}" should be visible`
    ).toBeInTheDocument()

    // Test if custom headingProps were applied
    if (args.titleProps && typeof args.title === 'string') {
      // If we have level 1 heading and specific classes
      if (args.titleProps.level === 1) {
        const h1Element = dialog.queryByRole('heading', { level: 1 })
        expect(
          h1Element,
          'Level 1 heading should be present when titleProps.level=1'
        ).toBeInTheDocument()
      }

      // Check for specific classes if provided
      if (args.titleProps.className) {
        // Find heading element containing the title text
        const titleElement = dialog.getByText(args.title.toString(), {
          exact: false
        })
        const headingElement =
          titleElement.closest('h1, h2, h3, h4, h5, h6') || titleElement

        // Check if the className was applied (partial match is sufficient)
        const classNames = args.titleProps.className.split(' ')
        classNames.forEach(className => {
          if (className && !className.includes('${')) {
            // Skip template literals
            expect(
              headingElement.classList.contains(className) ||
                headingElement.className.includes(className),
              `Heading should have class "${className}" from titleProps`
            ).toBeTruthy()
          }
        })
      }
    }
  }

  // Check dialog content
  if (args.content) {
    expect(
      dialog.getByText(args.content.toString()),
      `Dialog content "${args.content}" should be visible`
    ).toBeInTheDocument()
  }

  // Check for icon if provided
  if (args.icon) {
    // For SVG icons, we can check if any SVG element exists in the header
    const headerElement = dialogElement.querySelector(
      '[class*="flex items-center gap-"]'
    )
    expect(
      headerElement,
      'Icon container should be present in the dialog header'
    ).toBeInTheDocument()

    // If it's a Lucide icon, it will have an SVG element
    const svgIcon = headerElement?.querySelector('svg')
    expect(
      svgIcon,
      'SVG icon should be present in the header container'
    ).toBeInTheDocument()
  }

  // Check button variants and properties
  // Test confirm button
  const confirmButton = dialog.getByText(
    args.confirmLabel?.toString() || 'Confirm'
  )
  expect(
    confirmButton,
    `Confirm button with label "${args.confirmLabel || 'Confirm'}" should be present`
  ).toBeInTheDocument()

  // Check button variants based on props
  if (args.confirmButtonProps?.variant) {
    // Confirm buttons with specific variants usually have data attributes reflecting the variant
    const variantClass = args.confirmButtonProps.variant
    const buttonElement = confirmButton.closest('button')

    // For certain variants, check appropriate data attributes
    if (variantClass === 'outline') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `Confirm button should have outline variant (data-variant=${variantClass})`
      ).toBe('outline')
    } else if (variantClass === 'ghost') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `Confirm button should have ghost variant (data-variant=${variantClass})`
      ).toBe('ghost')
    } else if (variantClass === 'link') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `Confirm button should have link variant (data-variant=${variantClass})`
      ).toBe('link')
    } else {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `Confirm button should have the specified variant (data-variant=${variantClass})`
      ).toBe(variantClass)
    }
  }

  // Check subVariant if specified
  if (args.confirmButtonProps?.subVariant) {
    const subVariant = args.confirmButtonProps.subVariant
    const buttonElement = confirmButton.closest('button')

    expect(
      buttonElement?.getAttribute('data-subvariant'),
      `Confirm button should have subVariant (data-subvariant=${subVariant})`
    ).toBe(subVariant)
  }

  // Check size if specified
  if (args.confirmButtonProps?.size) {
    const buttonElement = confirmButton.closest('button')
    const size = args.confirmButtonProps.size

    expect(
      buttonElement?.getAttribute('data-size'),
      `Confirm button should have size (data-size=${size})`
    ).toBe(size)
  }

  // Check cancel button
  const cancelButton = dialog.getByText(
    args.cancelLabel?.toString() || 'Cancel'
  )
  expect(
    cancelButton,
    `Cancel button with label "${args.cancelLabel || 'Cancel'}" should be present`
  ).toBeInTheDocument()

  // Check for button variant class on cancel button
  if (args.cancelButtonProps?.variant) {
    const variantClass = args.cancelButtonProps.variant
    const buttonElement = cancelButton.closest('button')

    // For certain variants, check appropriate data attributes
    if (variantClass === 'outline') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `Cancel button should have outline variant (data-variant=${variantClass})`
      ).toBe('outline')
    } else if (variantClass === 'ghost') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `Cancel button should have ghost variant (data-variant=${variantClass})`
      ).toBe('ghost')
    } else if (variantClass === 'link') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `Cancel button should have link variant (data-variant=${variantClass})`
      ).toBe('link')
    } else {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `Cancel button should have the specified variant (data-variant=${variantClass})`
      ).toBe(variantClass)
    }
  }

  // Check subVariant if specified
  if (args.cancelButtonProps?.subVariant) {
    const subVariant = args.cancelButtonProps.subVariant
    const buttonElement = cancelButton.closest('button')

    expect(
      buttonElement?.getAttribute('data-subvariant'),
      `Cancel button should have subVariant (data-subvariant=${subVariant})`
    ).toBe(subVariant)
  }

  // Check for close button
  if (args.closeButton) {
    const closeButton = dialog.getByRole('button', { name: /close/i })
    expect(
      closeButton,
      'Close button should be present when closeButton is true'
    ).toBeInTheDocument()
  }
}

const meta: Meta<typeof ConfirmDialog> = {
  //title: 'Design System/Dialogs/Confirm',
  component: ConfirmDialog,
  parameters: {
    layout: 'centered'
  },
  args: {
    title: 'Are you sure?',
    content: 'This action cannot be undone.',
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel'
  },
  argTypes: {
    confirmLabel: {
      control: 'text',
      description: 'The label for the confirm button'
    },
    autoFocusButton: {
      control: 'radio',
      options: ['confirm', 'cancel', 'auto'],
      description:
        'Which autofocus behavior to use when the dialog opens. Defaults to the confirm button.'
    },
    cancelLabel: {
      control: 'text',
      description: 'The label for the cancel button'
    },
    onConfirm: {
      action: 'confirmed',
      description: 'Callback fired when the confirm button is clicked'
    },
    onCancel: {
      action: 'cancelled',
      description:
        'Callback fired when the cancel button is clicked or when the dialog is closed by any other means'
    },
    modal: {
      control: 'boolean',
      description: 'Whether the dialog should be a modal (default: true)',
      defaultValue: true
    },
    isDismissable: {
      control: 'boolean',
      description:
        'Whether the dialog can be dismissed by clicking outside or pressing Escape (default: false)',
      defaultValue: false
    },
    closeButton: {
      control: 'boolean',
      description:
        'Whether the dialog should have a close button (default: false)',
      defaultValue: false
    },
    titleProps: {
      control: 'object',
      description: 'Props to pass to the DialogTitle component',
      table: {
        type: { summary: 'TitleProps' },
        defaultValue: { summary: '{ level: 2 }' }
      }
    },
    icon: {
      control: false,
      description: 'Optional icon displayed in the dialog header',
      table: {
        type: { summary: 'ReactNode' }
      }
    }
  },
  decorators: [withActions]
}

export default meta
type Story = StoryObj<typeof ConfirmDialog>

export const Default: Story = {
  args: {
    defaultOpen: true
  },
  play: playFunction
}

export const DeleteConfirmation: Story = {
  args: {
    defaultOpen: true,
    title: 'Delete Item',
    content:
      'Are you sure you want to delete this item? This action cannot be undone.',
    confirmLabel: 'Delete',
    icon: <Trash className="size-5 text-destructive" />
  },
  play: playFunction
}

export const WithTriggerButton: Story = {
  args: {
    triggerButtonLabel: 'Open Confirm Dialog',
    title: 'Confirm Action',
    content: 'Do you want to proceed with this action?'
  },
  play: playFunction
}

export const DismissableWithClose: Story = {
  args: {
    defaultOpen: true,
    title: 'Optional Confirm',
    content:
      'This confirm dialog can be dismissed by clicking outside, pressing ESC, or using the X button.',
    isDismissable: true,
    closeButton: true
  },
  play: playFunction
}

export const WithAsyncCallbacks: Story = {
  args: {
    defaultOpen: true,
    title: 'Asynchronous Confirmation',
    content:
      'This dialog demonstrates async confirmations. The confirm button will have a loading state for 2 seconds before closing.',
    onConfirm: async () => {
      // Simulate async operation that takes 2 seconds
      await new Promise(resolve => setTimeout(resolve, 2000))
      console.log('Confirmed after async operation')
      return true // explicitly return true to close dialog
    }
  },
  play: playFunction
}

export const WithAsyncDecision: Story = {
  args: {
    defaultOpen: true,
    title: 'Asynchronous Validation',
    content:
      'This dialog demonstrates preventing the dialog from closing based on an async validation. The cancel button will stay in loading state for 2 seconds then stay open.',
    onCancel: async () => {
      // Simulate async operation that takes 2 seconds
      await new Promise(resolve => setTimeout(resolve, 2000))
      console.log('Cancel prevented by returning false')
      return false // return false to prevent dialog from closing
    }
  },
  play: playFunction
}

export const ButtonVariants: Story = {
  args: {
    defaultOpen: true,
    title: 'Button Variants Example',
    content:
      'This example demonstrates customizing button variants. Both buttons use non-default variants with different styling properties.',
    confirmLabel: 'Save Changes',
    cancelLabel: 'Discard',
    confirmButtonProps: {
      variant: 'default'
    },
    cancelButtonProps: {
      variant: 'ghost'
    }
  },
  play: playFunction
}

export const ButtonSubvariants: Story = {
  args: {
    defaultOpen: true,
    title: 'Additional Button Customizations Example',
    content:
      'This example demonstrates various button customizations including size, variant, and subVariant.',
    confirmLabel: 'Continue',
    cancelLabel: 'Go Back',
    confirmButtonProps: {
      variant: 'outline',
      subVariant: 'primary',
      size: 'sm'
    },
    cancelButtonProps: {
      variant: 'link',
      subVariant: 'destructive',
      size: 'sm'
    }
  },
  play: playFunction
}

export const CustomTitleProps: Story = {
  args: {
    defaultOpen: true,
    title: 'Custom Heading Styling',
    content:
      'This example demonstrates how to customize the title heading with custom properties.',
    icon: <AlertTriangle className="size-5 text-primary" />,
    titleProps: {
      level: 1,
      className: 'text-primary font-bold italic'
    }
  },
  play: playFunction
}
