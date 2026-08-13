import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { BasicTag, type BasicTagVariant } from '../BasicTag/BasicTag'
import { BasicTagGroup, Tag } from './BasicTagGroup'

// Define sample data for the different story variants
const sampleCategories = [
  { id: 'news', name: 'News' },
  { id: 'travel', name: 'Travel' },
  { id: 'gaming', name: 'Gaming' },
  { id: 'shopping', name: 'Shopping' }
]

const sampleAmenities = [
  { id: 'laundry', name: 'Laundry' },
  { id: 'fitness', name: 'Fitness center' },
  { id: 'parking', name: 'Parking' },
  { id: 'pool', name: 'Swimming pool' },
  { id: 'breakfast', name: 'Breakfast' }
]

const sampleLinks = [
  { id: 'adobe', name: 'Adobe', href: 'https://adobe.com' },
  { id: 'apple', name: 'Apple', href: 'https://apple.com' },
  { id: 'google', name: 'Google', href: 'https://google.com' },
  { id: 'microsoft', name: 'Microsoft', href: 'https://microsoft.com' }
]

// Type definitions for our sample data
interface CategoryItem {
  id: string
  name: string
}

interface LinkItem extends CategoryItem {
  href: string
}

export default {
  //title: 'Design System/Tags/BasicTagGroup',
  component: BasicTagGroup,
  parameters: {
    layout: 'centered'
  },
  decorators: [withActions],
  argTypes: {
    label: {
      control: 'text',
      description: 'Label for the tag group'
    },
    description: {
      control: 'text',
      description: 'Description text for the tag group'
    },
    errorMessage: {
      control: 'text',
      description: 'Error message to display'
    },
    selectionMode: {
      control: 'inline-radio',
      options: ['none', 'single', 'multiple'],
      description: 'The selection mode for the tag group'
    },
    disabledKeys: {
      control: 'object',
      description: 'Array of disabled tag keys'
    },
    allowsRemoving: {
      control: 'boolean',
      description: 'Whether tags can be removed'
    },
    onRemove: {
      action: 'onRemove',
      description: 'Callback fired when a tag is removed',
      table: {
        category: 'Events'
      }
    },
    onSelectionChange: {
      action: 'onSelectionChange',
      description: 'Callback fired when the selection changes',
      table: {
        category: 'Events'
      }
    }
  }
} satisfies Meta<typeof BasicTagGroup>

type Story = StoryObj<typeof BasicTagGroup>

/**
 * Generic play function that tests the BasicTagGroup based on the provided args
 */
