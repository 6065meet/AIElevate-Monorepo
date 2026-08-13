import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, waitFor, within } from 'storybook/test'
import { Slider } from '@/service-design-system/index'
import {
  DefinitionItem,
  DescriptionList,
  type DescriptionListProps
} from './index'

const CLAIM_ITEMS = [
  { term: 'Claim ID', details: '123456789' },
  { term: 'Patient ID', details: '54321' },
  { term: 'Patient', details: 'Jane Doe' },
  {
    term: 'Provider',
    details: (
      <>
        <div>Dr. John Smith</div>
        <div>NPI: 987654321</div>
      </>
    )
  },
  { term: 'Date of Service', details: '4/10/2025' },
  { term: 'Procedure Code', details: 'H52.13' },
  { term: 'Billed Amount', details: '$150' },
  { term: 'Allowed Amount', details: '$150' },
  { term: 'Paid Amount', details: '$0' },
  { term: 'Denied Amount', details: '$150' }
]

const CLAIM_ITEMS_WIDE = [
  {
    term: 'Claim Identifier and Tracking Number',
    details: '123456789-2025-A-PRIMARY-REVIEW'
  },
  {
    term: 'Patient Identifier',
    details: '54321-OPHTHALMOLOGY-ENCOUNTER-EXT'
  },
  {
    term: 'Rendering Provider',
    details: (
      <>
        <div>Dr. John Smith, Ophthalmology Specialist</div>
        <div>NPI: 987654321 | Tax ID: 12-3456789</div>
      </>
    )
  },
  {
    term: 'Additional Notes',
    details:
      'Invalid ICD-10 code for date of service (Z00.00). Appealing denial due to missing ICD-10. The correct diagnosis code is H52.13.'
  }
]

const renderDescriptionList = (args: DescriptionListProps) => (
  <div className="max-w-5xl p-4">
    <DescriptionList {...args}>
      {CLAIM_ITEMS.map(item => (
        <DefinitionItem
          key={item.term}
          term={item.term}
          details={item.details}
        />
      ))}
    </DescriptionList>
  </div>
)

export default {
  component: DescriptionList,
  render: renderDescriptionList,
  args: {
    variant: 'default',
    columns: 2
  },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['default', 'vertical', 'horizontal']
    },
    columns: {
      control: 'inline-radio',
      options: [1, 2, 3, 4]
    },
    horizontalOverflowBehavior: {
      control: 'inline-radio',
      options: ['scroll', 'wrap', 'stack', 'vertical-then-stack']
    },
    verticalOverflowBehavior: {
      control: 'inline-radio',
      options: ['none', 'stack']
    },
    horizontalResponsiveMode: {
      control: 'inline-radio',
      options: ['viewport', 'on-overflow']
    },
    verticalResponsiveMode: {
      control: 'inline-radio',
      options: ['viewport', 'on-overflow']
    },
    showLabels: {
      control: 'boolean'
    },
    termLabel: {
      control: 'text'
    },
    detailsLabel: {
      control: 'text'
    },
    size: {
      control: 'inline-radio',
      options: ['xxs', 'xs', 'sm']
    },
    termSize: {
      control: 'inline-radio',
      options: [undefined, 'xxs', 'xs', 'sm']
    },
    detailsSize: {
      control: 'inline-radio',
      options: [undefined, 'xxs', 'xs', 'sm']
    }
  }
} satisfies Meta<typeof DescriptionList>

type Story = StoryObj<typeof DescriptionList>

export const DefaultLegacyColumns: Story = {
  args: {
    variant: 'default',
    columns: 2
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('description-list--container')).toBeVisible()
    expect(
      canvas.queryByTestId('description-list--labels-container')
    ).toBeNull()
    expect(
      canvas.getAllByTestId('definition-item--container').length
    ).toBeGreaterThan(1)
  }
}

export const VerticalLabelsOn: Story = {
  args: {
    variant: 'vertical',
    showLabels: true
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId('description-list--labels-term')
    ).toHaveTextContent('Term')
    expect(
      canvas.getByTestId('description-list--labels-details')
    ).toHaveTextContent('Details')
  }
}

