import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, waitFor, within } from 'storybook/test'
import {
  BUTTON_SIZES,
  BUTTON_SUBVARIANTS,
  BUTTON_VARIANTS,
  ButtonSubVariant,
  ButtonVariant
} from '@/service-design-system/index'
import {
  expectIconIsWithinContainer,
  TEST_ICON_1,
  TEST_ICON_LIST,
  TEST_ICON_LIST_LABELS
} from '@/service-design-system/lib/testing'
import { MenuItem } from '../Menu'
import { BasicMenu, type BasicMenuProps } from './BasicMenu'

export default {
  //title: 'Design System/BasicMenu',
  component: BasicMenu,
  parameters: {
    docs: {
      description: {
        component:
          `The BasicMenu component is a simple menu that can be used to display a list of actions. It is built on top of the Button component and uses the MenuItem component to render the items in the menu.
It can be used to create a dropdown menu or a context menu. The BasicMenu component is a controlled component, meaning that it requires a trigger button to open and close the menu. The trigger button can be customized with different variants, sizes, and icons.
It supports various props to customize its appearance and behavior, such as ` +
          '`variant`, `size`, `label`, `icon`, and `isDisabled`. The menu items can be defined using the `MenuItem` component, which allows for actions to be performed when an item is clicked.' +
          '\n\n' +
          'Nested fly-out menus are also supported (story not implemented yet).'
      }
    }
  },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: BUTTON_VARIANTS,
      mapping: ButtonVariant
    },
    subVariant: {
      control: 'inline-radio',
      options: BUTTON_SUBVARIANTS,
      mapping: ButtonSubVariant
    },
    size: {
      control: 'inline-radio',
      options: BUTTON_SIZES
    },
    label: {
      control: {
        type: 'text'
      }
    },
    isDisabled: {
      control: {
        type: 'inline-radio'
      },
      options: [undefined, true, false]
    },
    icon: {
      options: Object.keys(TEST_ICON_LIST),
      mapping: TEST_ICON_LIST,
      control: {
        type: 'select', // Type 'select' is automatically inferred when 'options' is defined
        labels: TEST_ICON_LIST_LABELS
      }
    },
    iconAfter: {
      options: Object.keys(TEST_ICON_LIST),
      mapping: TEST_ICON_LIST,
      control: {
        type: 'select', // Type 'select' is automatically inferred when 'options' is defined
        labels: TEST_ICON_LIST_LABELS
      }
    }
  },
  render: (args, _context) => (
    <div className="flex h-screen items-center justify-center">
      <BasicMenu {...args}>
        <MenuItem onAction={() => alert('Cut!')}>Cut</MenuItem>
        <MenuItem onAction={() => alert('Copy!')}>Copy</MenuItem>
        <MenuItem onAction={() => alert('Paste!')}>Paste</MenuItem>
        <MenuItem onAction={() => alert('Delete!')}>Delete Item</MenuItem>
      </BasicMenu>
    </div>
  ),
  decorators: [withActions]
} satisfies Meta<typeof BasicMenu>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: BasicMenuProps<object>
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const withinBody = within(document.body)
  const trigger = canvas.getByRole('button')
  //check that the trigger button is visible
  expect(trigger, 'BasicMenu trigger button is visible').toBeVisible()

  //check the iconAfter is rendered
  if (args.icon) {
    expectIconIsWithinContainer(
      'icon should be rendered',
      canvasElement,
      args.icon
    )
  }
  //check the label is rendered
  const text = args.label?.toString()
  if (text) {
    await expect(canvas.getByText(text)).toBeInTheDocument()
    expect(
      canvas.getByText(text),
      'BasicMenu trigger button label is visible'
    ).toBeVisible()
  }

  const menuPopovers = withinBody.queryAllByRole('menu')
  expect(menuPopovers.length, 'BasicMenu is not open by default').toBe(0)
  if (args.isDisabled) {
    expect(trigger).toBeDisabled()
    return
  }
  //now let's click the button to open the BasicMenu
  trigger.click()
  //wait for the BasicMenu to appear
  await waitFor(() => {
    const menuPopover = withinBody.queryByRole('menu')
    expect(
      menuPopover,
      'BasicMenu shows after first click of button'
    ).toBeVisible()
  })
  //wait a bit?
  // await new Promise(resolve => setTimeout(resolve, 2000))
  //check that the BasicMenu items are visible
  //expect trigger to be aria-expanded
  expect(trigger).toHaveAttribute('aria-expanded', 'true')
  expect(trigger, 'BasicMenu trigger button is visible').toBeVisible()
  //get the underlay element, testid is 'underlay'
  const underlay = withinBody.getByTestId('underlay')
  //check that the underlay is visible
  expect(underlay, 'BasicMenu underlay is visible').toBeVisible()
}
export const Default: StoryObj<typeof BasicMenu> = {
  args: {},
  play
}

export const WithLabel: StoryObj<typeof BasicMenu> = {
  args: {
    label: 'Open Sesame'
  },
  play
}
export const WithLabelNoIcon: StoryObj<typeof BasicMenu> = {
  args: {
    label: 'Menu button with no icon',
    icon: null
  },
  play
}
export const WithIcon: StoryObj<typeof BasicMenu> = {
  args: {
    icon: TEST_ICON_1
  },
  play
}
export const ChangeButtonVariant: StoryObj<typeof BasicMenu> = {
  args: {
    variant: 'default'
  },
  play
}
export const ChangeButtonSize: StoryObj<typeof BasicMenu> = {
  args: {
    size: 'lg',
    label: 'lg menu button'
  },
  play
}
export const Disabled: StoryObj<typeof BasicMenu> = {
  args: {
    isDisabled: true,
    label: 'Disabled Menu Button'
  },
  play
}
export const OutlineSubVariantPrimary: StoryObj<typeof BasicMenu> = {
  args: {
    variant: 'outline',
    subVariant: 'primary',
    label: 'Outline subvariant primary',
    icon: null
  },
  play
}
export const IconAfter: StoryObj<typeof BasicMenu> = {
  args: {
    label: 'Icon after',
    icon: null,
    iconAfter: TEST_ICON_1
  },
  play
}
