import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, within } from 'storybook/test'
import {
  expectIconIsWithinContainer,
  TEST_ICON_1,
  TEST_ICON_2,
  TEST_ICON_LIST,
  TEST_ICON_LIST_LABELS
} from '@/service-design-system/lib/testing'
import { BoxLabel, type BoxLabelProps } from './BoxLabel'

export default {
  //title: 'Design System/BoxLabel',
  component: BoxLabel,
  argTypes: {
    iconBefore: {
      options: Object.keys(TEST_ICON_LIST),
      mapping: TEST_ICON_LIST,
      control: {
        type: 'select',
        labels: TEST_ICON_LIST_LABELS
      }
    },
    iconAfter: {
      options: Object.keys(TEST_ICON_LIST),
      mapping: TEST_ICON_LIST,
      control: {
        type: 'select',
        labels: TEST_ICON_LIST_LABELS
      }
    },
    label: {
      control: { type: 'text' },
      description: 'The label text or React node to display.'
    }
  },

  parameters: {
    actions: {
      handles: ['click input']
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof BoxLabel>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: BoxLabelProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  // Check if the label is rendered
  if (args.label) {
    if (typeof args.label === 'string') {
      const label = canvas.getByText(args.label)
      await expect(label).toBeVisible()
    } else {
      const labelContainer = canvas.getByTestId('custom-label')
      await expect(labelContainer).toBeVisible()
    }
  }

  if (args.iconAfter)
    expectIconIsWithinContainer(
      'iconAfter should be rendered',
      canvasElement,
      args.iconAfter
    )

  if (args.iconBefore)
    expectIconIsWithinContainer(
      'iconBefore should be rendered',
      canvasElement,
      args.iconBefore
    )
}
export const Default: StoryObj<typeof BoxLabel> = {
  args: { label: 'Some Label' },
  play
} satisfies StoryObj<typeof BoxLabel>

export const Rounded: StoryObj<typeof BoxLabel> = {
  args: { label: 'Rounded Label', className: 'rounded-lg' },
  play
} satisfies StoryObj<typeof BoxLabel>

export const GrayBackground: StoryObj<typeof BoxLabel> = {
  args: { label: 'Background Colored Label', className: 'bg-gray-300' },
  play
} satisfies StoryObj<typeof BoxLabel>

export const IconLabel: StoryObj<typeof BoxLabel> = {
  args: {
    label: 'Label with Icons',
    iconBefore: TEST_ICON_1,
    iconAfter: TEST_ICON_2,
    className: 'justify-center gap-[16px]'
  },
  play
} satisfies StoryObj<typeof BoxLabel>

export const ElementAsLabel: StoryObj<typeof BoxLabel> = {
  args: {
    label: (
      <div data-testid="custom-label" className="text-[#f08f19] underline">
        Custom Label
      </div>
    )
  },
  play
} satisfies StoryObj<typeof BoxLabel>