export const VerticalLabelsOff: Story = {
  args: {
    variant: 'vertical',
    showLabels: false
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.queryByTestId('description-list--labels-term')).toBeNull()
    expect(canvas.queryByTestId('description-list--labels-details')).toBeNull()
    expect(canvas.getByText('Claim ID')).toBeVisible()
    expect(canvas.getByText('123456789')).toBeVisible()
  }
}

export const VerticalLabelOverrides: Story = {
  args: {
    variant: 'vertical',
    showLabels: true,
    termLabel: 'Field',
    detailsLabel: 'Value'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId('description-list--labels-term')
    ).toHaveTextContent('Field')
    expect(
      canvas.getByTestId('description-list--labels-details')
    ).toHaveTextContent('Value')
  }
}

export const VerticalTonedDetailsSurface: Story = {
  render: () => (
    <div className="max-w-3xl p-4">
      <DescriptionList variant="vertical" showLabels={false}>
        <DefinitionItem term="Category" details="Documentation" />
        <DefinitionItem term="This Claim" details="Progress note" />
        <DefinitionItem
          term="Recommendation"
          details={
            <div className="space-y-1">
              <div>Progress note</div>
              <div>Diagnosis clarification</div>
            </div>
          }
          detailsSurfaceTone="positive"
          detailsSurfaceToneIntensity="extra-light"
        />
      </DescriptionList>
    </div>
  )
}

export const VerticalTintedTermSurface: Story = {
  render: () => (
    <div className="max-w-3xl p-4">
      <DescriptionList
        variant="vertical"
        showLabels={false}
        termSizing="compact"
        isBordered
        isRounded
        borderTone="subtle"
      >
        <DefinitionItem
          term="Denial Type"
          details="Medical Necessity"
          termSurface="muted"
        />
        <DefinitionItem
          term="Action Path"
          details="Appeal"
          termSurface="muted"
        />
      </DescriptionList>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const term = canvas.getByText('Denial Type').closest('dt')
    expect(term).not.toBeNull()
    expect(term).toHaveClass('bg-muted/50')
    // isBordered draws the outer border on the <dl> itself (no wrapper div).
    expect(canvas.getByTestId('description-list--container')).toHaveClass(
      'border'
    )
  }
}

/**
 * Font-size is decoupled from the semantic variant: an `error`/`strong` value
 * keeps the same size as a `normal` one and only changes colour/weight. The list
 * `size` (here `xxs`) sets the default for every term and details value; per-item
 * `size`/`termSize`/`detailsSize` can still override it.
 */
export const SizeAcrossVariants: Story = {
  render: () => (
    <div className="max-w-3xl p-4">
      <DescriptionList variant="vertical" showLabels={false} size="xxs">
        <DefinitionItem term="Payer" details="AARP Mcr Adv UHC TX-32" />
        <DefinitionItem term="Date of Service" details="07/14/2025" />
        <DefinitionItem
          term="Appeal Deadline"
          details="6/15/2026"
          termVariant="error"
          detailsVariant="error"
        />
      </DescriptionList>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const errorTerm = canvas.getByText('Appeal Deadline').closest('dt')
    const normalTerm = canvas.getByText('Payer').closest('dt')
    // The error term carries the variant colour…
    expect(errorTerm).toHaveClass('text-[var(--tokens-error-text)]')
    // …but the same size class as its normal sibling.
    expect(errorTerm).toHaveClass('[font-size:var(--font-size-xxs)]')
    expect(normalTerm).toHaveClass('[font-size:var(--font-size-xxs)]')
  }
}

export const HorizontalLabelsOn: Story = {
  args: {
    variant: 'horizontal',
    showLabels: true,
    horizontalOverflowBehavior: 'scroll'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId('description-list--labels-container')
    ).toBeVisible()
    expect(
      canvas.getByTestId('description-list--labels-term')
    ).toHaveTextContent('Term')
    expect(
      canvas.getByTestId('description-list--labels-details')
    ).toHaveTextContent('Details')
    expect(canvas.getAllByTestId('definition-item--container').length).toBe(
      CLAIM_ITEMS.length
    )
  }
}

export const HorizontalLabelsOff: Story = {
  args: {
    variant: 'horizontal',
    showLabels: false,
    horizontalOverflowBehavior: 'scroll'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.queryByTestId('description-list--labels-container')
    ).toBeNull()
    expect(canvas.getByText('Claim ID')).toBeVisible()
    expect(canvas.getByText('123456789')).toBeVisible()
  }
}