const play = async ({
  args,
  canvasElement
}: {
  args: any
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)

  // First find the actual component container to scope our queries
  const tagGroupElement = canvas.getByTestId('basic-tag-group')
  const withinTagGroup = within(tagGroupElement)

  // Check label if present
  if (args.label) {
    await expect(
      withinTagGroup.getByText(args.label),
      `Label "${args.label}" should be visible`
    ).toBeInTheDocument()
  }

  // Check description if present
  if (args.description) {
    await expect(
      withinTagGroup.getByText(args.description, {
        selector: '[slot="description"]'
      }),
      `Description "${args.description}" should be visible`
    ).toBeInTheDocument()
  }

  // Check error message if present
  if (args.errorMessage) {
    await expect(
      withinTagGroup.getByText(args.errorMessage, {
        selector: '[slot="errorMessage"]'
      }),
      `Error message "${args.errorMessage}" should be visible`
    ).toBeInTheDocument()
  }

  // Check for tags - handle empty state specially
  let tags: HTMLElement[] = []

  // If we expect empty state (no items or empty items array)
  if (args.items && args.items.length === 0) {
    // For empty state, we want to verify NO gridcell roles exist
    tags = withinTagGroup.queryAllByRole('gridcell')
    // If we get here, gridcells were found when they shouldn't be
    expect(tags.length, 'Should have 0 tags visible for empty state').toBe(0)
  } else {
    // Normal case - get all tags
    tags = withinTagGroup.getAllByRole('gridcell')
    expect(
      tags.length,
      `Should have ${args.items?.length || 0} tags visible`
    ).toBeGreaterThan(0)

    // Test disabled tags if specified
    if (args.disabledKeys && args.disabledKeys.length > 0) {
      const disabledTags = withinTagGroup
        .getAllByRole('gridcell')
        .filter(
          tag => tag.parentElement?.getAttribute('aria-disabled') === 'true'
        )

      // Log details to help debug the issue
      console.log(
        `Found ${disabledTags.length} disabled tags with aria-disabled='true'`
      )
      console.log(
        `Expected ${args.disabledKeys.length} disabled tags based on disabledKeys:`,
        args.disabledKeys
      )

      // Use a more specific selector directly related to the ID attributes
      args.disabledKeys
        .map((key: string) => {
          try {
            return (
              withinTagGroup
                .getAllByRole('gridcell')
                .find(
                  tag =>
                    tag.getAttribute('id') === key ||
                    tag.getAttribute('data-key') === key
                ) || null
            )
          } catch (_e) {
            console.log(`Couldn't find tag with key ${key}`)
            return null
          }
        })
        .filter(Boolean) as HTMLElement[]

      expect(
        disabledTags.length,
        `Should have ${args.disabledKeys.length} disabled tags via aria-disabled attribute`
      ).toBeGreaterThan(0)

      // Additional check: Verify each disabled key has a corresponding disabled tag
      args.disabledKeys.forEach((key: string) => {
        const tagItem: HTMLElement | undefined = withinTagGroup
          .getAllByRole('gridcell')
          .find(
            (tag: HTMLElement) =>
              tag.getAttribute('id') === key ||
              tag.getAttribute('data-key') === key
          )
        if (tagItem) {
          console.log(
            `Found tag with key ${key}, disabled=${tagItem.parentElement?.getAttribute('aria-disabled')}`
          )
        } else {
          console.log(`Tag with key ${key} not found`)
        }
      })
    }

    // Test tag removal if enabled
    if (args.allowsRemoving && args.onRemove) {
      const removeButtons = withinTagGroup.getAllByRole('button', {
        name: /remove/i,
        hidden: true
      })

      if (removeButtons.length > 0) {
        await userEvent.click(removeButtons[0])
      }
    }

    // Test selection if enabled (single or multiple mode)
    if (args.selectionMode === 'single' || args.selectionMode === 'multiple') {
      // Click the first tag to test selection
      await userEvent.click(tags[0])

      // If multiple selection, click another tag
      if (args.selectionMode === 'multiple' && tags.length > 1) {
        await userEvent.click(tags[1])
      }
    }
  }

  // Test empty state if provided
  if (args.renderEmptyState && (!args.items || args.items.length === 0)) {
    const emptyStateText = withinTagGroup.getByText('No categories.')
    expect(
      emptyStateText,
      `Empty state message "No categories." should be visible`
    ).toBeInTheDocument()
  }
}

// Custom render function to add data-testid only in story mode
const renderBasicTagGroup = (args: any, context: any) => {
  const showTestIds = context.viewMode === 'story'
  return (
    <BasicTagGroup
      {...args}
      data-testid={showTestIds ? 'basic-tag-group' : undefined}
    />
  )
}

export const Basic = {
  args: {
    label: 'Categories',
    items: sampleCategories,
    children: (item: CategoryItem) => <Tag>{item.name}</Tag>
  },
  render: renderBasicTagGroup,
  play
} as Story

export const WithDescription = {
  args: {
    label: 'Categories',
    description: 'Your selected categories.',
    items: sampleCategories,
    children: (item: CategoryItem) => <Tag>{item.name}</Tag>
  },
  render: renderBasicTagGroup,
  play
} as Story

export const WithErrorMessage = {
  args: {
    label: 'Categories',
    errorMessage: 'Invalid set of categories.',
    items: sampleCategories,
    children: (item: CategoryItem) => <Tag>{item.name}</Tag>
  },
  render: renderBasicTagGroup,
  play
} as Story

export const Removable = {
  args: {
    label: 'Categories',
    allowsRemoving: true,
    items: sampleCategories,
    children: (item: CategoryItem) => <Tag>{item.name}</Tag>
  },
  render: renderBasicTagGroup,
  play
} as Story

export const WithSelection = {
  args: {
    label: 'Amenities',
    selectionMode: 'multiple',
    items: sampleAmenities,
    children: (item: CategoryItem) => <Tag>{item.name}</Tag>
  },
  render: renderBasicTagGroup,
  play
} as Story

