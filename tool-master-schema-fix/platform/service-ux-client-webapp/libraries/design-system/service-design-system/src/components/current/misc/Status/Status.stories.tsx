import type { Meta, StoryObj } from '@storybook/react-vite'
import React from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Status, type StatusProps } from './Status'

export default {
  //title: 'Design System/Status',
  component: Status,
  argTypes: {
    leftLabel: {
      control: { type: 'text' },
      description: 'Left label for the Status, takes in a string or React node.'
    },
    rightLabel: {
      control: { type: 'text' },
      description:
        'Right label for the Status, takes in a string or React node.'
    },
    isEnabled: {
      type: 'boolean',
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the status is enabled or not'
    }
  },
  render: (args, context) => {
    return (
      <Status
        {...args}
        data-testid={
          context.viewMode === 'story' ? 'status-testing' : undefined
        }
      />
    )
  },
  decorators: [withActions]
} satisfies Meta<typeof Status>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: StatusProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const statusElement = canvas.getByTestId('status-testing')

  // Ensure the Status component is visible
  await expect(statusElement).toBeVisible()

  // Check if the left label is rendered
  if (args.leftLabel) {
    if (typeof args.leftLabel === 'string') {
      const leftLabel = canvas.getByText(args.leftLabel)
      await expect(leftLabel).toBeVisible()
    } else {
      const leftLabelContainer = canvas.getByTestId('custom-left-label')
      await expect(leftLabelContainer).toBeVisible()
    }
  }

  // Check if the right label is rendered
  if (args.rightLabel) {
    if (typeof args.rightLabel === 'string') {
      const rightLabel = canvas.getByText(args.rightLabel)
      await expect(rightLabel).toBeVisible()
    } else {
      const rightLabelContainer = canvas.getByTestId('custom-right-label')
      await expect(rightLabelContainer).toBeVisible()
    }
  }

  // Check the `isEnabled` state
  if (args.isEnabled) {
    await expect(statusElement).toHaveClass('disabled')
  } else {
    await expect(statusElement).not.toHaveClass('disabled')
  }
}
export const Default: StoryObj<typeof Status> = {
  args: {},
  play
} satisfies StoryObj<typeof Status>

export const LeftLabel: StoryObj<typeof Status> = {
  args: { leftLabel: 'Enabled' },
  play
} satisfies StoryObj<typeof Status>

export const RightLabel: StoryObj<typeof Status> = {
  args: { rightLabel: 'Enabled' },
  play
} satisfies StoryObj<typeof Status>

export const BothLabels: StoryObj<typeof Status> = {
  args: {
    leftLabel: (
      <div data-testid="custom-left-label" className="text-[#f08f19] underline">
        Custom Label
      </div>
    ),
    rightLabel: (
      <div
        data-testid="custom-right-label"
        className="text-[#f08f19] underline"
      >
        Custom Label
      </div>
    )
  },
  play
} satisfies StoryObj<typeof Status>

export const Disabled: StoryObj<typeof Status> = {
  args: { leftLabel: 'Disabled', isEnabled: false },
  play
} satisfies StoryObj<typeof Status>
