import type { Meta, StoryObj } from '@storybook/react-vite'
import { Gavel, Trash } from 'lucide-react'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, waitFor, within } from 'storybook/test'
import { BUTTON_SIZES, BUTTON_VARIANTS } from '../../buttons/Button/Button'
import { Dialog, type DialogProps } from './Dialog'

const TYPES = {
  BOOLEAN_OR_UNDEFINED: {
    summary: 'boolean | undefined'
  },
  STRING_OR_REACT_OR_UNDEFINED: {
    summary: 'string | ReactNode | undefined'
  },
  BUTTON_VARIANT: {
    summary: 'ButtonVariant',
    detail: BUTTON_VARIANTS.map(v => (v ? `"${v}"` : 'undefined')).join(' | ')
  },
  BUTTON_SIZE: {
    summary: 'ButtonSize',
    detail: BUTTON_SIZES.map(v => (v ? `"${v}"` : 'undefined')).join(' | ')
  },
  CLASS_NAME: {
    summary: 'string',
    detail: "ex: 'my-class another-class'"
  },
  HTML_ATTRIBUTES: {
    summary: 'ReactHTMLAttributes<HTMLDivElement>'
  }
} as const
const CATEGORIES = {
  GENERAL: 'General',
  TRIGGER_BUTTON: 'Trigger Button',
  VISIBILITY: 'Visibility',
  HEADER: 'Header',
  CONTENT: 'Content',
  FOOTER: 'Footer'
} as const

