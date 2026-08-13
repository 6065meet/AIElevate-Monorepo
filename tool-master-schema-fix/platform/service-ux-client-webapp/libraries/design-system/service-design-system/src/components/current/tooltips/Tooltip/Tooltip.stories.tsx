import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pencil } from 'lucide-react'
import { withActions } from 'storybook/actions/decorator'
import { expect, waitFor, within } from 'storybook/test'
import { Button } from '@/service-design-system/index'
import {
  Tooltip,
  type TooltipProps,
  TooltipTrigger,
  type TooltipTriggerProps
} from './Tooltip'

const DEFAULT_OPEN_DELAY = 1500
const DEFAULT_CLOSE_DELAY = 500
export default {
  //title: 'Design System/Tooltip',
  component: Tooltip,
  argTypes: {
    children: {
      control: {
        type: 'text'
      }
    },
    placement: {
      control: {
        type: 'inline-radio'
      },
      options: [undefined, 'start', 'top', 'bottom', 'end']
    },
    offset: {
      control: {
        type: 'number'
      }
    },
    crossOffset: {
      control: {
        type: 'number'
      }
    }
  },
  parameters: {
    layout: 'centered',
    actions: {
      argTypesRegex: '^on.*'
    }
  },
  render: (args, _context) => (
    <TooltipTrigger>
      <Button
        variant="outline"
        size="icon"
        iconBefore={<Pencil className="size-4" />}
      >
        Edit
      </Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
  decorators: [withActions]
} satisfies Meta<typeof Tooltip>

const createPlay = (triggerArgs: Omit<TooltipTriggerProps, 'children'>) => {
  /*
   * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
   * to learn more about using the canvasElement to query the DOM
   */
  return async ({
    args,
    canvasElement
  }: {
    args: TooltipProps
    canvasElement: HTMLElement
  }) => {
    const canvas = within(canvasElement)
    const DELAY_BUFFER = 500
    const trigger = canvas.getByRole('button')
    expect(trigger, 'The trigger button should be visible').toBeVisible()
    await trigger.focus()
    const withinBody = within(document.body)

    //if isOpen is true, the tooltip should just be there
    if (triggerArgs.isOpen) {
      await waitFor(() =>
        expect(
          withinBody.queryByRole('tooltip'),
          'isOpen = true so the tooltip should be open'
        ).toBeVisible()
      )
      return
    }

    const openDelay =
      triggerArgs.delay === undefined ? DEFAULT_OPEN_DELAY : triggerArgs.delay
    const closeDelay =
      triggerArgs.closeDelay === undefined
        ? DEFAULT_CLOSE_DELAY
        : triggerArgs.closeDelay

    //focus the trigger
    await trigger.focus()

    if (triggerArgs.isDisabled) {
      //wait for the tooltip to be hidden
      await waitFor(
        () =>
          expect(
            withinBody.queryAllByRole('tooltip').length,
            'isDisabled = true, tooltip role should not exist in body for disabled tooltip'
          ).toBe(0),
        {
          timeout: closeDelay + DELAY_BUFFER
        }
      )
      return
    }
    //wait for the tooltip to be visible
    await waitFor(
      () =>
        expect(
          withinBody.queryByRole('tooltip'),
          'isDisabled = false, tooltip should be visible after trigger focus'
        ).toBeVisible(),
      {
        timeout: openDelay + DELAY_BUFFER
      }
    )
    const tooltip = withinBody.queryByRole('tooltip')
    expect(tooltip, 'tooltip role should exist in body').not.toBeNull()
    if (!tooltip) return

    expect(tooltip, 'tooltip should be visible').toBeVisible()

    //blur the trigger
    await trigger.blur()
    //wait for the tooltip to be hidden
    await waitFor(
      () =>
        expect(
          withinBody.queryAllByRole('tooltip').length,
          'tooltip should hide'
        ).toBe(0),
      {
        timeout: closeDelay + DELAY_BUFFER
      }
    )
    expect(
      withinBody.queryByRole('tooltip'),
      'tooltip role should not exist in body'
    ).toBeNull()
  }
}
const play = createPlay({} as TooltipTriggerProps)
export const Basic: StoryObj<typeof Tooltip> = {
  args: {
    children: 'This is the tooltip content'
  },
  play
}
export const Start: StoryObj<typeof Tooltip> = {
  args: {
    children: 'Start positioning',
    placement: 'start'
  },
  play
}
export const Top: StoryObj<typeof Tooltip> = {
  args: {
    children: 'Top positioning',
    placement: 'top'
  },
  play
}
export const Bottom: StoryObj<typeof Tooltip> = {
  args: {
    children: 'Bottom positioning',
    placement: 'bottom'
  },
  play
}
export const End: StoryObj<typeof Tooltip> = {
  args: {
    children: 'End positioning',
    placement: 'end'
  },
  play
}
export const Offset: StoryObj<typeof Tooltip> = {
  args: {
    children: 'Offset positioning',
    placement: 'top',
    offset: 50
  },
  play
}
export const CrossOffset: StoryObj<typeof Tooltip> = {
  args: {
    children: 'Cross offset positioning',
    placement: 'top',
    crossOffset: 50
  },
  play
}
export const CrossOffsetAndOffset: StoryObj<typeof Tooltip> = {
  args: {
    children: 'Cross offset and offset positioning',
    placement: 'top',
    offset: 50,
    crossOffset: 100
  },
  play
}
export const Disabled: StoryObj<typeof Tooltip> = {
  render: (args, _context) => (
    <TooltipTrigger isDisabled>
      <Button>
        Disable a tooltip by setting isDisabled prop on TooltipTrigger element
      </Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
  args: {
    children: 'Disabled tooltip'
  },
  play: createPlay({ isDisabled: true })
}
export const DefaultOpen: StoryObj<typeof Tooltip> = {
  render: (args, _context) => (
    <TooltipTrigger defaultOpen>
      <Button>
        Force a tooltip to be open by setting isOpen prop on TooltipTrigger
        element
      </Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
  args: {
    children:
      'Open by default (should close after blur or moving the mouse away)'
  },
  play: createPlay({ defaultOpen: true })
}
export const Open: StoryObj<typeof Tooltip> = {
  render: (args, _context) => (
    <TooltipTrigger isOpen>
      <Button>
        Force a tooltip to be open by setting isOpen prop on TooltipTrigger
        element
      </Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
  args: {
    children: 'Open (controlled - events disabled)'
  },
  play: createPlay({ isOpen: true })
}
export const OnFocusOnly: StoryObj<typeof Tooltip> = {
  render: (args, _context) => (
    <TooltipTrigger trigger="focus">
      <Button>Tooltip opens only on focus event for trigger</Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
  args: {
    children: 'You focused on the trigger button!'
  },
  play: createPlay({ trigger: 'focus' })
}
export const NoOpenDelay: StoryObj<typeof Tooltip> = {
  render: (args, _context) => (
    <TooltipTrigger delay={0}>
      <Button>Tooltip opens without delay</Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
  args: {
    children: 'Hi there I am a tooltip'
  },
  play: createPlay({ delay: 0 })
}
export const NoCloseDelay: StoryObj<typeof Tooltip> = {
  render: (args, _context) => (
    <TooltipTrigger closeDelay={0}>
      <Button>Tooltip closes without delay</Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
  args: {
    children: 'Hi there I am a tooltip'
  },
  play: createPlay({ closeDelay: 0 })
}
export const NoOpenOrCloseDelay: StoryObj<typeof Tooltip> = {
  render: (args, _context) => (
    <TooltipTrigger delay={0} closeDelay={0}>
      <Button>Tooltip opens & closes without delay</Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
  args: {
    children: 'Hi there I am a tooltip'
  },
  play: createPlay({ delay: 0, closeDelay: 0 })
}
