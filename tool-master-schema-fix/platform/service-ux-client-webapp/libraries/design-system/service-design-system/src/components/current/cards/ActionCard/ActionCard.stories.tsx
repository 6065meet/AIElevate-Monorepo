import type { Meta, StoryObj } from '@storybook/react-vite'
import { Percent } from 'lucide-react'
import { expect, within } from 'storybook/test'
import { Stack } from '@/service-design-system/components/current/layout/Stack'
import { StyledIcon } from '@/service-design-system/components/current/misc/StyledIcon'
import { BasicTag } from '@/service-design-system/components/current/tags/BasicTag'
import { BasicTagGroup } from '@/service-design-system/components/current/tags/BasicTagGroup'
import { Display } from '@/service-design-system/components/current/typography/Display'
import { Paragraph } from '@/service-design-system/components/current/typography/Paragraph'
import { ActionCardSelectors } from '@/service-design-system/selectors/components'
import { ActionCard } from './ActionCard'

type ActionCardTagItem = {
  id: string
  label: string
  variant: 'red' | 'yellow'
  shape?: 'tag' | 'pill'
}

const DETAILED_SUPPORTING_TAGS: ActionCardTagItem[] = [
  { id: 'critical', label: 'Tag Label', variant: 'red' },
  { id: 'warning', label: 'Tag Label', variant: 'yellow' }
]

const DETAILED_PILL_TAG: ActionCardTagItem[] = [
  { id: 'pill', label: 'Pill Label', variant: 'red', shape: 'pill' }
]

const meta = {
  title: 'Components/Current/Cards/ActionCard',
  component: ActionCard,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Polymorphic, actionable card primitive built on Box, Grid, and Stack. Use `title` for the built-in heading slot (customizable with `titleLevel` and `titleVariant`), or omit `title` and fully compose your own heading inside `children`. Use `bodyVariant` to control plain-text body typography without composing `Paragraph`. Use `beforeTrailing` for content that should appear before the chevron.'
      }
    }
  },
  tags: ['autodocs'],
  args: {
    title: 'Lorem ipsum dolor sit amet consectetur.',
    children:
      'Lorem ipsum dolor sit amet consectetur. Ut metus placerat duis nisl. Nulla vitae leo eu amet tincidunt. Ac leo faucibus congue massa in. Morbi libero egestas integer tortor magna nunc nec.'
  },
  argTypes: {
    tone: {
      control: { type: 'select' },
      options: ['neutral', 'positive', 'negative']
    },
    isDisabled: { control: 'boolean' },
    component: { control: false },
    children: { control: false },
    bodyVariant: {
      control: { type: 'select' },
      options: ['body', 'sub-text', 'caption'],
      description:
        'Paragraph variant applied when body content is plain text (string/number).'
    },
    leading: { control: false },
    beforeTrailing: { control: false },
    trailing: { control: false },
    titleLevel: {
      control: { type: 'select' },
      options: [1, 2, 3, 4, 5, 6],
      description: 'Semantic heading level for the built-in title slot'
    },
    titleVariant: {
      control: { type: 'select' },
      options: ['actionCardTitle', 'cardTitle', 'subheading', 'heading'],
      description: 'Headline visual variant for the built-in title slot'
    },
    onClick: { action: 'clicked' }
  }
} satisfies Meta<typeof ActionCard>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Default ActionCard using the simplest setup: title plus plain string body content, while relying on built-in defaults for tone and title styling. Use `bodyVariant` to switch the plain-text body look without wrapping content in `Paragraph`.'
      }
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const card = canvas.getByTestId(ActionCardSelectors.container)
    const trailing = canvas.getByTestId(ActionCardSelectors.trailing)
    const trailingIcon = trailing.querySelector('svg')

    await expect(card).toBeVisible()
    await expect(card).toHaveAttribute('data-tone', 'neutral')
    await expect(card).toHaveAttribute('data-variant', 'neutral')
    await expect(card).toHaveClass(
      'hover:border-[var(--tokens-cta-secondary-base)]'
    )
    await expect(card).toHaveClass('dark:hover:border-white')
    await expect(card).not.toHaveClass('hover:bg-[var(--tokens-panel-bg)]')
    await expect(trailingIcon).not.toBeNull()
    await expect(trailingIcon).toHaveClass('group-hover:scale-125')
    await expect(trailingIcon).toHaveClass('group-hover:translate-x-0.5')
    await expect(trailingIcon).toHaveClass('transition-transform')
  }
}

