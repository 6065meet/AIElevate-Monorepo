import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { PARAGRAPH_DEFAULTS, Paragraph } from './Paragraph'

// Generic play function for paragraph stories
const paragraphPlay = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: any
}) => {
  const {
    component,
    variant,
    tone,
    weight,
    emphasis,
    align,
    lineHeight,
    grow,
    truncate,
    noWrap,
    children,
    className
  } = args
  const canvas = within(canvasElement)
  const paragraph = canvas.getByText(children)

  // Check if the paragraph is rendered
  await expect(paragraph).toBeInTheDocument()

  // Check if it's a paragraph element
  const expectedComponent = component ?? PARAGRAPH_DEFAULTS.component
  await expect(paragraph.tagName.toLowerCase()).toBe(expectedComponent)

  // Check if it has the correct base classes
  await expect(paragraph).toHaveClass('[font-family:var(--font-family-body)]')

  const expectedWeight = weight ?? PARAGRAPH_DEFAULTS.weight
  const weightClasses = {
    normal: 'font-normal',
    medium: 'font-medium'
  }
  if (!className?.includes('font-')) {
    await expect(paragraph).toHaveClass(
      weightClasses[expectedWeight as keyof typeof weightClasses]
    )
  }

  const expectedEmphasis = emphasis ?? PARAGRAPH_DEFAULTS.emphasis
  const emphasisClasses = {
    normal: 'not-italic',
    italic: 'italic'
  }
  if (!className?.includes('italic') && !className?.includes('not-italic')) {
    await expect(paragraph).toHaveClass(
      emphasisClasses[expectedEmphasis as keyof typeof emphasisClasses]
    )
  }

  const expectedTone = tone ?? PARAGRAPH_DEFAULTS.tone
  const toneClasses = {
    default: '[color:var(--tokens-nav-text-sub)]',
    muted: '[color:var(--tokens-base-text-50)]',
    foreground: '[color:var(--tokens-base-text)]',
    error: '[color:var(--tokens-error-text)]',
    subtle: '[color:var(--neutral-neutral-500)]'
  }
  if (!className?.includes('text-')) {
    await expect(paragraph).toHaveClass(
      toneClasses[expectedTone as keyof typeof toneClasses]
    )
  }

  const expectedAlign = align ?? PARAGRAPH_DEFAULTS.align
  const alignClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right'
  }
  if (
    !className?.includes('text-left') &&
    !className?.includes('text-center') &&
    !className?.includes('text-right')
  ) {
    await expect(paragraph).toHaveClass(
      alignClasses[expectedAlign as keyof typeof alignClasses]
    )
  }

  const expectedLineHeight = lineHeight ?? PARAGRAPH_DEFAULTS.lineHeight
  const lineHeightClasses = {
    compact: 'leading-[150%]',
    tight: 'leading-4'
  }
  if (expectedLineHeight !== 'default' && !className?.includes('leading-')) {
    await expect(paragraph).toHaveClass(
      lineHeightClasses[expectedLineHeight as keyof typeof lineHeightClasses]
    )
  }

  if (grow) {
    await expect(paragraph).toHaveClass('flex-1')
  }
  if (truncate) {
    await expect(paragraph).toHaveClass('truncate')
  }
  if (noWrap) {
    await expect(paragraph).toHaveClass('whitespace-nowrap')
  }

  // Check styling based on variant
  const styleVariant = variant || PARAGRAPH_DEFAULTS.variant

  // Map of expected style classes based on paragraph variant
  const variantClasses = {
    body: [
      '[font-size:var(--font-size-sm)]',
      '[line-height:var(--font-line-height-sm)]'
    ],
    'sub-text': [
      '[font-size:var(--font-size-xs)]',
      '[line-height:var(--font-line-height-xs)]'
    ],
    caption: [
      '[font-size:var(--font-size-xxs)]',
      '[line-height:var(--font-line-height-xs)]'
    ]
  }

  // Check if it has the correct styling class for its variant
  for (const cls of variantClasses[
    styleVariant as keyof typeof variantClasses
  ]) {
    await expect(paragraph).toHaveClass(cls)
  }

  // If custom class is provided, check if it's applied
  if (className) {
    const classes = className.split(' ')
    for (const cls of classes) {
      await expect(paragraph).toHaveClass(cls)
    }
  }
}