export default {
  //title: 'Design System/Dialogs/Dialog',
  component: Dialog,
  argTypes: {
    modal: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the dialog is modal or not.',
      table: {
        category: CATEGORIES.GENERAL,
        type: TYPES.BOOLEAN_OR_UNDEFINED
      }
    },
    closeButton: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the dialog has a close button or not.',
      table: {
        category: CATEGORIES.HEADER,
        type: TYPES.BOOLEAN_OR_UNDEFINED
      }
    },
    closeButtonChildren: {
      control: 'text',
      description: 'The label of the button for screen readers.',
      table: {
        category: CATEGORIES.HEADER,
        type: TYPES.BOOLEAN_OR_UNDEFINED
      },
      if: { arg: 'closeButton', neq: false }
    },
    closeButtonAriaLabel: {
      control: 'text',
      description: 'The label of the button for screen readers.',
      table: {
        category: CATEGORIES.HEADER,
        type: TYPES.BOOLEAN_OR_UNDEFINED
      },
      if: { arg: 'closeButton', neq: false }
    },
    isDismissable: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the dialog can be dismissed or not.',
      table: {
        category: CATEGORIES.GENERAL,
        type: TYPES.BOOLEAN_OR_UNDEFINED
      },
      if: { arg: 'modal', neq: false }
    },
    overlay: {
      control: false,
      description: 'Additional html attributes for the overlay.',
      table: {
        category: CATEGORIES.GENERAL,
        type: TYPES.HTML_ATTRIBUTES
      },
      if: { arg: 'modal', neq: false }
    },
    triggerButtonLabel: {
      control: {
        type: 'text'
      },
      description:
        'The label for the trigger button. Leave undefined or set to an empty string to not display a trigger button. With no trigger button, you can control the dialog visibility via isOpen or defaultOpen.',
      table: {
        category: CATEGORIES.TRIGGER_BUTTON,
        type: TYPES.STRING_OR_REACT_OR_UNDEFINED
      }
    },
    triggerButton: {
      control: false,
      table: {
        category: CATEGORIES.TRIGGER_BUTTON
      }
    },
    header: {
      control: false,
      description: 'Additional html attributes for the header wrapper.',
      table: {
        category: CATEGORIES.HEADER,
        type: TYPES.HTML_ATTRIBUTES
      }
    },
    title: {
      control: {
        type: 'text'
      },
      description: 'The title of the dialog.',
      table: {
        category: CATEGORIES.HEADER,
        type: TYPES.STRING_OR_REACT_OR_UNDEFINED
      }
    },
    children: {
      control: {
        type: 'text'
      },
      description: 'The content of the dialog.',
      table: {
        category: CATEGORIES.CONTENT,
        type: TYPES.STRING_OR_REACT_OR_UNDEFINED
      }
    },
    content: {
      control: {
        type: 'text'
      },
      description: 'Alias for children.',
      table: {
        category: CATEGORIES.CONTENT,
        type: TYPES.STRING_OR_REACT_OR_UNDEFINED
      }
    },
    contentWrapper: {
      control: false,
      description: 'Additional html attributes for the content wrapper.',
      table: {
        category: CATEGORIES.CONTENT,
        type: TYPES.HTML_ATTRIBUTES
      }
    },
    footer: {
      control: false,
      description: 'Additional html attributes for the footer wrapper.',
      table: {
        category: CATEGORIES.FOOTER,
        type: TYPES.HTML_ATTRIBUTES
      }
    },
    footerContent: {
      control: {
        type: 'text'
      },
      description: 'The content of the footer.',
      table: {
        category: CATEGORIES.FOOTER,
        type: TYPES.STRING_OR_REACT_OR_UNDEFINED
      }
    },
    footerCloseButtonLabel: {
      control: {
        type: 'text'
      },
      description:
        'The label for the close button in the footer. Leave undefined or set to an empty string to not display a close button in the footer.',
      table: {
        category: CATEGORIES.FOOTER,
        type: TYPES.STRING_OR_REACT_OR_UNDEFINED
      }
    },
    footerCloseButton: {
      control: false,
      description: 'Props for the close button in the footer.',
      table: {
        category: CATEGORIES.FOOTER
      }
    },
    isOpen: {
      control: 'inline-radio',
      required: false,
      options: [undefined, true, false],
      description:
        "Control the visibility of the dialog.  As opposed to 'defaultOpen', 'isOpen' will force the dialog to be open/closed, ignoring any user interaction like dismiss or trigger via the trigger button. Leave undefined to allow user controls to work.",
      table: {
        category: CATEGORIES.VISIBILITY,
        type: TYPES.BOOLEAN_OR_UNDEFINED
      }
    },
    defaultOpen: {
      control: 'inline-radio',
      required: false,
      options: [undefined, true, false],
      description:
        'Control the *initial* visibility of the dialog.  The dialog can still be opened/closed by user interaction like dismiss or trigger via the trigger button.',
      table: {
        category: CATEGORIES.VISIBILITY,
        type: TYPES.BOOLEAN_OR_UNDEFINED
      }
    }
  },
  parameters: {
    actions: {
      handles: []
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof Dialog>

const isHiddenOrExiting = (
  element: HTMLElement | undefined | null = undefined
) => {
  //console.log("isHiddenOrExiting", element);
  if (!element) return true
  if (element.hidden) return true
  if (element.style?.display === 'none') return true
  if (element.style?.visibility === 'hidden') return true
  if (element.style?.opacity === '0') return true
  if (element.getAttribute('data-exiting') === 'true') {
    // this appears to be how the dialog is hidden when it is closed
    return true
  }
  if (element.parentElement && isHiddenOrExiting(element.parentElement))
    return true
  return false
}
/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOqM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: DialogProps
  canvasElement: HTMLElement
}) => {
  const RENDER_DIALOG_DELAY = 300 // ms -- we don't want this but there is apparently some delay in rendering the dialog. It's more than a 'tick'
  const canvas = within(canvasElement)
  const body = within(document.body)
  const shouldBeOpenInitially = args.isOpen || args.defaultOpen
  if (args.triggerButtonLabel) {
    const triggerButton = canvas.getByText(args.triggerButtonLabel.toString())
    const isOpenOrDefaultOpen = args.isOpen ? 'isOpen' : 'defaultOpen'
    expect(
      triggerButton,
      `${isOpenOrDefaultOpen} is true, trigger button should be visible`
    ).toBeVisible()
  }
  const tryTriggerClick = () => {
    //if there is a trigger button, click it
    if (args.triggerButtonLabel) {
      const triggerButton = canvas.getByText(args.triggerButtonLabel.toString())
      triggerButton.click()

      return true
    }
    return false
  }
  const waitForRender = async (delay: number = RENDER_DIALOG_DELAY) => {
    //wait for the dialog to be rendered (which it SHOULDN'T - but we wait just in case it somehow does...)
    await new Promise(resolve => setTimeout(resolve, delay))
  }

  await waitForRender()
  let dialogShouldBeVisible = shouldBeOpenInitially
  if (!shouldBeOpenInitially) {
    // check that the dialog is not visible. The title is a pretty good indicator
    if (args.title)
      expect(
        body.queryByText(args.title.toString()),
        'dialog should not be open initially, title should not be found'
      ).toBeNull()
    if (args.content)
      expect(
        body.queryByText(args.content.toString()),
        'dialog should not be open initially, content should not be found'
      ).toBeNull()
    if (args.children)
      expect(
        body.queryByText(args.children.toString()),
        'dialog should not be open initially, children should not be found'
      ).toBeNull()

    // click the trigger button if it exists.
    dialogShouldBeVisible = tryTriggerClick()
  }
  // if the dialog should be visible, check that it is
  if (dialogShouldBeVisible) {
    //get the dialog — retrying queries, since mount and the entry animation
    //can outlast any fixed delay under parallel-suite load
    const whichRole = args.role || 'dialog'
    const dialogElement = await body.findByRole(
      whichRole,
      {},
      { timeout: 10_000 }
    )

    await waitFor(
      () =>
        expect(
          dialogElement,
          `dialog should be visible & have role=${whichRole}`
        ).toBeVisible(),
      { timeout: 10_000 }
    )
    const dialog = within(dialogElement)
    if (args.title)
      expect(
        dialog.getByText(args.title.toString()),
        'title should be visible'
      ).toBeVisible()
    if (args.content)
      expect(
        dialog.getByText(args.content.toString()),
        'content should be visible'
      ).toBeVisible()
    if (args.children)
      expect(
        dialog.getByText(args.children.toString()),
        'children should be visible'
      ).toBeVisible()
    if (args.footerContent)
      expect(
        dialog.getByText(args.footerContent.toString()),
        'footerContent should be visible'
      ).toBeVisible()
    let closeButton: HTMLElement | null | undefined
    if (args.closeButton === true || args.closeButton === undefined) {
      closeButton = dialog.getByRole('button', {
        name: args.closeButtonAriaLabel || 'Close'
      })
      expect(
        closeButton,
        'closeButton should be visible (this is the X)'
      ).toBeVisible()
    }
    if (args.footerCloseButtonLabel)
      expect(
        dialog.getByRole('button', {
          name: args.footerCloseButtonLabel.toString()
        }),
        'footer close button should be visible'
      ).toBeVisible()

    if (closeButton) {
      // close the dialog
      closeButton.click()
      // check that the dialog is closing/closed. The title is a pretty good
      // indicator. Both phases retry: the state update and the exit
      // animation can each outlast fixed delays under parallel-suite load.
      if (args.title) {
        const titleText = args.title.toString()
        await waitFor(
          () => {
            const title = within(document.body).queryByText(titleText)
            expect(
              isHiddenOrExiting(title),
              'dialog should be animating closed'
            ).toBe(true)
          },
          { timeout: 10_000 }
        )
        await waitFor(
          () => {
            const title = within(document.body).queryByText(titleText)
            expect(
              title,
              'dialog title should be gone after dialog has animated closed'
            ).toBeNull()
          },
          { timeout: 10_000 }
        )
      }
    }
  }
}