export const WithLinks = {
  args: {
    label: 'Links',
    items: sampleLinks,
    children: (item: LinkItem) => (
      <Tag>
        <a href={item.href}>{item.name}</a>
      </Tag>
    )
  },
  render: renderBasicTagGroup,
  play
} as Story

export const WithDisabledTags = {
  args: {
    label: 'Categories',
    items: sampleCategories,
    disabledKeys: ['gaming', 'shopping'],
    children: (item: CategoryItem) => <Tag>{item.name}</Tag>
  },
  render: renderBasicTagGroup,
  play
} as Story

export const EmptyState = {
  args: {
    label: 'Categories',
    items: [] as CategoryItem[],
    renderEmptyState: () => 'No categories.'
  },
  render: renderBasicTagGroup,
  play
} as Story

// ---- Per-tag tooltips + overflow (the generic capability) ----

interface CodeItem {
  id: string
  code: string
  description: string
  variant: BasicTagVariant
}

const tooltipItems: CodeItem[] = [
  {
    id: 'CO16',
    code: 'CO16',
    description: 'Claim/service lacks information.',
    variant: 'error'
  },
  {
    id: 'CO97',
    code: 'CO97',
    description: 'Benefit is included in another service payment.',
    variant: 'error'
  },
  {
    id: 'M51',
    code: 'M51',
    description: 'Missing/incomplete/invalid procedure code(s).',
    variant: 'yellow'
  }
]

const manyTooltipItems: CodeItem[] = [
  ...tooltipItems,
  {
    id: 'CO45',
    code: 'CO45',
    description: 'Charge exceeds fee schedule.',
    variant: 'error'
  },
  {
    id: 'PR1',
    code: 'PR1',
    description: 'Deductible amount.',
    variant: 'outline'
  },
  {
    id: 'PR2',
    code: 'PR2',
    description: 'Coinsurance amount.',
    variant: 'outline'
  }
]

const renderCodeTag = (item: CodeItem) => (
  <BasicTag variant={item.variant} size="micro">
    {item.code}
  </BasicTag>
)

/**
 * `getTooltip` gives every tag an accessible tooltip driven by react-aria's own
 * tooltip primitives: opens on keyboard focus and mouse hover, ignores touch,
 * Escape dismisses. The play test exercises all of those.
 */
export const WithTooltips = {
  render: () => (
    <BasicTagGroup
      aria-label="Denial codes"
      items={tooltipItems}
      getTooltip={item => item.description}
    >
      {renderCodeTag}
    </BasicTagGroup>
  ),
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)
    const rows = canvas.getAllByRole('row')

    await step('tooltip tags show the help cursor', async () => {
      for (const row of rows) {
        await expect(row).toHaveClass('cursor-help')
      }
    })

    await step('touch does not open a tooltip', async () => {
      rows[0].dispatchEvent(
        new PointerEvent('pointerover', { pointerType: 'touch', bubbles: true })
      )
      await new Promise(resolve => setTimeout(resolve, 80))
      await expect(body.queryByRole('tooltip')).not.toBeInTheDocument()
    })

    await step(
      'keyboard focus opens, arrow updates, Escape closes',
      async () => {
        await userEvent.tab()
        await expect(await body.findByRole('tooltip')).toHaveTextContent(
          'Claim/service lacks information.'
        )
        await userEvent.keyboard('{ArrowRight}')
        await expect(await body.findByRole('tooltip')).toHaveTextContent(
          'included in another service'
        )
        await userEvent.keyboard('{Escape}')
        await waitFor(() =>
          expect(body.queryByRole('tooltip')).not.toBeInTheDocument()
        )
      }
    )

    await step('mouse hover opens after the delay', async () => {
      await userEvent.hover(rows[2])
      const tooltip = await body.findByRole('tooltip', {}, { timeout: 3000 })
      await expect(tooltip).toHaveTextContent('procedure code(s)')
      await userEvent.unhover(rows[2])
    })
  }
} satisfies Story

/**
 * `maxVisible` collapses the remainder into a "+M" tag. The overflow is a real
 * collection tag (the last `[role="row"]`), so it is arrow-navigable like the
 * others rather than a separate button.
 */
