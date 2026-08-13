import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { FieldCounterSelectors } from '@/service-design-system/selectors/components'
import { FieldCounter, type FieldCounterProps } from './FieldCounter'

export default {
  component: FieldCounter,
  argTypes: {
    current: {
      control: { type: 'number' },
      description: 'Current count value'
    },
    max: {
      control: { type: 'number' },
      description: 'Maximum allowed value'
    },
    unit: {
      control: { type: 'text' },
      description: 'Unit label rendered after the count'
    },
    show: {
      type: 'boolean',
      description: 'Whether to render the counter at all'
    }
  }
} satisfies Meta<typeof FieldCounter>

const play = async ({
  args,
  canvasElement
}: {
  args: FieldCounterProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const counter = canvas.getByTestId(FieldCounterSelectors.container)

  await expect(counter).toBeVisible()
  await expect(counter).toHaveTextContent(
    `${args.current}/${args.max} ${args.unit}`
  )

  if (args.current > args.max) {
    await expect(counter).toHaveClass('text-token-error-text')
  } else if (args.current > args.max * 0.85) {
    await expect(counter).toHaveClass('text-token-warn-text')
  }
}

export const Default: StoryObj<typeof FieldCounter> = {
  args: { current: 120, max: 500, unit: 'Characters' },
  play
} satisfies StoryObj<typeof FieldCounter>

export const NearLimit: StoryObj<typeof FieldCounter> = {
  args: { current: 90, max: 100, unit: 'Emails' },
  play
} satisfies StoryObj<typeof FieldCounter>

export const OverLimit: StoryObj<typeof FieldCounter> = {
  args: { current: 120, max: 100, unit: 'Characters' },
  play
} satisfies StoryObj<typeof FieldCounter>