// Type is wrapped over the StoryType

type Story = StoryObj<typeof Dialog>

export const Modal: Story = {
  args: {
    triggerButtonLabel: 'Open Modal Dialog',
    triggerButton: {
      variant: 'secondary'
    },
    title: 'Modal Title',
    children: 'This is the modal content',
    onOpenChange: fn(() => console.log('open changed')),
    footerContent: 'Footer content'
  },
  play
}
export const NonModal: Story = {
  args: {
    triggerButtonLabel: 'Open Non-Modal Dialog',
    triggerButton: {
      variant: 'secondary'
    },
    title: 'Non-Modal Dialog Title',
    children: 'This is the Non-Modal Dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    footerContent: 'Footer content',
    modal: false
  },
  play
}

export const DefaultOpen: Story = {
  args: {
    title: 'Dialog Title',
    triggerButtonLabel: 'Open Dialog',
    children: 'This is the dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    footerCloseButtonLabel: 'Footer Close Button',
    defaultOpen: true
  },
  play
}
export const NoTriggerButtonDefaultOpen: Story = {
  args: {
    title: 'Dialog Title',
    children: 'This is the dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    footerCloseButtonLabel: 'Footer Close Button',
    defaultOpen: true
  },
  play
}

export const NoTriggerIsOpen: Story = {
  args: {
    title: 'Dialog Title',
    children: 'This is the dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    isOpen: true,
    isDismissable: false,
    closeButton: false
  },
  play
}
export const NoTriggerIsOpenNonModal: Story = {
  args: {
    title: 'Dialog Title',
    children: 'This is the dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    isOpen: true,
    closeButton: false,
    modal: false
  },
  play
}

