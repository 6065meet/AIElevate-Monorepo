import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Slider, type SliderProps } from './Slider'

export default {
  //title: 'Design System/Slider',
  component: Slider,
  argTypes: {
    minValue: {
      control: { type: 'number' },
      description: 'Minimum value of the slider'
    },
    maxValue: {
      control: { type: 'number' },
      description: 'Maximum value of the slider'
    },
    step: {
      control: { type: 'number' },
      description: 'Step value for the slider'
    },
    leftLabel: {
      control: { type: 'text' },
      description: 'Left label for the slider, takes in a string or React node.'
    },
    rightLabel: {
      control: { type: 'text' },
      description:
        'Right label for the slider, takes in a string or React node.'
    },
    formatOptions: {
      control: { type: 'object' },
      description:
        'Options to format the output value, e.g., `{ style: "currency", currency: "USD" }`'
    }
  },
  parameters: {
    actions: {
      handles: ['click input']
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof Slider>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: SliderProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  // Find the slider output element
  const slider = canvas.getByRole('slider')
  await expect(slider).toBeVisible()

  // Check if the left label is rendered
  if (args.leftLabel) {
    if (typeof args.leftLabel === 'string') {
      // If the label is a string, check for text
      const leftLabel = canvas.getByText(args.leftLabel)
      await expect(leftLabel).toBeVisible()
    } else {
      // If the label is a ReactNode, query its rendered structure
      const leftLabelContainer = canvas.getByTestId('left-label')
      await expect(leftLabelContainer).toBeVisible()
    }
  }

  // Check if the right label is rendered
  if (args.rightLabel) {
    if (typeof args.rightLabel === 'string') {
      // If the label is a string, check for text
      const rightLabel = canvas.getByText(args.rightLabel)
      await expect(rightLabel).toBeVisible()
    } else {
      console.log('REACT')
      // If the label is a ReactNode, query its rendered structure
      const rightLabelContainer = canvas.getByTestId('right-label')
      await expect(rightLabelContainer).toBeVisible()
    }
  }

  // Get the initial value of the slider
  const initialValue = Number(
    slider.getAttribute('aria-valuetext')?.replace(/[^0-9.-]+/g, '')
  )
  // Simulate user interaction to increase the slider value
  await userEvent.click(slider)
  await userEvent.keyboard('{ArrowRight}')
  // Wait for the DOM to update and get the updated value
  await waitFor(() => {
    const updatedValue = Number(
      slider.getAttribute('aria-valuetext')?.replace(/[^0-9.-]+/g, '')
    )
    console.log('Initial Value:', initialValue, 'Updated Value:', updatedValue)
    // Assert that the updated value is greater than the initial value
    expect(updatedValue).toBeGreaterThan(initialValue)
  })
}
export const Default: StoryObj<typeof Slider> = {
  args: {},
  play
} satisfies StoryObj<typeof Slider>

export const CustomedSlider: StoryObj<typeof Slider> = {
  args: {
    className: 'w-[250px] h-[50px]'
  },
  play
} satisfies StoryObj<typeof Slider>

export const Currency: StoryObj<typeof Slider> = {
  args: {
    minValue: 0,
    maxValue: 1000,
    leftLabel: '$0',
    rightLabel: '$1,000',
    step: 100,
    formatOptions: { style: 'currency', currency: 'USD' }
  },
  play
} satisfies StoryObj<typeof Slider>

export const CustomLabels: StoryObj<typeof Slider> = {
  args: {
    rightLabel: (
      <div data-testid="left-label" className="text-[#f08f19] underline">
        Custom Right Label
      </div>
    ),
    leftLabel: (
      <div data-testid="right-label" className="text-[#6ed4b2] font-bold">
        Custom Left Label
      </div>
    )
  },
  play
} satisfies StoryObj<typeof Slider>