export const HorizontalOverflowModes: Story = {
  render: () => (
    <div className="max-w-5xl space-y-6 p-4">
      <section>
        <h3 className="mb-2 text-sm font-medium">scroll</h3>
        <DescriptionList
          variant="horizontal"
          horizontalOverflowBehavior="scroll"
          showLabels
          data-testid="horizontal-scroll"
        >
          {CLAIM_ITEMS.map(item => (
            <DefinitionItem
              key={`scroll-${item.term}`}
              term={item.term}
              details={item.details}
            />
          ))}
        </DescriptionList>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-medium">wrap</h3>
        <DescriptionList
          variant="horizontal"
          horizontalOverflowBehavior="wrap"
          showLabels
          data-testid="horizontal-wrap"
        >
          {CLAIM_ITEMS.map(item => (
            <DefinitionItem
              key={`wrap-${item.term}`}
              term={item.term}
              details={item.details}
            />
          ))}
        </DescriptionList>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-medium">stack</h3>
        <DescriptionList
          variant="horizontal"
          horizontalOverflowBehavior="stack"
          showLabels
          data-testid="horizontal-stack"
        >
          {CLAIM_ITEMS.map(item => (
            <DefinitionItem
              key={`stack-${item.term}`}
              term={item.term}
              details={item.details}
            />
          ))}
        </DescriptionList>
      </section>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('horizontal-scroll')).toBeVisible()
    expect(canvas.getByTestId('horizontal-wrap')).toBeVisible()
    expect(canvas.getByTestId('horizontal-stack')).toBeVisible()
  }
}

export const HorizontalStackOnOverflow: Story = {
  render: () => (
    <div className="max-w-5xl space-y-6 p-4">
      <section>
        <h3 className="mb-2 text-sm font-medium">
          Fits available width (responsive fallback inactive)
        </h3>
        <p className="mb-2 text-xs text-[var(--tokens-nav-head)]">
          This case intentionally renders fewer items so the baseline horizontal
          row fits the parent container width.
        </p>
        <div className="w-[90rem] max-w-full">
          <DescriptionList
            variant="horizontal"
            horizontalOverflowBehavior="stack"
            horizontalResponsiveMode="on-overflow"
            showLabels
            data-testid="horizontal-stack-on-overflow-wide"
          >
            {CLAIM_ITEMS.slice(0, 3).map(item => (
              <DefinitionItem
                key={`stack-overflow-wide-${item.term}`}
                term={item.term}
                details={item.details}
              />
            ))}
          </DescriptionList>
        </div>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-medium">
          Exceeds available width (responsive fallback active)
        </h3>
        <p className="mb-2 text-xs text-[var(--tokens-nav-head)]">
          This case renders all items in a constrained parent width. The
          component detects that a baseline horizontal row would overflow and
          switches to stacked mode.
        </p>
        <div className="w-[22rem]">
          <DescriptionList
            variant="horizontal"
            horizontalOverflowBehavior="stack"
            horizontalResponsiveMode="on-overflow"
            showLabels
            data-testid="horizontal-stack-on-overflow-narrow"
          >
            {CLAIM_ITEMS.map(item => (
              <DefinitionItem
                key={`stack-overflow-narrow-${item.term}`}
                term={item.term}
                details={item.details}
              />
            ))}
          </DescriptionList>
        </div>
      </section>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const wideContainer = canvas.getByTestId(
      'horizontal-stack-on-overflow-wide'
    )
    const narrowContainer = canvas.getByTestId(
      'horizontal-stack-on-overflow-narrow'
    )

    const baselineRowWouldOverflow = (element: HTMLElement) => {
      const previousFlexDirection = element.style.flexDirection
      const previousFlexWrap = element.style.flexWrap
      const previousOverflowX = element.style.overflowX

      element.style.flexDirection = 'row'
      element.style.flexWrap = 'nowrap'
      element.style.overflowX = 'hidden'

      const availableWidth =
        element.parentElement?.clientWidth ?? element.clientWidth
      const hasOverflow = element.scrollWidth > availableWidth + 1

      element.style.flexDirection = previousFlexDirection
      element.style.flexWrap = previousFlexWrap
      element.style.overflowX = previousOverflowX

      return hasOverflow
    }

    // Fallback inactive means baseline row layout fits available parent width.
    await waitFor(() => {
      expect(baselineRowWouldOverflow(wideContainer)).toBe(false)
    })

    await waitFor(() => {
      expect(wideContainer).toHaveAttribute(
        'data-horizontal-responsive-fallback-active',
        'false'
      )
    })

    // Fallback active means a baseline row would exceed available parent width.
    await waitFor(() => {
      expect(baselineRowWouldOverflow(narrowContainer)).toBe(true)
    })

    await waitFor(() => {
      expect(narrowContainer).toHaveAttribute(
        'data-horizontal-responsive-fallback-active',
        'true'
      )
    })
  }
}

