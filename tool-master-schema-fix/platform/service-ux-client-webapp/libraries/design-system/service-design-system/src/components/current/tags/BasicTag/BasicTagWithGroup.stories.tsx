import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, within } from 'storybook/test'
import { BasicTagGroup } from '@/service-design-system/index'
import {
  ALL_BASIC_TAG_SIZES,
  ALL_BASIC_TAG_VARIANTS,
  BASIC_TAG_DEFAULTS,
  BasicTag,
  type BasicTagProps,
  type BasicTagSize,
  type BasicTagVariant
} from './BasicTag'

/*
 * DRY Tag Stories Configuration
 *
 * This stories file automatically extracts all available variants and sizes from the BasicTag component
 * and dynamically generates comprehensive showcases. When new variants are added to BasicTag:
 *
 * 1. Add the new variant to the BASIC_TAG_VARIANTS object in BasicTag.tsx
 * 2. The stories will automatically include the new variant in all relevant showcases
 *
 * This approach ensures we don't need to manually add new stories for each variant,
 * making maintenance easier and reducing the chance of missing new variants in documentation.
 */

// Use the variants and sizes from the BasicTag component
const ALL_VARIANTS = ALL_BASIC_TAG_VARIANTS
const ALL_SIZES = ALL_BASIC_TAG_SIZES

type TagVariant = BasicTagVariant
type TagSize = BasicTagSize

// Helper function to create a category item with proper typing
function createCategoryItem(
  id: string,
  name: string,
  variant: TagVariant,
  options?: {
    size?: TagSize
    hasIcon?: boolean
    shape?: 'tag' | 'pill'
    isOutlined?: boolean
  }
): CategoryItem {
  return {
    id,
    name,
    variant,
    ...options
  }
}

// Generate sample data for all variants dynamically
const sampleAllVariants = ALL_VARIANTS.map(variant =>
  createCategoryItem(
    variant,
    `${variant.charAt(0).toUpperCase() + variant.slice(1)} Tag`,
    variant
  )
)

// Generate sample data for all sizes dynamically
const sampleAllSizes = ALL_SIZES.map(size =>
  createCategoryItem(
    size,
    `${size.charAt(0).toUpperCase() + size.slice(1)} Size`,
    'primary',
    { size }
  )
)

// Legacy sample data for size variants
const sampleSizeCategories = [
  createCategoryItem('micro', 'Micro Size', 'primary', { size: 'micro' }),
  createCategoryItem('tiny', 'Tiny Size', 'secondary', { size: 'tiny' }),
  createCategoryItem('small', 'Small Size', 'destructive', { size: 'small' })
]

// Helper functions to create single category items
const createSingleVariantCategory = (variant: TagVariant) =>
  createCategoryItem(
    variant,
    `${variant.charAt(0).toUpperCase() + variant.slice(1)} Tag`,
    variant
  )

const createSingleSizeCategory = (
  size: TagSize,
  variant: TagVariant = 'primary'
) =>
  createCategoryItem(
    size,
    `${size.charAt(0).toUpperCase() + size.slice(1)} Tag`,
    variant,
    { size }
  )

// Single category data for individual tag demonstrations
const removableCategory = createCategoryItem(
  'removable',
  'Removable Tag',
  'primary'
)
const disabledCategory = createCategoryItem(
  'disabled',
  'Disabled Tag',
  'primary'
)
const iconCategory = createCategoryItem('icon', 'Tag with Icon', 'primary', {
  hasIcon: true
})

interface CategoryItem {
  id: string
  name: string
  variant: TagVariant
  hasIcon?: boolean
  size?: TagSize
  shape?: 'tag' | 'pill'
  isOutlined?: boolean
}

export default {
  //title: 'Design System/Tags/BasicTagWithGroup',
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
    }
  }
} satisfies Meta<typeof BasicTagGroup>

type Story = StoryObj<typeof BasicTagGroup>

