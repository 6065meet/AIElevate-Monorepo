import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { TEXT_DEFAULTS, Text } from './Text'

const meta: Meta<typeof Text> = {
  component: Text,
  args: {
    children: 'Sample text'
  },
  argTypes: {
    component: {
      control: { type: 'select' },
      options: ['span', 'p', 'div', 'strong']
    },
    variant: {
      control: { type: 'select' },
      options: [
        'normal',
        'strong',
        'error',
        'success',
        'body',
        'sub-text',
        'caption',
        'inherit'
      ]
    },
    tone: {
      control: { type: 'select' },
      options: [undefined, 'error', 'success', 'warn', 'muted', 'neutral']
    }
  }
}

export default meta

type Story = StoryObj<typeof Text>

const play = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: Record<string, unknown>
}) => {
  const canvas = within(canvasElement)
  const text = canvas.getByText(String(args.children ?? 'Sample text'))

  await expect(text).toBeInTheDocument()
  await expect(text.tagName.toLowerCase()).toBe(
    String(args.component ?? TEXT_DEFAULTS.component)
  )
}

export const Default: Story = {
  play
}

export const SemanticVariants: Story = {
  render: () => (
    <div className="space-y-2">
      <Text variant="normal">Normal</Text>
      <Text variant="strong">Strong</Text>
      <Text variant="error">Error</Text>
      <Text variant="success">Success</Text>
    </div>
  )
}

export const Tones: Story = {
  render: () => (
    <div className="space-y-2">
      <Text variant="normal" tone="error">
        Normal scale, error tone
      </Text>
      <Text variant="normal" tone="success">
        Normal scale, success tone
      </Text>
      <Text variant="normal" tone="warn">
        Normal scale, warn tone
      </Text>
      <Text variant="normal" tone="muted">
        Normal scale, muted tone
      </Text>
      <p className="text-2xl font-semibold">
        Inherited scale with a{' '}
        <Text variant="inherit" tone="success">
          success-toned value
        </Text>{' '}
        inline.
      </p>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Tone swaps the variant's color token while keeping its scale.
    const errorToned = canvas.getByText('Normal scale, error tone')
    await expect(errorToned.className).toContain(
      'text-[var(--tokens-error-text)]'
    )
    await expect(errorToned.className).toContain(
      '[font-size:var(--font-size-xxs)]'
    )

    // variant="inherit" contributes no scale classes of its own.
    const inherited = canvas.getByText('success-toned value')
    await expect(inherited.className).toContain(
      'text-[var(--tokens-success-text)]'
    )
    await expect(inherited.className).not.toContain('[font-size:')
  }
}

export const ParagraphCompatible: Story = {
  render: () => (
    <div className="space-y-2">
      <Text component="p" variant="body">
        Body variant rendered as paragraph.
      </Text>
      <Text component="p" variant="sub-text">
        Sub-text variant rendered as paragraph.
      </Text>
      <Text component="p" variant="caption">
        Caption variant rendered as paragraph.
      </Text>
    </div>
  )
}