export const BodyVariantBody: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Plain string body content rendered with `bodyVariant="body"` for a larger body text style without composing `Paragraph` manually.'
      }
    }
  },
  args: {
    bodyVariant: 'body'
  }
}

export const BodyVariantCaption: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Plain string body content rendered with `bodyVariant="caption"` for a more compact text style without composing `Paragraph` manually.'
      }
    }
  },
  args: {
    bodyVariant: 'caption'
  }
}

export const Detailed: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Detailed composition with the built-in title slot and tag groups in the body. `beforeTrailing` is used for the right-side pill so it stays aligned independently of title/body height.'
      }
    }
  },
  args: {
    title: 'Lorem ipsum dolor sit amet consectetur.'
  },
  render: args => (
    <div className="w-full max-w-[76rem]">
      <ActionCard
        {...args}
        beforeTrailing={
          <BasicTagGroup items={DETAILED_PILL_TAG}>
            {(item: ActionCardTagItem) => (
              <BasicTag variant={item.variant} size="micro" shape="pill">
                {item.label}
              </BasicTag>
            )}
          </BasicTagGroup>
        }
      >
        <Stack spacing={0.5}>
          <BasicTagGroup items={DETAILED_SUPPORTING_TAGS}>
            {(item: ActionCardTagItem) => (
              <BasicTag variant={item.variant} size="micro" shape="tag">
                {item.label}
              </BasicTag>
            )}
          </BasicTagGroup>
          <Paragraph component="span" variant="sub-text">
            Lorem ipsum dolor sit amet consectetur. Blandit tristique faucibus
            senectus felis et. Orci odio lacus nullam a. Suspendisse
            sollicitudin cursus vulputate.
          </Paragraph>
        </Stack>
      </ActionCard>
    </div>
  )
}

export const ComposedTitleInBody: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Title slot omitted on purpose. This simplified example composes a custom title directly in `children` with `Display` to show that ActionCard can support very different title scales and typography treatments.'
      }
    }
  },
  args: {
    title: undefined
  },
  render: args => (
    <div className="w-full max-w-[76rem]">
      <ActionCard {...args}>
        <Stack spacing={0.5}>
          <Display level={3} variant="large">
            Custom composed display title
          </Display>
          <Paragraph component="span" variant="sub-text">
            Use your own title element inside children when you need a
            completely different visual treatment than the built-in title slot.
          </Paragraph>
        </Stack>
      </ActionCard>
    </div>
  )
}

export const Compact: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Compact presentation with no built-in title. Useful for denser list rows where only body content is needed.'
      }
    }
  },
  args: {
    title: undefined,
    className: 'py-[var(--spacing-standard-8,0.5rem)]',
    children:
      'Lorem ipsum dolor sit amet consectetur. Ut metus placerat duis nisl. Nulla vitae leo eu amet tincidunt. Ac leo faucibus congue massa in.',
    leading: (
      <StyledIcon variant="filled" size="tiny" color="neutral">
        <Percent aria-hidden />
      </StyledIcon>
    )
  },
  render: args => (
    <div className="w-full max-w-[44rem]">
      <ActionCard {...args} />
    </div>
  )
}

