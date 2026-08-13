import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { EYEBROW_DEFAULTS, Eyebrow } from './Eyebrow'

const eyebrowVariantClasses = {
  'eyebrow-default': [
    '[font-size:var(--font-size-xxs)]',
    '[line-height:var(--font-line-height-xs)]',
    'tracking-[0.08em]'
  ]
} as const

const eyebrowPlay = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: any
}) => {
  const { variant, children, className } = args
  const canvas = within(canvasElement)
  const eyebrow = canvas.getByText(children)

  await expect(eyebrow).toBeInTheDocument()
  await expect(eyebrow.tagName.toLowerCase()).toBe('p')

  await expect(eyebrow).toHaveClass('[font-family:var(--font-family-body)]')
  await expect(eyebrow).toHaveClass('[color:var(--tokens-nav-text-sub)]')
  await expect(eyebrow).toHaveClass('font-semibold')
  await expect(eyebrow).toHaveClass('uppercase')

  const styleVariant = variant || EYEBROW_DEFAULTS.variant

  for (const cls of eyebrowVariantClasses[
    styleVariant as keyof typeof eyebrowVariantClasses
  ]) {
    await expect(eyebrow).toHaveClass(cls)
  }

  if (className) {
    const classes = className.split(' ')
    for (const cls of classes) {
      await expect(eyebrow).toHaveClass(cls)
    }
  }
}

const meta: Meta<typeof Eyebrow> = {
  component: Eyebrow,
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['eyebrow-default'],
      description: 'Eyebrow variant (styling)',
      table: {
        type: { summary: 'string' },
        defaultValue: { summary: EYEBROW_DEFAULTS.variant }
      }
    },
    children: {
      control: 'text',
      description: 'Eyebrow content',
      table: {
        type: { summary: 'ReactNode' }
      }
    },
    className: {
      control: 'text',
      description: 'Additional CSS classes',
      table: {
        type: { summary: 'string' }
      }
    }
  }
}

export default meta
type Story = StoryObj<typeof Eyebrow>

export const Default: Story = {
  args: {
    children: 'Eyebrow Default Variant'
  },
  play: eyebrowPlay
}

export const EyebrowDefault: Story = {
  args: {
    variant: 'eyebrow-default',
    children: 'Eyebrow Default'
  },
  play: eyebrowPlay
}

export const CustomStyles: Story = {
  args: {
    className: 'text-primary italic underline',
    children: 'Eyebrow with custom styles'
  },
  play: eyebrowPlay
}