/**
 * Generic play function that tests the BasicTagGroup with BasicTag components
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

  // Check for tags
  const tags = withinTagGroup.getAllByRole('gridcell')
  expect(
    tags.length,
    `Should have ${args.items?.length || 0} tags visible`
  ).toBe(args.items?.length || 0)

  // Test tag removal if enabled
  if (args.allowsRemoving && args.label !== 'Disabled Removable Tag Example') {
    const removeButtons = withinTagGroup.getAllByRole('button', {
      name: /remove/i,
      hidden: true
    })

    if (removeButtons.length > 0) {
      await userEvent.click(removeButtons[0])
    }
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

export const ComprehensiveShowcase = {
  args: {
    label: 'Complete Tag Showcase',
    description:
      'All variants organized by size, shape, and outlined state - each section shows all color variants for that size in tag/pill, outlined/non-outlined, and removable permutations'
  },
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-sm font-medium mb-2">Complete Tag Showcase</h3>
        <p className="text-sm text-muted-foreground mb-4">
          All variants organized by size, shape, and outlined state - each
          section shows all color variants for that size in tag/pill,
          outlined/non-outlined, and removable permutations
        </p>
      </div>

      <div className="space-y-8">
        {ALL_SIZES.map(size => {
          // Create all variants for this specific size - TAG shape
          const tagVariantsForSize = ALL_VARIANTS.map(variant =>
            createCategoryItem(
              `${variant}-${size}-tag`,
              `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
              variant,
              { size, shape: 'tag' }
            )
          )

          // Create all variants for this specific size - PILL shape
          const pillVariantsForSize = ALL_VARIANTS.map(variant =>
            createCategoryItem(
              `${variant}-${size}-pill`,
              `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
              variant,
              { size, shape: 'pill' }
            )
          )

          // Create outlined variants for this specific size - TAG shape
          const outlinedTagVariantsForSize = ALL_VARIANTS.map(variant =>
            createCategoryItem(
              `${variant}-${size}-tag-outlined`,
              `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
              variant,
              { size, shape: 'tag', isOutlined: true }
            )
          )

          // Create outlined variants for this specific size - PILL shape
          const outlinedPillVariantsForSize = ALL_VARIANTS.map(variant =>
            createCategoryItem(
              `${variant}-${size}-pill-outlined`,
              `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
              variant,
              { size, shape: 'pill', isOutlined: true }
            )
          )

          // Create removable tag variants for this specific size
          const removableTagVariantsForSize = ALL_VARIANTS.map(variant =>
            createCategoryItem(
              `${variant}-${size}-tag-removable`,
              `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
              variant,
              { size, shape: 'tag' }
            )
          )

          // Create removable pill variants for this specific size
          const removablePillVariantsForSize = ALL_VARIANTS.map(variant =>
            createCategoryItem(
              `${variant}-${size}-pill-removable`,
              `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
              variant,
              { size, shape: 'pill' }
            )
          )

          // Create removable outlined tag variants for this specific size
          const removableOutlinedTagVariantsForSize = ALL_VARIANTS.map(
            variant =>
              createCategoryItem(
                `${variant}-${size}-tag-removable-outlined`,
                `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
                variant,
                { size, shape: 'tag', isOutlined: true }
              )
          )

          // Create removable outlined pill variants for this specific size
          const removableOutlinedPillVariantsForSize = ALL_VARIANTS.map(
            variant =>
              createCategoryItem(
                `${variant}-${size}-pill-removable-outlined`,
                `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
                variant,
                { size, shape: 'pill', isOutlined: true }
              )
          )

          return (
            <div key={size} className="flex flex-col gap-4">
              <hr />
              <h4 className="text-sm font-bold text-foreground">
                {size.charAt(0).toUpperCase() + size.slice(1)} Size ({size})
              </h4>

              {/* Tag shape variants */}
              <BasicTagGroup
                label={`${size.charAt(0).toUpperCase() + size.slice(1)} size - Tag shape`}
                items={tagVariantsForSize}
              >
                {(item: CategoryItem) => (
                  <BasicTag
                    variant={item.variant}
                    size={item.size}
                    shape={item.shape}
                    isOutlined={item.isOutlined}
                  >
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>

              {/* Pill shape variants */}
              <BasicTagGroup
                label={`${size.charAt(0).toUpperCase() + size.slice(1)} size - Pill shape`}
                items={pillVariantsForSize}
              >
                {(item: CategoryItem) => (
                  <BasicTag
                    variant={item.variant}
                    size={item.size}
                    shape={item.shape}
                    isOutlined={item.isOutlined}
                  >
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>

              {/* Outlined tag shape variants */}
              <BasicTagGroup
                label={`${size.charAt(0).toUpperCase() + size.slice(1)} size - Tag shape (Outlined)`}
                items={outlinedTagVariantsForSize}
              >
                {(item: CategoryItem) => (
                  <BasicTag
                    variant={item.variant}
                    size={item.size}
                    shape={item.shape}
                    isOutlined={item.isOutlined}
                  >
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>

              {/* Outlined pill shape variants */}
              <BasicTagGroup
                label={`${size.charAt(0).toUpperCase() + size.slice(1)} size - Pill shape (Outlined)`}
                items={outlinedPillVariantsForSize}
              >
                {(item: CategoryItem) => (
                  <BasicTag
                    variant={item.variant}
                    size={item.size}
                    shape={item.shape}
                    isOutlined={item.isOutlined}
                  >
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>

              {/* Removable tag shape variants */}
              <BasicTagGroup
                label={`${size.charAt(0).toUpperCase() + size.slice(1)} size - Tag shape (Removable)`}
                description="Tag shape with remove functionality"
                allowsRemoving={true}
                onRemove={() => console.log('Tag removed')}
                items={removableTagVariantsForSize}
              >
                {(item: CategoryItem) => (
                  <BasicTag
                    variant={item.variant}
                    size={item.size}
                    shape={item.shape}
                    isOutlined={item.isOutlined}
                  >
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>

              {/* Removable pill shape variants */}
              <BasicTagGroup
                label={`${size.charAt(0).toUpperCase() + size.slice(1)} size - Pill shape (Removable)`}
                description="Pill shape with remove functionality"
                allowsRemoving={true}
                onRemove={() => console.log('Pill removed')}
                items={removablePillVariantsForSize}
              >
                {(item: CategoryItem) => (
                  <BasicTag
                    variant={item.variant}
                    size={item.size}
                    shape={item.shape}
                    isOutlined={item.isOutlined}
                  >
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>

              {/* Removable outlined tag shape variants */}
              <BasicTagGroup
                label={`${size.charAt(0).toUpperCase() + size.slice(1)} size - Tag shape (Removable Outlined)`}
                description="Tag shape with remove functionality and outlined styling"
                allowsRemoving={true}
                onRemove={() => console.log('Outlined tag removed')}
                items={removableOutlinedTagVariantsForSize}
              >
                {(item: CategoryItem) => (
                  <BasicTag
                    variant={item.variant}
                    size={item.size}
                    shape={item.shape}
                    isOutlined={item.isOutlined}
                  >
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>

              {/* Removable outlined pill shape variants */}
              <BasicTagGroup
                label={`${size.charAt(0).toUpperCase() + size.slice(1)} size - Pill shape (Removable Outlined)`}
                description="Pill shape with remove functionality and outlined styling"
                allowsRemoving={true}
                onRemove={() => console.log('Outlined pill removed')}
                items={removableOutlinedPillVariantsForSize}
              >
                {(item: CategoryItem) => (
                  <BasicTag
                    variant={item.variant}
                    size={item.size}
                    shape={item.shape}
                    isOutlined={item.isOutlined}
                  >
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>
            </div>
          )
        })}
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    // Check that all size sections are visible by their headers
    for (const size of ALL_SIZES) {
      const sizeHeader = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} Size (${size})`
      )
      await expect(sizeHeader).toBeInTheDocument()
    }

    // Check that we have the expected number of BasicTagGroups (eight for each size)
    const tagGroups = canvas.getAllByRole('grid')
    expect(tagGroups.length).toBeGreaterThanOrEqual(ALL_SIZES.length * 8)

    // Check that we have the expected total number of tags
    const allTags = canvas.getAllByRole('gridcell')
    const expectedTagCount = ALL_VARIANTS.length * ALL_SIZES.length * 8
    expect(allTags.length).toBe(expectedTagCount)

    // Verify each size section has all outlined and non-outlined permutations
    for (const size of ALL_SIZES) {
      const tagSection = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} size - Tag shape`
      )
      await expect(tagSection).toBeInTheDocument()

      const pillSection = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} size - Pill shape`
      )
      await expect(pillSection).toBeInTheDocument()

      const removableTagSection = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} size - Tag shape (Removable)`
      )
      await expect(removableTagSection).toBeInTheDocument()

      const removablePillSection = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} size - Pill shape (Removable)`
      )
      await expect(removablePillSection).toBeInTheDocument()

      const outlinedTagSection = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} size - Tag shape (Outlined)`
      )
      await expect(outlinedTagSection).toBeInTheDocument()

      const outlinedPillSection = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} size - Pill shape (Outlined)`
      )
      await expect(outlinedPillSection).toBeInTheDocument()

      const removableOutlinedTagSection = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} size - Tag shape (Removable Outlined)`
      )
      await expect(removableOutlinedTagSection).toBeInTheDocument()

      const removableOutlinedPillSection = canvas.getByText(
        `${size.charAt(0).toUpperCase() + size.slice(1)} size - Pill shape (Removable Outlined)`
      )
      await expect(removableOutlinedPillSection).toBeInTheDocument()
    }

    // Test removing functionality on removable tags
    const removeButtons = canvas.getAllByRole('button', { name: /remove/i })
    expect(removeButtons.length).toBeGreaterThan(0)

    // Test clicking one remove button
    if (removeButtons.length > 0) {
      await userEvent.click(removeButtons[0])
    }
  }
} as Story

export const ShapeComparison = {
  args: {
    label: 'Shape Comparison - Tag vs Pill',
    description:
      'Direct comparison between tag and pill shapes for all variants and sizes'
  },
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-sm font-medium mb-2">
          Shape Comparison - Tag vs Pill
        </h3>
        <p className="text-sm text-muted-foreground mb-4">
          Direct comparison between tag and pill shapes for all variants and
          sizes
        </p>
      </div>

      <div className="space-y-6">
        {/* Show all variants in both shapes */}
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-foreground">
            All Variants Comparison
          </h4>

          <BasicTagGroup
            label="Tag Shape - All Variants"
            items={ALL_VARIANTS.map(variant =>
              createCategoryItem(
                `${variant}-tag-compare`,
                `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
                variant,
                { shape: 'tag' }
              )
            )}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant} shape={item.shape}>
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>

          <BasicTagGroup
            label="Pill Shape - All Variants"
            items={ALL_VARIANTS.map(variant =>
              createCategoryItem(
                `${variant}-pill-compare`,
                `${variant.charAt(0).toUpperCase() + variant.slice(1)}`,
                variant,
                { shape: 'pill' }
              )
            )}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant} shape={item.shape}>
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>

        {/* Show all sizes in both shapes */}
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-foreground">
            All Sizes Comparison
          </h4>

          <BasicTagGroup
            label="Tag Shape - All Sizes"
            items={ALL_SIZES.map(size =>
              createCategoryItem(
                `${size}-tag-size-compare`,
                `${size.charAt(0).toUpperCase() + size.slice(1)}`,
                'primary',
                { size, shape: 'tag' }
              )
            )}
          >
            {(item: CategoryItem) => (
              <BasicTag
                variant={item.variant}
                size={item.size}
                shape={item.shape}
              >
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>

          <BasicTagGroup
            label="Pill Shape - All Sizes"
            items={ALL_SIZES.map(size =>
              createCategoryItem(
                `${size}-pill-size-compare`,
                `${size.charAt(0).toUpperCase() + size.slice(1)}`,
                'primary',
                { size, shape: 'pill' }
              )
            )}
          >
            {(item: CategoryItem) => (
              <BasicTag
                variant={item.variant}
                size={item.size}
                shape={item.shape}
              >
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>

        {/* Side by side comparison */}
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-foreground">
            Side-by-Side Comparison
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h5 className="text-sm font-medium mb-2">Tag Shape Examples</h5>
              <BasicTagGroup
                items={[
                  createCategoryItem('primary-tag-side', 'Primary', 'primary', {
                    shape: 'tag'
                  }),
                  createCategoryItem(
                    'secondary-tag-side',
                    'Secondary',
                    'secondary',
                    { shape: 'tag' }
                  ),
                  createCategoryItem('green-tag-side', 'Green', 'green', {
                    shape: 'tag'
                  })
                ]}
              >
                {(item: CategoryItem) => (
                  <BasicTag variant={item.variant} shape={item.shape}>
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>
            </div>
            <div>
              <h5 className="text-sm font-medium mb-2">Pill Shape Examples</h5>
              <BasicTagGroup
                items={[
                  createCategoryItem(
                    'primary-pill-side',
                    'Primary',
                    'primary',
                    { shape: 'pill' }
                  ),
                  createCategoryItem(
                    'secondary-pill-side',
                    'Secondary',
                    'secondary',
                    { shape: 'pill' }
                  ),
                  createCategoryItem('green-pill-side', 'Green', 'green', {
                    shape: 'pill'
                  })
                ]}
              >
                {(item: CategoryItem) => (
                  <BasicTag variant={item.variant} shape={item.shape}>
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>
            </div>
          </div>
        </div>
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    // Check that shape comparison sections are visible
    await expect(
      canvas.getByText('All Variants Comparison')
    ).toBeInTheDocument()
    await expect(canvas.getByText('All Sizes Comparison')).toBeInTheDocument()
    await expect(
      canvas.getByText('Side-by-Side Comparison')
    ).toBeInTheDocument()

    // Check that both tag and pill shape groups are present
    await expect(
      canvas.getByText('Tag Shape - All Variants')
    ).toBeInTheDocument()
    await expect(
      canvas.getByText('Pill Shape - All Variants')
    ).toBeInTheDocument()
    await expect(canvas.getByText('Tag Shape - All Sizes')).toBeInTheDocument()
    await expect(canvas.getByText('Pill Shape - All Sizes')).toBeInTheDocument()

    // Verify we have tags in the side-by-side comparison
    await expect(canvas.getByText('Tag Shape Examples')).toBeInTheDocument()
    await expect(canvas.getByText('Pill Shape Examples')).toBeInTheDocument()
  }
} as Story

export const AllVariantsRemovable = {
  args: {
    label: 'All Variants - Removable',
    description: 'All tag variants with remove functionality',
    allowsRemoving: true,
    onRemove: () => console.log('Tag removed'),
    items: sampleAllVariants,
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant}>{item.name}</BasicTag>
    )
  },
  render: renderBasicTagGroup,
  play
} as Story

// Stories migrated from BasicTag.stories.tsx
// Each individual tag variant is now shown in a single-item group

// Generate individual variant stories dynamically
const createSingleVariantStory = (
  variant: TagVariant,
  shape: 'tag' | 'pill' = 'tag'
): Story => ({
  args: {
    label: `${variant.charAt(0).toUpperCase() + variant.slice(1)} ${shape.charAt(0).toUpperCase() + shape.slice(1)} Example`,
    items: [createSingleVariantCategory(variant)],
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant} shape={shape}>
        {item.name}
      </BasicTag>
    )
  } as any, // Cast to any to work around the generic typing constraints
  render: renderBasicTagGroup,
  play
})

export const SinglePrimaryTag = createSingleVariantStory('primary')
export const SingleSecondaryTag = createSingleVariantStory('secondary')
export const SingleDestructiveTag = createSingleVariantStory('destructive')
export const SingleMutedTag = createSingleVariantStory('muted')
export const SingleLightTag = createSingleVariantStory('light')
export const SingleGreenTag = createSingleVariantStory('green')
export const SingleRedTag = createSingleVariantStory('red')
export const SingleYellowTag = createSingleVariantStory('yellow')
export const SingleActiveTag = createSingleVariantStory('active')
export const SingleOutlineTag = createSingleVariantStory('outline')
export const SingleDisabledVariantTag = createSingleVariantStory('disabled')

// Pill versions of all single variant stories
export const SinglePrimaryPill = createSingleVariantStory('primary', 'pill')
export const SingleSecondaryPill = createSingleVariantStory('secondary', 'pill')
export const SingleDestructivePill = createSingleVariantStory(
  'destructive',
  'pill'
)
export const SingleMutedPill = createSingleVariantStory('muted', 'pill')
export const SingleLightPill = createSingleVariantStory('light', 'pill')
export const SingleGreenPill = createSingleVariantStory('green', 'pill')
export const SingleRedPill = createSingleVariantStory('red', 'pill')
export const SingleYellowPill = createSingleVariantStory('yellow', 'pill')
export const SingleActivePill = createSingleVariantStory('active', 'pill')
export const SingleOutlinePill = createSingleVariantStory('outline', 'pill')
export const SingleDisabledVariantPill = createSingleVariantStory(
  'disabled',
  'pill'
)

export const SingleRemovableTag = {
  args: {
    label: 'Removable Tag Example',
    allowsRemoving: true,
    onRemove: () => console.log('Tag removed'),
    items: [removableCategory],
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant}>{item.name}</BasicTag>
    )
  },
  render: renderBasicTagGroup,
  play
} as Story

export const SingleRemovablePill = {
  args: {
    label: 'Removable Pill Example',
    allowsRemoving: true,
    onRemove: () => console.log('Pill removed'),
    items: [removableCategory],
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant} shape="pill">
        {item.name}
      </BasicTag>
    )
  },
  render: renderBasicTagGroup,
  play
} as Story

export const SingleDisabledTag = {
  args: {
    label: 'Disabled Tag Example',
    items: [disabledCategory],
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant} isDisabled>
        {item.name}
      </BasicTag>
    )
  },
  render: renderBasicTagGroup,
  play
} as Story

export const RemovableDisabledTag = {
  args: {
    label: 'Disabled Removable Tag Example',
    allowsRemoving: true,
    onRemove: () => console.log('Tag removed'),
    items: [disabledCategory],
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant} isDisabled>
        {item.name}
      </BasicTag>
    )
  },
  render: renderBasicTagGroup,
  play
} as Story

export const TagWithIcon = {
  args: {
    label: 'Tag with Icon Example',
    items: [iconCategory],
    children: (item: CategoryItem) => (
      <BasicTag
        variant={item.variant}
        leading={
          item.hasIcon ? (
            <span className="size-3 rounded-full bg-primary-foreground" />
          ) : undefined
        }
      >
        {item.name}
      </BasicTag>
    )
  },
  render: renderBasicTagGroup,
  play
} as Story

export const AllSizesShowcase = {
  args: {
    label: 'All Available Tag Sizes',
    description:
      'Each size shown separately in both tag and pill shapes to preserve natural heights'
  },
  render: () => (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-sm font-medium mb-2">All Available Tag Sizes</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Each size shown separately in both tag and pill shapes to preserve
          natural heights
        </p>
      </div>

      <div className="space-y-6">
        {sampleAllSizes.map(item => (
          <div key={item.id} className="flex flex-col gap-3">
            <span className="text-sm font-semibold text-foreground">
              {item.name} ({item.size})
            </span>

            <div className="space-y-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  Tag shape:
                </span>
                <BasicTagGroup items={[{ ...item, shape: 'tag' }]}>
                  {(singleItem: CategoryItem) => (
                    <BasicTag
                      variant={singleItem.variant}
                      size={singleItem.size}
                      shape="tag"
                    >
                      {singleItem.name}
                    </BasicTag>
                  )}
                </BasicTagGroup>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  Pill shape:
                </span>
                <BasicTagGroup items={[{ ...item, shape: 'pill' }]}>
                  {(singleItem: CategoryItem) => (
                    <BasicTag
                      variant={singleItem.variant}
                      size={singleItem.size}
                      shape="pill"
                    >
                      {singleItem.name}
                    </BasicTag>
                  )}
                </BasicTagGroup>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    // Check that all size variants are visible
    for (const item of sampleAllSizes) {
      const sizeHeader = canvas.getByText(`${item.name} (${item.size})`)
      await expect(sizeHeader).toBeInTheDocument()
    }

    // Check that we have both tag and pill shapes for each size
    const tagShapeLabels = canvas.getAllByText('Tag shape:')
    const pillShapeLabels = canvas.getAllByText('Pill shape:')
    expect(tagShapeLabels.length).toBe(sampleAllSizes.length)
    expect(pillShapeLabels.length).toBe(sampleAllSizes.length)
  }
} as Story

// Generate individual size stories dynamically
const createSingleSizeStory = (
  size: TagSize,
  description?: string,
  shape: 'tag' | 'pill' = 'tag'
): Story => ({
  args: {
    label: `${size.charAt(0).toUpperCase() + size.slice(1)} Size ${shape.charAt(0).toUpperCase() + shape.slice(1)} Example`,
    description:
      description || `Demonstrating ${size} size variant in ${shape} shape`,
    items: [createSingleSizeCategory(size)],
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant} size={item.size} shape={shape}>
        {item.name}
      </BasicTag>
    )
  } as any,
  render: renderBasicTagGroup,
  play
})

export const SingleMicroTag = createSingleSizeStory(
  'micro',
  'Font size 0.75rem, normal line height, bold weight'
)
export const SingleTinyTag = createSingleSizeStory(
  'tiny',
  'Font size 1.125rem, 150% line height, bold weight'
)
export const SingleSmallTag = createSingleSizeStory(
  'small',
  'Font size 1.5rem, 130% line height, semibold weight'
)

// Pill versions of size stories
export const SingleMicroPill = createSingleSizeStory(
  'micro',
  'Font size 0.75rem, normal line height, bold weight in pill shape',
  'pill'
)
export const SingleTinyPill = createSingleSizeStory(
  'tiny',
  'Font size 1.125rem, 150% line height, bold weight in pill shape',
  'pill'
)
export const SingleSmallPill = createSingleSizeStory(
  'small',
  'Font size 1.5rem, 130% line height, semibold weight in pill shape',
  'pill'
)

export const RemovableSizeVariants = {
  args: {
    label: 'Removable Tags with Size Variants',
    description: 'Each size shown separately with remove functionality'
  },
  render: () => (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-sm font-medium mb-2">
          Removable Tags with Size Variants
        </h3>
        <p className="text-sm text-muted-foreground mb-4">
          Each size shown separately with remove functionality
        </p>
      </div>

      <div className="space-y-4">
        {sampleSizeCategories.map(item => (
          <div key={item.id} className="flex flex-col gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              {item.name} ({item.size})
            </span>
            <BasicTagGroup
              allowsRemoving={true}
              onRemove={() => console.log('Tag removed')}
              items={[item]}
            >
              {(singleItem: CategoryItem) => (
                <BasicTag variant={singleItem.variant} size={singleItem.size}>
                  {singleItem.name}
                </BasicTag>
              )}
            </BasicTagGroup>
          </div>
        ))}
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    // Check that all size variants are visible and removable
    for (const item of sampleSizeCategories) {
      const tagElement = canvas.getByText(item.name)
      await expect(tagElement).toBeInTheDocument()
    }

    // Test removing one tag
    const removeButtons = canvas.getAllByRole('button', { name: /remove/i })
    if (removeButtons.length > 0) {
      await userEvent.click(removeButtons[0])
    }
  }
} as Story

export const AllSizesRemovable = {
  args: {
    label: 'All Sizes - Removable',
    description: 'Each size shown separately with remove functionality'
  },
  render: () => (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-sm font-medium mb-2">All Sizes - Removable</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Each size shown separately with remove functionality
        </p>
      </div>

      <div className="space-y-4">
        {sampleAllSizes.map(item => (
          <div key={item.id} className="flex flex-col gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              {item.name} ({item.size})
            </span>
            <BasicTagGroup
              allowsRemoving={true}
              onRemove={() => console.log('Tag removed')}
              items={[item]}
            >
              {(singleItem: CategoryItem) => (
                <BasicTag variant={singleItem.variant} size={singleItem.size}>
                  {singleItem.name}
                </BasicTag>
              )}
            </BasicTagGroup>
          </div>
        ))}
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    // Check that all size variants are visible and removable
    for (const item of sampleAllSizes) {
      const tagElement = canvas.getByText(item.name)
      await expect(tagElement).toBeInTheDocument()
    }

    // Test removing one tag
    const removeButtons = canvas.getAllByRole('button', { name: /remove/i })
    if (removeButtons.length > 0) {
      await userEvent.click(removeButtons[0])
    }
  }
} as Story

// Disabled state stories - demonstrating BasicTagGroup isDisabled behavior
export const DisabledGroupWithNormalTags = {
  args: {
    label: 'Disabled Group with Normal Tags',
    description:
      'BasicTagGroup with isDisabled=true, containing normal BasicTag components',
    isDisabled: true,
    items: sampleAllVariants.slice(0, 5), // Show first 5 variants
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant}>{item.name}</BasicTag>
    )
  },
  render: renderBasicTagGroup
} as Story

export const DisabledGroupWithRemovableTags = {
  args: {
    label: 'Disabled Group with Removable Tags',
    description:
      'BasicTagGroup with isDisabled=true and allowsRemoving=true - remove buttons should be disabled',
    isDisabled: true,
    allowsRemoving: true,
    onRemove: () => console.log('This should not fire when disabled'),
    items: sampleAllVariants.slice(0, 5),
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant}>{item.name}</BasicTag>
    )
  },
  render: renderBasicTagGroup
} as Story

export const DisabledGroupWithDisabledTags = {
  args: {
    label: 'Disabled Group with Disabled Tags',
    description:
      'BasicTagGroup with isDisabled=true containing BasicTag components that also have isDisabled=true',
    isDisabled: true,
    items: sampleAllVariants.slice(0, 5),
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant} isDisabled>
        {item.name}
      </BasicTag>
    )
  },
  render: renderBasicTagGroup
} as Story

export const NormalGroupWithDisabledTags = {
  args: {
    label: 'Normal Group with Disabled Tags',
    description:
      'BasicTagGroup with isDisabled=false containing BasicTag components with isDisabled=true',
    isDisabled: false,
    items: sampleAllVariants.slice(0, 5),
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant} isDisabled>
        {item.name}
      </BasicTag>
    )
  },
  render: renderBasicTagGroup
} as Story

export const NormalGroupWithDisabledRemovableTags = {
  args: {
    label: 'Normal Group with Disabled Removable Tags',
    description:
      'BasicTagGroup with allowsRemoving=true containing disabled BasicTag components - individual tags disabled but remove should work',
    isDisabled: false,
    allowsRemoving: true,
    onRemove: () => console.log('Tag removed despite tag being disabled'),
    items: sampleAllVariants.slice(0, 5),
    children: (item: CategoryItem) => (
      <BasicTag variant={item.variant} isDisabled>
        {item.name}
      </BasicTag>
    )
  },
  render: renderBasicTagGroup
} as Story

export const DisabledVsEnabledComparison = {
  args: {
    label: 'Disabled vs Enabled Comparison',
    description: 'Side-by-side comparison of disabled and enabled tag groups'
  },
  render: () => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-sm font-medium mb-2">
          Disabled vs Enabled Tag Groups Comparison
        </h3>
        <p className="text-sm text-muted-foreground mb-4">
          Compare behavior between disabled and enabled tag groups with various
          configurations
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Enabled Group */}
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-foreground">
            Enabled Groups
          </h4>

          <BasicTagGroup
            label="Normal Tags (Enabled Group)"
            description="Group enabled, tags normal"
            isDisabled={false}
            items={sampleAllVariants.slice(0, 3)}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant}>{item.name}</BasicTag>
            )}
          </BasicTagGroup>

          <BasicTagGroup
            label="Removable Tags (Enabled Group)"
            description="Group enabled, tags removable"
            isDisabled={false}
            allowsRemoving={true}
            onRemove={() => console.log('Tag removed from enabled group')}
            items={sampleAllVariants.slice(3, 6)}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant}>{item.name}</BasicTag>
            )}
          </BasicTagGroup>

          <BasicTagGroup
            label="Disabled Tags in Enabled Group"
            description="Group enabled, individual tags disabled"
            isDisabled={false}
            allowsRemoving={true}
            onRemove={() =>
              console.log('Disabled tag removed from enabled group')
            }
            items={sampleAllVariants.slice(6, 9)}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant} isDisabled>
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>

        {/* Disabled Group */}
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-foreground">
            Disabled Groups
          </h4>

          <BasicTagGroup
            label="Normal Tags (Disabled Group)"
            description="Group disabled, tags normal"
            isDisabled={true}
            items={sampleAllVariants.slice(0, 3)}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant}>{item.name}</BasicTag>
            )}
          </BasicTagGroup>

          <BasicTagGroup
            label="Removable Tags (Disabled Group)"
            description="Group disabled, tags removable (but won't work)"
            isDisabled={true}
            allowsRemoving={true}
            onRemove={() => console.log('This should not fire')}
            items={sampleAllVariants.slice(3, 6)}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant}>{item.name}</BasicTag>
            )}
          </BasicTagGroup>

          <BasicTagGroup
            label="Disabled Tags in Disabled Group"
            description="Group disabled, individual tags also disabled"
            isDisabled={true}
            allowsRemoving={true}
            onRemove={() => console.log('Double disabled - should not fire')}
            items={sampleAllVariants.slice(6, 9)}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant} isDisabled>
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>
      </div>
    </div>
  )
} as Story

// Max Width Stories
export const MaxWidthDemo: Story = {
  render: () => (
    <div className="flex flex-col gap-6 items-start max-w-4xl">
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Max Width Functionality</h2>
        <p className="text-sm text-muted-foreground">
          BasicTag now supports a maxWidth prop that truncates text with
          ellipsis when the content exceeds the specified width. It has a
          default of <strong>{BASIC_TAG_DEFAULTS.maxWidth}</strong> - the unit
          is <em>em</em> so that it scales with font size, but can also be set
          with px, %, rem, etc.
        </p>
      </div>

      <div className="flex flex-col gap-4 w-full">
        <h3 className="text-md font-medium">
          Comparison: Without vs With Max Width
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-medium">
              Default max width constraint:
            </h4>
            <BasicTagGroup
              label="No Max Width"
              description="Tags expand to fit their content"
              items={[
                {
                  id: '1',
                  name: 'Short tag',
                  variant: 'primary' as TagVariant
                },
                {
                  id: '2',
                  name: 'This is a medium length tag text',
                  variant: 'secondary' as TagVariant
                },
                {
                  id: '3',
                  name: 'This is a very long tag text that takes up significant horizontal space',
                  variant: 'muted' as TagVariant
                }
              ]}
            >
              {(item: CategoryItem) => (
                <BasicTag variant={item.variant}>{item.name}</BasicTag>
              )}
            </BasicTagGroup>
          </div>

          <div className="flex flex-col gap-2">
            <BasicTagGroup
              label="maxWidth = 150px"
              description="Tags are constrained and show ellipsis"
              items={[
                {
                  id: '1',
                  name: 'Short tag',
                  variant: 'primary' as TagVariant
                },
                {
                  id: '2',
                  name: 'This is a medium length tag text',
                  variant: 'secondary' as TagVariant
                },
                {
                  id: '3',
                  name: 'This is a very long tag text that takes up significant horizontal space',
                  variant: 'muted' as TagVariant
                }
              ]}
            >
              {(item: CategoryItem) => (
                <BasicTag variant={item.variant} maxWidth="150px">
                  {item.name}
                </BasicTag>
              )}
            </BasicTagGroup>
            <BasicTagGroup
              label="maxWidth = 50 (a number rather than a string, will be treated as px)"
              description="Tags are constrained and show ellipsis"
              items={[
                {
                  id: '1',
                  name: 'Short tag',
                  variant: 'primary' as TagVariant
                },
                {
                  id: '2',
                  name: 'This is a medium length tag text',
                  variant: 'secondary' as TagVariant
                },
                {
                  id: '3',
                  name: 'This is a very long tag text that takes up significant horizontal space',
                  variant: 'muted' as TagVariant
                }
              ]}
            >
              {(item: CategoryItem) => (
                <BasicTag variant={item.variant} maxWidth={50}>
                  {item.name}
                </BasicTag>
              )}
            </BasicTagGroup>
            <BasicTagGroup
              label="maxWidth = 33%"
              description="Tags are constrained and show ellipsis"
              items={[
                {
                  id: '1',
                  name: 'Short tag',
                  variant: 'primary' as TagVariant
                },
                {
                  id: '2',
                  name: 'This is a medium length tag text',
                  variant: 'secondary' as TagVariant
                },
                {
                  id: '3',
                  name: 'This is a very long tag text that takes up significant horizontal space',
                  variant: 'muted' as TagVariant
                }
              ]}
            >
              {(item: CategoryItem) => (
                <BasicTag variant={item.variant} maxWidth="33%">
                  {item.name}
                </BasicTag>
              )}
            </BasicTagGroup>
          </div>
          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-medium">
              Force no max width by setting it to <em>null</em> or{' '}
              <em>'none'</em>:
            </h4>
            <BasicTagGroup
              label="maxWidth = null"
              items={[
                {
                  id: '1',
                  name: 'Short tag',
                  variant: 'primary' as TagVariant
                },
                {
                  id: '2',
                  name: 'This is a medium length tag text',
                  variant: 'secondary' as TagVariant
                },
                {
                  id: '3',
                  name: 'This is a very long tag text that takes up significant horizontal space',
                  variant: 'muted' as TagVariant
                }
              ]}
            >
              {(item: CategoryItem) => (
                <BasicTag variant={item.variant} maxWidth={null}>
                  {item.name}
                </BasicTag>
              )}
            </BasicTagGroup>
            <BasicTagGroup
              label="maxWidth = 'none'"
              items={[
                {
                  id: '1',
                  name: 'Short tag',
                  variant: 'primary' as TagVariant
                },
                {
                  id: '2',
                  name: 'This is a medium length tag text',
                  variant: 'secondary' as TagVariant
                },
                {
                  id: '3',
                  name: 'This is a very long tag text that takes up significant horizontal space',
                  variant: 'muted' as TagVariant
                }
              ]}
            >
              {(item: CategoryItem) => (
                <BasicTag variant={item.variant} maxWidth={'none'}>
                  {item.name}
                </BasicTag>
              )}
            </BasicTagGroup>
          </div>
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        story:
          'Demonstrates the maxWidth prop functionality with side-by-side comparison of constrained vs unconstrained tags.'
      }
    }
  }
}

export const MaxWidthVariants: Story = {
  render: () => (
    <div className="flex flex-col gap-6 items-start">
      <div className="flex flex-col gap-2">
        <h3 className="text-md font-medium">
          All Variants with Max Width (140px)
        </h3>
        <p className="text-sm text-muted-foreground">
          All tag variants with consistent max width showing truncation
          behavior.
        </p>
      </div>

      <BasicTagGroup
        label="All Variants with Max Width"
        description="Consistent truncation across all variants"
        items={ALL_VARIANTS.map((variant, index) => ({
          id: `variant-${index}`,
          name: `${variant.charAt(0).toUpperCase() + variant.slice(1)} tag with long text that will be truncated`,
          variant: variant as TagVariant
        }))}
      >
        {(item: CategoryItem) => (
          <BasicTag variant={item.variant} maxWidth="140px">
            {item.name}
          </BasicTag>
        )}
      </BasicTagGroup>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'All available tag variants with max width applied, showing consistent truncation behavior across different visual styles.'
      }
    }
  }
}

export const MaxWidthSizes: Story = {
  render: () => (
    <div className="flex flex-col gap-6 items-start">
      <div className="flex flex-col gap-2">
        <h3 className="text-md font-medium">
          All Sizes with Max Width (120px)
        </h3>
        <p className="text-sm text-muted-foreground">
          How max width truncation works across different tag sizes.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {ALL_SIZES.map(size => (
          <div key={size} className="flex flex-col gap-2">
            <h4 className="text-sm font-medium capitalize">{size} Size</h4>
            <BasicTagGroup
              label={`${size.charAt(0).toUpperCase() + size.slice(1)} Tags`}
              description={`${size} size tags with max width`}
              items={[
                {
                  id: `${size}-1`,
                  name: `${size} tag with truncated text content`,
                  variant: 'primary' as TagVariant,
                  size: size as TagSize
                }
              ]}
            >
              {(item: CategoryItem) => (
                <BasicTag
                  variant={item.variant}
                  size={item.size}
                  maxWidth="120px"
                >
                  {item.name}
                </BasicTag>
              )}
            </BasicTagGroup>
          </div>
        ))}
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'All available tag sizes with max width applied, demonstrating how truncation works across different size variants.'
      }
    }
  }
}

export const MaxWidthShapes: Story = {
  render: () => (
    <div className="flex flex-col gap-6 items-start">
      <div className="flex flex-col gap-2">
        <h3 className="text-md font-medium">Max Width with Different Shapes</h3>
        <p className="text-sm text-muted-foreground">
          Comparing truncation behavior between tag and pill shapes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium">Tag Shape (max-width: 160px)</h4>
          <BasicTagGroup
            label="Tag Shape"
            description="Regular tag shape with max width"
            items={[
              {
                id: '1',
                name: 'This is a long tag text that will be truncated with ellipsis',
                variant: 'primary' as TagVariant,
                shape: 'tag' as const
              }
            ]}
          >
            {(item: CategoryItem) => (
              <BasicTag
                variant={item.variant}
                shape={item.shape}
                maxWidth="160px"
              >
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>

        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium">Pill Shape (max-width: 160px)</h4>
          <BasicTagGroup
            label="Pill Shape"
            description="Pill shape with max width"
            items={[
              {
                id: '1',
                name: 'This is a long pill-shaped tag that will be truncated with ellipsis',
                variant: 'primary' as TagVariant,
                shape: 'pill' as const
              }
            ]}
          >
            {(item: CategoryItem) => (
              <BasicTag
                variant={item.variant}
                shape={item.shape}
                maxWidth="160px"
              >
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Comparison of max width truncation behavior between regular tag and pill shapes.'
      }
    }
  }
}

export const MaxWidthRemovable: Story = {
  render: () => (
    <div className="flex flex-col gap-6 items-start">
      <div className="flex flex-col gap-2">
        <h3 className="text-md font-medium">Max Width with Removable Tags</h3>
        <p className="text-sm text-muted-foreground">
          Removable tags with max width - the remove button remains accessible
          even when text is truncated.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium">
            Regular removable tags (max-width: 180px)
          </h4>
          <BasicTagGroup
            label="Removable Tags"
            description="Tags can be removed even when text is truncated"
            allowsRemoving={true}
            onRemove={key => console.log('Removed tag:', key)}
            items={[
              {
                id: 'removable-1',
                name: 'Short removable tag',
                variant: 'primary' as TagVariant
              },
              {
                id: 'removable-2',
                name: 'Medium length removable tag text',
                variant: 'secondary' as TagVariant
              },
              {
                id: 'removable-3',
                name: 'This is a very long removable tag text that will be truncated but still removable',
                variant: 'muted' as TagVariant
              }
            ]}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant} maxWidth="180px">
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>

        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-medium">
            Pill-shaped removable tags (max-width: 180px)
          </h4>
          <BasicTagGroup
            label="Removable Pill Tags"
            description="Pill-shaped tags with remove functionality"
            allowsRemoving={true}
            onRemove={key => console.log('Removed pill tag:', key)}
            items={[
              {
                id: 'pill-removable-1',
                name: 'Short pill tag',
                variant: 'green' as TagVariant,
                shape: 'pill' as const
              },
              {
                id: 'pill-removable-2',
                name: 'Medium length pill tag text',
                variant: 'yellow' as TagVariant,
                shape: 'pill' as const
              },
              {
                id: 'pill-removable-3',
                name: 'This is a very long pill-shaped removable tag text that will be truncated',
                variant: 'red' as TagVariant,
                shape: 'pill' as const
              }
            ]}
          >
            {(item: CategoryItem) => (
              <BasicTag
                variant={item.variant}
                shape={item.shape}
                maxWidth="180px"
              >
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Demonstrates how removable tags work with max width constraints. The remove button remains visible and functional even when text is truncated.'
      }
    }
  }
}

export const ResponsiveMaxWidth: Story = {
  render: () => (
    <div className="flex flex-col gap-6 items-start w-full">
      <div className="flex flex-col gap-2">
        <h3 className="text-md font-medium">Responsive Max Width</h3>
        <p className="text-sm text-muted-foreground">
          Using percentage values and CSS units for responsive tag widths.
        </p>
      </div>

      <div className="flex flex-col gap-6 w-full max-w-2xl">
        <div className="flex flex-col gap-2 w-full">
          <h4 className="text-sm font-medium">
            Percentage-based max width (30% of container)
          </h4>
          <BasicTagGroup
            label="Percentage Width"
            description="Tags constrained to 30% of container width"
            items={[
              {
                id: 'pct-1',
                name: 'This tag will be 30% of container width',
                variant: 'primary' as TagVariant
              },
              {
                id: 'pct-2',
                name: 'Another tag with percentage-based width constraint',
                variant: 'secondary' as TagVariant
              }
            ]}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant} maxWidth="30%">
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>

        <div className="flex flex-col gap-2 w-full">
          <h4 className="text-sm font-medium">
            Multiple tags with consistent max width (25% each)
          </h4>
          <BasicTagGroup
            label="Consistent Width Grid"
            description="Multiple tags with consistent maximum widths"
            items={[
              { id: 'grid-1', name: 'First', variant: 'primary' as TagVariant },
              {
                id: 'grid-2',
                name: 'Second tag',
                variant: 'secondary' as TagVariant
              },
              {
                id: 'grid-3',
                name: 'Third tag with longer text',
                variant: 'muted' as TagVariant
              },
              {
                id: 'grid-4',
                name: 'Fourth tag with very long text content',
                variant: 'destructive' as TagVariant
              },
              {
                id: 'grid-5',
                name: 'Fifth tag with extremely long text that would normally take up too much space',
                variant: 'outline' as TagVariant
              }
            ]}
          >
            {(item: CategoryItem) => (
              <BasicTag variant={item.variant} maxWidth="25%">
                {item.name}
              </BasicTag>
            )}
          </BasicTagGroup>
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        story:
          'Examples of responsive max width using percentage values for flexible layouts that adapt to container size.'
      }
    }
  }
}