export const PositiveTone: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Positive tone variant with compact layout. This demonstrates how visual tone can be changed independently of title slot usage.'
      }
    }
  },
  args: {
    title: undefined,
    className: 'py-[var(--spacing-standard-8,0.5rem)]',
    tone: 'positive',
    children:
      'Lorem ipsum dolor sit amet consectetur. Ut metus placerat duis nisl. Nulla vitae leo eu amet tincidunt. Ac leo faucibus congue massa in.',
    leading: (
      <StyledIcon variant="filled" size="tiny" color="success">
        <Percent aria-hidden />
      </StyledIcon>
    )
  },
  render: args => (
    <div className="w-full max-w-[44rem]">
      <ActionCard {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const card = canvas.getByTestId(ActionCardSelectors.container)

    await expect(card).toBeVisible()
    await expect(card).toHaveAttribute('data-tone', 'positive')
    await expect(card).toHaveAttribute('data-variant', 'success')
    await expect(card).toHaveClass('bg-[var(--tokens-success-extra-light)]')
    await expect(card).toHaveClass('border-[var(--tokens-success-extra-light)]')
    await expect(card).toHaveClass('hover:border-[var(--tokens-success-light)]')
    await expect(card).not.toHaveClass('hover:bg-[var(--tokens-success-light)]')
  }
}

export const NegativeTone: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Negative tone variant with compact layout. This demonstrates error-state emphasis while preserving the same ActionCard structure.'
      }
    }
  },
  args: {
    title: undefined,
    className: 'py-[var(--spacing-standard-8,0.5rem)]',
    tone: 'negative',
    children:
      'Lorem ipsum dolor sit amet consectetur. Ut metus placerat duis nisl. Nulla vitae leo eu amet tincidunt. Ac leo faucibus congue massa in.',
    leading: (
      <StyledIcon variant="filled" size="tiny" color="error">
        <Percent aria-hidden />
      </StyledIcon>
    )
  },
  render: args => (
    <div className="w-full max-w-[44rem]">
      <ActionCard {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const card = canvas.getByTestId(ActionCardSelectors.container)

    await expect(card).toBeVisible()
    await expect(card).toHaveAttribute('data-tone', 'negative')
    await expect(card).toHaveAttribute('data-variant', 'error')
    await expect(card).toHaveClass('bg-[var(--surface-card)]')
    await expect(card).toHaveClass('border-[var(--tokens-base-border)]')
    await expect(card).toHaveClass('dark:border-white/30')
    await expect(card).toHaveClass('hover:border-[var(--tokens-error-light)]')
    await expect(card).toHaveClass(
      'dark:hover:border-[var(--tokens-chart-red-fill-middle)]'
    )
    await expect(card).not.toHaveClass('hover:bg-[var(--tokens-error-light)]')
  }
}

export const AsAnchor: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Renders as an anchor while preserving ActionCard structure and title slot behavior. Use for navigational card actions.'
      }
    }
  },
  render: () => (
    <div className="w-full max-w-[76rem]">
      <ActionCard component="a" href="https://example.com" title="Open details">
        Renders as an anchor element while preserving ActionCard structure and
        visuals.
      </ActionCard>
    </div>
  )
}

export const DisabledButton: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Disabled button mode with visual affordances preserved. Built-in title/body content remain readable while interaction is blocked.'
      }
    }
  },
  args: {
    isDisabled: true,
    title: 'Disabled action',
    children:
      'Disabled cards keep visual affordances while preventing interaction.'
  },
  render: args => (
    <div className="w-full max-w-[76rem]">
      <ActionCard {...args} />
    </div>
  )
}

export const DisabledAnchor: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'When `component="a"` and `isDisabled` are both set, ActionCard renders as a non-interactive `span` with `role="link"` and `aria-disabled="true"`. This avoids invalid interactive-link behavior while preserving semantics.'
      }
    }
  },
  render: () => (
    <div className="w-full max-w-[76rem]">
      <ActionCard
        component="a"
        href="https://example.com"
        isDisabled
        title="Disabled anchor action"
      >
        Disabled anchor cards degrade to non-interactive spans so
        invalid/interactive link behavior is avoided.
      </ActionCard>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const card = canvas.getByTestId('action-card--container')

    expect(card.tagName).toBe('SPAN')
    expect(card).toHaveAttribute('role', 'link')
    expect(card).toHaveAttribute('aria-disabled', 'true')
    expect(card).toHaveAttribute('tabindex', '-1')
    expect(card).not.toHaveAttribute('href')
  }
}