export const HorizontalVerticalThenStackOnOverflow: Story = {
  render: () => (
    <div className="max-w-5xl space-y-6 p-4">
      <section>
        <h3 className="mb-2 text-sm font-medium">
          Intermediate vertical fallback before stacked
        </h3>
        <p className="mb-2 text-xs text-[var(--tokens-nav-head)]">
          The list falls back from horizontal to vertical first, and only
          collapses to stacked when vertical can no longer fit.
        </p>
      </section>
      <section>
        <h4 className="mb-2 text-xs font-medium">Wide (horizontal)</h4>
        <div className="w-[90rem] max-w-full">
          <DescriptionList
            variant="horizontal"
            horizontalOverflowBehavior="vertical-then-stack"
            horizontalResponsiveMode="on-overflow"
            showLabels
            data-testid="horizontal-vertical-stack-wide"
          >
            {CLAIM_ITEMS.slice(0, 3).map(item => (
              <DefinitionItem
                key={`horizontal-vertical-stack-wide-${item.term}`}
                term={item.term}
                details={item.details}
              />
            ))}
          </DescriptionList>
        </div>
      </section>
      <section>
        <h4 className="mb-2 text-xs font-medium">Mid (vertical)</h4>
        <div className="w-[58rem] max-w-full">
          <DescriptionList
            variant="horizontal"
            horizontalOverflowBehavior="vertical-then-stack"
            horizontalResponsiveMode="on-overflow"
            showLabels
            data-testid="horizontal-vertical-stack-mid"
          >
            {CLAIM_ITEMS.map(item => (
              <DefinitionItem
                key={`horizontal-vertical-stack-mid-${item.term}`}
                term={item.term}
                details={item.details}
              />
            ))}
          </DescriptionList>
        </div>
      </section>
      <section>
        <h4 className="mb-2 text-xs font-medium">Narrow (stacked)</h4>
        <div className="w-[10rem]">
          <DescriptionList
            variant="horizontal"
            horizontalOverflowBehavior="vertical-then-stack"
            horizontalResponsiveMode="on-overflow"
            showLabels
            data-testid="horizontal-vertical-stack-narrow"
          >
            {CLAIM_ITEMS.map(item => (
              <DefinitionItem
                key={`horizontal-vertical-stack-narrow-${item.term}`}
                term={item.term}
                details={item.details}
              />
            ))}
          </DescriptionList>
        </div>
      </section>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const wide = canvas.getByTestId('horizontal-vertical-stack-wide')
    const mid = canvas.getByTestId('horizontal-vertical-stack-mid')
    const narrow = canvas.getByTestId('horizontal-vertical-stack-narrow')

    await waitFor(() => {
      expect(wide).toHaveAttribute('data-overflow-responsive-layout', 'base')
    })

    await waitFor(() => {
      expect(mid).toHaveAttribute('data-overflow-responsive-layout', 'vertical')
    })

    await waitFor(() => {
      expect(narrow).toHaveAttribute(
        'data-overflow-responsive-layout',
        'stacked'
      )
    })
  }
}