const meta: Meta<typeof Paragraph> = {
  //title: 'Design System/Typography/Paragraph',
  component: Paragraph,
  argTypes: {
    component: {
      control: { type: 'select' },
      options: ['p', 'span', 'div'],
      description: 'Root element override',
      table: {
        type: { summary: 'string' },
        defaultValue: { summary: PARAGRAPH_DEFAULTS.component }
      }
    },
    variant: {
      control: { type: 'select' },
      options: ['body', 'sub-text', 'caption'],
      description: 'Paragraph variant (styling)',
      table: {
        type: { summary: 'string' },
        defaultValue: { summary: PARAGRAPH_DEFAULTS.variant }
      }
    },
    tone: {
      control: { type: 'select' },
      options: ['default', 'muted', 'foreground', 'error', 'subtle'],
      table: {
        defaultValue: { summary: PARAGRAPH_DEFAULTS.tone }
      }
    },
    weight: {
      control: { type: 'select' },
      options: ['normal', 'medium'],
      table: {
        defaultValue: { summary: PARAGRAPH_DEFAULTS.weight }
      }
    },
    emphasis: {
      control: { type: 'select' },
      options: ['normal', 'italic'],
      table: {
        defaultValue: { summary: PARAGRAPH_DEFAULTS.emphasis }
      }
    },
    align: {
      control: { type: 'select' },
      options: ['left', 'center', 'right'],
      table: {
        defaultValue: { summary: PARAGRAPH_DEFAULTS.align }
      }
    },
    lineHeight: {
      control: { type: 'select' },
      options: ['default', 'compact', 'tight'],
      table: {
        defaultValue: { summary: PARAGRAPH_DEFAULTS.lineHeight }
      }
    },
    grow: {
      control: 'boolean'
    },
    truncate: {
      control: 'boolean'
    },
    noWrap: {
      control: 'boolean'
    },
    children: {
      control: 'text',
      description: 'Paragraph content',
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
type Story = StoryObj<typeof Paragraph>

export const Default: Story = {
  args: {
    children:
      'This is a default paragraph with the caption variant styling. It demonstrates the standard paragraph text appearance in the design system.'
  },
  play: paragraphPlay
}

export const AsSpan: Story = {
  args: {
    component: 'span',
    children:
      'This paragraph is rendered as a span while keeping the same typography variant and tone system.'
  },
  play: paragraphPlay
}

export const Body: Story = {
  args: {
    variant: 'body',
    children:
      'This is a paragraph with the body variant. It uses the primary body text sizing with standard paragraph typography tokens.'
  },
  play: paragraphPlay
}

export const SubText: Story = {
  args: {
    variant: 'sub-text',
    children:
      'This is a paragraph with the sub-text variant. It uses the smaller body text sizing with standard paragraph typography tokens.'
  },
  play: paragraphPlay
}

export const Caption: Story = {
  args: {
    variant: 'caption',
    children:
      'This is a paragraph with the caption variant. It uses smaller text sizing with the base font styling applied.'
  },
  play: paragraphPlay
}

export const CustomStyles: Story = {
  args: {
    className: 'text-primary font-bold italic underline',
    children:
      'This paragraph has custom styles applied, including primary color, bold weight, italic styling, and underline decoration.'
  },
  play: paragraphPlay
}

export const MutedTruncated: Story = {
  args: {
    tone: 'muted',
    truncate: true,
    grow: true,
    children:
      'This paragraph demonstrates the muted tone and truncation helpers exposed as first-class props.'
  },
  play: paragraphPlay
}

export const LongText: Story = {
  args: {
    children:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium.'
  },
  play: paragraphPlay
}