export const SideRight: Story = {
  args: {
    triggerButtonLabel: 'Open Dialog',
    triggerButton: {
      variant: 'secondary'
    },
    title: 'Dialog Title',
    children: 'This is the dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    footerContent: 'Footer content',
    side: 'right'
  },
  play
}
export const SideLeft: Story = {
  args: {
    triggerButtonLabel: 'Open Dialog',
    triggerButton: {
      variant: 'secondary'
    },
    title: 'Dialog Title',
    children: 'This is the dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    footerContent: 'Footer content',
    side: 'left'
  },
  play
}
export const SideTop: Story = {
  args: {
    triggerButtonLabel: 'Open Dialog',
    triggerButton: {
      variant: 'secondary'
    },
    title: 'Dialog Title',
    children: 'This is the dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    footerContent: 'Footer content',
    side: 'top'
  },
  play
}
export const SideBottom: Story = {
  args: {
    triggerButtonLabel: 'Open Dialog',
    triggerButton: {
      variant: 'secondary'
    },
    title: 'Dialog Title',
    children: 'This is the dialog content',
    onOpenChange: fn(() => console.log('open changed')),
    footerContent: 'Footer content',
    side: 'bottom'
  },
  play
}

export const ContentAndChildren: Story = {
  args: {
    triggerButtonLabel: 'Open Dialog with both children and content set',
    triggerButton: {
      variant: 'secondary'
    },
    title: 'Dialog Title',
    content: 'Content goes here...',
    children: 'Children go here...',
    onOpenChange: fn(() => console.log('open changed')),
    footerContent: 'Footer content'
  },
  play
}

export const WithFooterCloseButton: Story = {
  args: {
    triggerButtonLabel: 'Open Dialog with a close button in the footer',
    triggerButton: {
      variant: 'secondary'
    },
    title: 'Dialog Title',
    content: 'Content goes here...',
    onOpenChange: fn(() => console.log('open changed')),
    footerCloseButtonLabel: 'Close Me!'
  },
  play
}

export const ButtonCustomizations: Story = {
  args: {
    triggerButtonLabel: 'Open sesame!',
    triggerButton: {
      variant: 'outline',
      iconAfter: <Gavel />
    },
    title: 'Dialog Title',
    content: 'Content goes here...',
    onOpenChange: fn(() => console.log('open changed')),
    closeButtonChildren: 'Please close!',
    closeButtonAriaLabel: 'Close this dialog now!',
    footerCloseButtonLabel: 'Close Me!',
    footerCloseButton: {
      variant: 'ghost',
      size: 'icon',
      iconAfter: <Trash />
    }
  },
  play
}