export const VerticalStackOnOverflow: Story = {
  render: () => (
    <div className="max-w-5xl space-y-6 p-4">
      <section>
        <h3 className="mb-2 text-sm font-medium">
          Vertical can collapse to stacked on overflow
        </h3>
      </section>
      <section>
        <h4 className="mb-2 text-xs font-medium">Wide (vertical)</h4>
        <div className="w-[70rem] max-w-full">
          <DescriptionList
            variant="vertical"
            verticalOverflowBehavior="stack"
            verticalResponsiveMode="on-overflow"
            showLabels
            data-testid="vertical-stack-wide"
          >
            {CLAIM_ITEMS.slice(0, 3).map(item => (
              <DefinitionItem
                key={`vertical-stack-wide-${item.term}`}
                term={item.term}
                details={item.details}
              />
            ))}
          </DescriptionList>
        </div>
      </section>
      <section>
        <h4 className="mb-2 text-xs font-medium">Narrow (stacked)</h4>
        <div className="w-[18rem]">
          <DescriptionList
            variant="vertical"
            verticalOverflowBehavior="stack"
            verticalResponsiveMode="on-overflow"
            showLabels
            data-testid="vertical-stack-narrow"
          >
            {CLAIM_ITEMS.map(item => (
              <DefinitionItem
                key={`vertical-stack-narrow-${item.term}`}
                term={item.term}
                details={item.details}
              />
            ))}
          </DescriptionList>
        </div>
      </section>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const wide = canvas.getByTestId('vertical-stack-wide')
    const narrow = canvas.getByTestId('vertical-stack-narrow')

    await waitFor(() => {
      expect(wide).toHaveAttribute('data-overflow-responsive-layout', 'base')
    })

    await waitFor(() => {
      expect(narrow).toHaveAttribute(
        'data-overflow-responsive-layout',
        'stacked'
      )
    })
  }
}

export const HorizontalStackOnOverflowResizableContainer: Story = {
  render: () => {
    const [containerWidth, setContainerWidth] = useState<number>(1200)

    return (
      <div className="w-full p-4">
        <div className="space-y-2 rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] p-3">
          <p className="text-xs text-[var(--tokens-nav-head)]">
            Drag the slider to resize the parent container. The list
            automatically activates stacked fallback only when the baseline
            horizontal row would exceed available parent width.
          </p>
          <div className="text-xs text-[var(--tokens-nav-head)]">
            Container width: {containerWidth}px
          </div>
          <Slider
            aria-label="Container Width"
            defaultValue={undefined}
            minValue={320}
            maxValue={2200}
            step={10}
            onChange={value => {
              setContainerWidth(Array.isArray(value) ? value[0] : value)
            }}
            value={containerWidth}
            className="w-full"
          />
        </div>
        <div
          className="mt-4 max-w-full overflow-x-auto overflow-y-scroll rounded-sm border border-[var(--tokens-base-border)] p-3"
          style={{ height: '26rem', scrollbarGutter: 'stable both-edges' }}
          data-testid="horizontal-stack-on-overflow-resizable-viewport"
        >
          <div
            className="inline-block rounded-sm border border-dashed border-[var(--tokens-base-border)] p-3"
            style={{ width: `${containerWidth}px` }}
            data-testid="horizontal-stack-on-overflow-resizable-wrapper"
          >
            <DescriptionList
              variant="horizontal"
              horizontalOverflowBehavior="stack"
              horizontalResponsiveMode="on-overflow"
              showLabels
              data-testid="horizontal-stack-on-overflow-resizable"
            >
              {CLAIM_ITEMS.map(item => (
                <DefinitionItem
                  key={`stack-overflow-resizable-${item.term}`}
                  term={item.term}
                  details={item.details}
                />
              ))}
            </DescriptionList>
          </div>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId('horizontal-stack-on-overflow-resizable-viewport')
    ).toBeVisible()
    expect(
      canvas.getByTestId('horizontal-stack-on-overflow-resizable-wrapper')
    ).toBeVisible()
    expect(
      canvas.getByTestId('horizontal-stack-on-overflow-resizable')
    ).toBeVisible()
    expect(canvas.getByLabelText('Container Width')).toBeVisible()
  }
}

