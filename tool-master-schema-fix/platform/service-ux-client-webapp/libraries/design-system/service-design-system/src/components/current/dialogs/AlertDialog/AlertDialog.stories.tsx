import type { Meta, StoryObj } from '@storybook/react-vite'
import { AlertCircle, AlertTriangle, CheckCircle, Info } from 'lucide-react'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { AlertDialog, type AlertDialogProps } from './AlertDialog'

/**
 * Shared play function for all Alert stories
 */
const playFunction = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: AlertDialogProps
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

    // Test if custom titleProps were applied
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

  // Check OK button
  const okButton = dialog.getByText(args.okLabel?.toString() || 'OK')
  expect(
    okButton,
    `OK button with label "${args.okLabel || 'OK'}" should be present`
  ).toBeInTheDocument()

  // Check button variants based on props
  if (args.okButtonProps?.variant) {
    // Buttons with specific variants usually have data attributes reflecting the variant
    const variantClass = args.okButtonProps.variant
    const buttonElement = okButton.closest('button')

    // For certain variants, check appropriate data attributes
    if (variantClass === 'outline') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `OK button should have outline variant (data-variant=${variantClass})`
      ).toBe('outline')
    } else if (variantClass === 'ghost') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `OK button should have ghost variant (data-variant=${variantClass})`
      ).toBe('ghost')
    } else if (variantClass === 'link') {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `OK button should have link variant (data-variant=${variantClass})`
      ).toBe('link')
    } else {
      expect(
        buttonElement?.getAttribute('data-variant'),
        `OK button should have the specified variant (data-variant=${variantClass})`
      ).toBe(variantClass)
    }
  }

  // Check subVariant if specified
  if (args.okButtonProps?.subVariant) {
    const subVariant = args.okButtonProps.subVariant
    const buttonElement = okButton.closest('button')

    expect(
      buttonElement?.getAttribute('data-subvariant'),
      `OK button should have subVariant (data-subvariant=${subVariant})`
    ).toBe(subVariant)
  }

  // Check size if specified
  if (args.okButtonProps?.size) {
    const buttonElement = okButton.closest('button')
    const size = args.okButtonProps.size

    expect(
      buttonElement?.getAttribute('data-size'),
      `OK button should have size (data-size=${size})`
    ).toBe(size)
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

const meta: Meta<typeof AlertDialog> = {
  component: AlertDialog,
  parameters: {
    layout: 'centered'
  },
  args: {
    title: 'Information Alert',
    content: 'This is an informational alert message.',
    okLabel: 'OK'
  },
  argTypes: {
    okLabel: {
      control: 'text',
      description: 'The label for the OK button'
    },
    autoFocusButton: {
      control: 'radio',
      options: ['ok', 'auto'],
      description:
        'Which autofocus behavior to use when the dialog opens. Defaults to the OK button.'
    },
    onOk: {
      action: 'ok clicked',
      description: 'Callback fired when the OK button is clicked'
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
      description:
        'Props to pass to the Heading component when title is a string',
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
type Story = StoryObj<typeof AlertDialog>

export const Default: Story = {
  args: {
    defaultOpen: true
  },
  play: playFunction
}

export const InfoAlert: Story = {
  args: {
    defaultOpen: true,
    title: 'Information & Icon',
    content: 'This is a simple information alert with an icon.',
    icon: <Info className="size-5 text-primary" />
  },
  play: playFunction
}

export const SuccessAlert: Story = {
  args: {
    defaultOpen: true,
    title: 'Success Alert',
    content: 'The operation was completed successfully.',
    icon: <CheckCircle className="size-5 text-success" />,
    okButtonProps: { variant: 'secondary' }
  },
  play: playFunction
}

export const WarningAlert: Story = {
  args: {
    defaultOpen: true,
    title: 'Warning Alert',
    content: 'This action may have unexpected consequences.',
    icon: <AlertTriangle className="size-5 text-warning" />,
    okButtonProps: { variant: 'destructive' }
  },
  play: playFunction
}

export const ErrorAlert: Story = {
  args: {
    defaultOpen: true,
    title: 'Error Alert',
    content: 'An error occurred while processing your request.',
    icon: <AlertCircle className="size-5 text-destructive" />,
    okButtonProps: { variant: 'destructive' }
  },
  play: playFunction
}

export const WithTriggerButton: Story = {
  args: {
    triggerButtonLabel: 'Open Alert Dialog',
    title: 'Alert Message with Trigger',
    content: 'This is an alert message with a trigger button.'
  },
  play: playFunction
}

export const DismissableWithClose: Story = {
  args: {
    defaultOpen: true,
    title: 'Dismissable Alert',
    content:
      'This alert dialog can be dismissed by clicking outside, pressing ESC, or using the X button.',
    isDismissable: true,
    closeButton: true
  },
  play: playFunction
}

export const WithAsyncCallback: Story = {
  args: {
    defaultOpen: true,
    title: 'Asynchronous Alert',
    content:
      'This dialog demonstrates async behavior. The OK button will have a loading state for 2 seconds before closing.',
    onOk: async () => {
      // Simulate async operation that takes 2 seconds
      await new Promise(resolve => setTimeout(resolve, 2000))
      console.log('OK clicked after async operation')
      return true
    }
  },
  play: playFunction
}
