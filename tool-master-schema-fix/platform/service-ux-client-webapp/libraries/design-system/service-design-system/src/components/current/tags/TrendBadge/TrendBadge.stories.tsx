import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { TrendBadgeSelectors } from '@/service-design-system/selectors/components'
import { TrendBadge, type TrendBadgeProps } from './TrendBadge'

export default {
  component: TrendBadge,
  argTypes: {
    direction: {
      control: 'inline-radio',
      options: ['positive', 'negative'],
      description: 'Positive deltas use success colors; negative use error'
    },
    children: {
      control: { type: 'text' },
      description: 'Composed label content'
    }
  }
} satisfies Meta<typeof TrendBadge>

const play = async ({
  args,
  canvasElement
}: {
  args: TrendBadgeProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const badge = canvas.getByTestId(TrendBadgeSelectors.container)

  await expect(badge).toBeVisible()

  if (args.direction === 'positive') {
    await expect(badge).toHaveClass('bg-token-success-bg')
  } else {
    await expect(badge).toHaveClass('bg-token-error-bg')
  }
}

export const Positive: StoryObj<typeof TrendBadge> = {
  args: { direction: 'positive', children: '$270 more (+5%)' },
  play
} satisfies StoryObj<typeof TrendBadge>

export const Negative: StoryObj<typeof TrendBadge> = {
  args: { direction: 'negative', children: '4 fewer (-2%)' },
  play
} satisfies StoryObj<typeof TrendBadge>

export const WithEmphasis: StoryObj<typeof TrendBadge> = {
  args: {
    direction: 'positive',
    children: (
      <>
        12 <strong>more</strong> (+8%)
      </>
    )
  },
  play
} satisfies StoryObj<typeof TrendBadge>