export const HorizontalVerticalThenStackOnOverflowResizableContainer: Story = {
  render: () => {
    const [containerWidth, setContainerWidth] = useState<number>(1200)

    return (
      <div className="w-full p-4">
        <div className="space-y-2 rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] p-3">
          <p className="text-xs text-[var(--tokens-nav-head)]">
            Drag the slider to resize the parent container. This mode falls back
            from horizontal to vertical first, and then to stacked when vertical
            no longer fits.
          </p>
          <div className="text-xs text-[var(--tokens-nav-head)]">
            Container width: {containerWidth}px
          </div>
          <Slider
            aria-label="Vertical Then Stack Container Width"
            defaultValue={undefined}
            minValue={180}
            maxValue={2200}
            step={5}
            onChange={value => {
              setContainerWidth(Array.isArray(value) ? value[0] : value)
            }}
            value={containerWidth}
            className="w-full"
          />
        </div>
        <div
          className="mt-4 max-w-full overflow-x-auto overflow-y-scroll rounded-sm border border-[var(--tokens-base-border)] p-3"
          style={{ height: '26rem', scrollbarGutter: 'stable both-edges' }}
          data-testid="horizontal-vertical-stack-resizable-viewport"
        >
          <div
            className="inline-block rounded-sm border border-dashed border-[var(--tokens-base-border)] p-3"
            style={{ width: `${containerWidth}px` }}
            data-testid="horizontal-vertical-stack-resizable-wrapper"
          >
            <DescriptionList
              variant="horizontal"
              horizontalOverflowBehavior="vertical-then-stack"
              horizontalResponsiveMode="on-overflow"
              showLabels
              data-testid="horizontal-vertical-stack-resizable"
            >
              {CLAIM_ITEMS_WIDE.map(item => (
                <DefinitionItem
                  key={`horizontal-vertical-stack-resizable-${item.term}`}
                  term={item.term}
                  details={item.details}
                />
              ))}
            </DescriptionList>
          </div>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId('horizontal-vertical-stack-resizable-viewport')
    ).toBeVisible()
    expect(
      canvas.getByTestId('horizontal-vertical-stack-resizable-wrapper')
    ).toBeVisible()
    expect(
      canvas.getByTestId('horizontal-vertical-stack-resizable')
    ).toBeVisible()
    expect(
      canvas.getByLabelText('Vertical Then Stack Container Width')
    ).toBeVisible()
  }
}

export const VerticalStackOnOverflowResizableContainer: Story = {
  render: () => {
    const [containerWidth, setContainerWidth] = useState<number>(900)

    return (
      <div className="w-full p-4">
        <div className="space-y-2 rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] p-3">
          <p className="text-xs text-[var(--tokens-nav-head)]">
            Drag the slider to resize the parent container. Vertical mode keeps
            two columns while it fits and collapses to stacked when it
            overflows.
          </p>
          <div className="text-xs text-[var(--tokens-nav-head)]">
            Container width: {containerWidth}px
          </div>
          <Slider
            aria-label="Vertical Stack Container Width"
            defaultValue={undefined}
            minValue={240}
            maxValue={1400}
            step={10}
            onChange={value => {
              setContainerWidth(Array.isArray(value) ? value[0] : value)
            }}
            value={containerWidth}
            className="w-full"
          />
        </div>
        <div
          className="mt-4 max-w-full overflow-x-auto overflow-y-scroll rounded-sm border border-[var(--tokens-base-border)] p-3"
          style={{ height: '26rem', scrollbarGutter: 'stable both-edges' }}
          data-testid="vertical-stack-resizable-viewport"
        >
          <div
            className="inline-block rounded-sm border border-dashed border-[var(--tokens-base-border)] p-3"
            style={{ width: `${containerWidth}px` }}
            data-testid="vertical-stack-resizable-wrapper"
          >
            <DescriptionList
              variant="vertical"
              verticalOverflowBehavior="stack"
              verticalResponsiveMode="on-overflow"
              showLabels
              data-testid="vertical-stack-resizable"
            >
              {CLAIM_ITEMS.map(item => (
                <DefinitionItem
                  key={`vertical-stack-resizable-${item.term}`}
                  term={item.term}
                  details={item.details}
                />
              ))}
            </DescriptionList>
          </div>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId('vertical-stack-resizable-viewport')
    ).toBeVisible()
    expect(canvas.getByTestId('vertical-stack-resizable-wrapper')).toBeVisible()
    expect(canvas.getByTestId('vertical-stack-resizable')).toBeVisible()
    expect(
      canvas.getByLabelText('Vertical Stack Container Width')
    ).toBeVisible()
  }
}