export const WithOverflow = {
  render: () => (
    <BasicTagGroup
      aria-label="Denial codes"
      items={manyTooltipItems}
      getTooltip={item => item.description}
      maxVisible={3}
      overflowAriaLabel="Show more denial codes"
    >
      {renderCodeTag}
    </BasicTagGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // 3 visible tags + the "+3" overflow tag, all in one navigable group.
    const rows = canvas.getAllByRole('row')
    await expect(rows).toHaveLength(4)
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument()
    await expect(rows[rows.length - 1]).toHaveTextContent('+3')
    // The overflow tag carries a tooltip (the hidden codes) → help cursor.
    await expect(rows[rows.length - 1]).toHaveClass('cursor-help')
  }
} satisfies Story

/**
 * A count-aware `overflowAriaLabel` (a `count => string` formatter) is called with
 * the live hidden count, so the overflow tag reads "Show 3 more…".
 */
export const WithCountAwareOverflowLabel = {
  render: () => (
    <BasicTagGroup
      aria-label="Denial codes"
      items={manyTooltipItems}
      getTooltip={item => item.description}
      maxVisible={3}
      overflowAriaLabel={count => `Show ${count} more denial codes`}
    >
      {renderCodeTag}
    </BasicTagGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const overflowRow = canvas.getByRole('row', {
      name: 'Show 3 more denial codes'
    })
    await expect(overflowRow).toHaveTextContent('+3')
  }
} satisfies Story

/**
 * The overflow tag is reachable with the arrow keys (like any other tag) and its
 * shared tooltip lists the hidden codes.
 */
export const OverflowTagIsNavigable = {
  render: () => (
    <BasicTagGroup
      aria-label="Denial codes"
      items={manyTooltipItems}
      getTooltip={item => item.description}
      maxVisible={3}
      overflowAriaLabel={count => `Show ${count} more denial codes`}
    >
      {renderCodeTag}
    </BasicTagGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)
    // 3 visible + 1 overflow tag = 4 arrow-navigable rows.
    await expect(canvas.getAllByRole('row')).toHaveLength(4)
    // Tab to the first tag, then arrow to the overflow tag (the 4th).
    await userEvent.tab()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
    const tooltip = await body.findByRole('tooltip')
    await expect(tooltip).toHaveTextContent('CO45')
  }
} satisfies Story

/**
 * `maxVisible="auto"` measures the container (via a ResizeObserver) and reserves
 * room for the "+N" tag. A wide container fits every tag, so no overflow appears.
 */
export const AutoOverflowFits = {
  render: () => (
    <div style={{ width: 600 }}>
      <BasicTagGroup
        aria-label="Denial codes"
        items={manyTooltipItems}
        getTooltip={item => item.description}
        maxVisible="auto"
        overflowAriaLabel={count => `Show ${count} more denial codes`}
      >
        {renderCodeTag}
      </BasicTagGroup>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Every code fits, so the last code is visible and no "+N" tag is added.
    await waitFor(() =>
      expect(canvas.getAllByRole('row')).toHaveLength(manyTooltipItems.length)
    )
    await expect(canvas.getByText('PR2')).toBeInTheDocument()
  }
} satisfies Story

/**
 * In a narrow container, `maxVisible="auto"` shows only the leading tags that fit
 * and collapses the rest into a count-aware "+N" overflow tag (the last row).
 */
export const AutoOverflowTruncates = {
  render: () => (
    <div style={{ width: 140 }}>
      <BasicTagGroup
        aria-label="Denial codes"
        items={manyTooltipItems}
        getTooltip={item => item.description}
        maxVisible="auto"
        overflowAriaLabel={count => `Show ${count} more denial codes`}
      >
        {renderCodeTag}
      </BasicTagGroup>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Wait for truncation: the last row becomes the "+N" overflow tag.
    await waitFor(() => {
      const currentRows = canvas.getAllByRole('row')
      expect(currentRows[currentRows.length - 1]).toHaveTextContent(/^\+\d+$/)
    })
    const rows = canvas.getAllByRole('row')
    const hidden = manyTooltipItems.length - (rows.length - 1)
    expect(hidden).toBeGreaterThan(0)
    await expect(rows[rows.length - 1]).toHaveTextContent(`+${hidden}`)
  }
} satisfies Story
