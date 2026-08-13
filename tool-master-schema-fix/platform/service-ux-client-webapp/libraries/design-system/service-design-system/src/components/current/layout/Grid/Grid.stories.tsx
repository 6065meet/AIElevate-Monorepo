import { ArgTypes, Canvas, Description } from '@storybook/addon-docs/blocks'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { type ReactNode, useState } from 'react'
import { expect, within } from 'storybook/test'
import { Box } from '../Box'
import { Stack } from '../Stack'
import { Grid } from './Grid'

const DemoItem = ({ label }: { label: string }) => (
  <Box className="rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] p-3 text-sm">
    {label}
  </Box>
)

const DemoNestedGridItem = ({
  children,
  className
}: {
  children: ReactNode
  className?: string
}) => (
  <Box
    className={`rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] p-3 text-sm ${className ?? ''}`}
  >
    {children}
  </Box>
)

const DemoNestedGridCategory = ({
  id,
  title,
  links
}: {
  id: string
  title: string
  links: string[]
}) => (
  <DemoNestedGridItem>
    <div id={id} className="text-xs uppercase">
      {title}
    </div>
    <ul aria-labelledby={id} className="mt-2 list-disc pl-4">
      {links.map(link => (
        <li key={link}>{link}</li>
      ))}
    </ul>
  </DemoNestedGridItem>
)

const GRID_DIRECTION_OPTIONS = ['row', 'row-reverse'] as const

const GRID_JUSTIFY_OPTIONS = [
  'flex-start',
  'center',
  'flex-end',
  'space-between',
  'space-around',
  'space-evenly'
] as const

const GRID_ALIGN_OPTIONS = [
  'flex-start',
  'center',
  'flex-end',
  'stretch',
  'baseline'
] as const

function InteractiveGridDemo() {
  const [direction, setDirection] =
    useState<(typeof GRID_DIRECTION_OPTIONS)[number]>('row')
  const [justifyContent, setJustifyContent] =
    useState<(typeof GRID_JUSTIFY_OPTIONS)[number]>('center')
  const [alignItems, setAlignItems] =
    useState<(typeof GRID_ALIGN_OPTIONS)[number]>('center')

  return (
    <div className="rounded-lg border border-[var(--tokens-base-border)] p-4">
      <Grid
        container
        spacing={2}
        direction={direction}
        justifyContent={justifyContent}
        alignItems={alignItems}
        testId="grid-interactive-preview"
        className="min-h-40"
      >
        {[1, 2, 3].map(value => (
          <Grid key={`interactive-cell-${value}`} size={2}>
            <DemoItem label={`Cell ${value}`} />
          </Grid>
        ))}
      </Grid>

      <div className="mt-4 rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] p-3">
        <div className="grid gap-3">
          <fieldset>
            <legend className="mb-1 text-xs font-medium">direction</legend>
            <div className="flex flex-wrap gap-3">
              {GRID_DIRECTION_OPTIONS.map(option => (
                <label
                  key={option}
                  className="inline-flex items-center gap-1 text-xs"
                >
                  <input
                    type="radio"
                    name="grid-direction"
                    value={option}
                    checked={direction === option}
                    onChange={() => setDirection(option)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-xs font-medium">justifyContent</legend>
            <div className="flex flex-wrap gap-3">
              {GRID_JUSTIFY_OPTIONS.map(option => (
                <label
                  key={option}
                  className="inline-flex items-center gap-1 text-xs"
                >
                  <input
                    type="radio"
                    name="grid-justify-content"
                    value={option}
                    checked={justifyContent === option}
                    onChange={() => setJustifyContent(option)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-xs font-medium">alignItems</legend>
            <div className="flex flex-wrap gap-3">
              {GRID_ALIGN_OPTIONS.map(option => (
                <label
                  key={option}
                  className="inline-flex items-center gap-1 text-xs"
                >
                  <input
                    type="radio"
                    name="grid-align-items"
                    value={option}
                    checked={alignItems === option}
                    onChange={() => setAlignItems(option)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>
    </div>
  )
}

function GridDocsPage() {
  return (
    <>
      <h1>Grid</h1>
      <p>
        The responsive layout grid adapts to screen size and orientation while
        keeping a consistent column structure across layouts.
      </p>

      <h2>How it works</h2>
      <p>
        Grid uses CSS Flexbox and is always an item. Add the{' '}
        <code>container</code> prop to create a layout container for child grid
        items.
      </p>

      <h2>Props</h2>
      <ArgTypes of={Grid} />

      <h2>Fluid grids</h2>

      <h3>Basic grid</h3>
      <Description of={BasicGrid} />
      <Canvas of={BasicGrid} />

      <h3>Multiple breakpoints</h3>
      <Description of={MultipleBreakpoints} />
      <Canvas of={MultipleBreakpoints} />

      <h2>Spacing</h2>
      <p>
        Use <code>spacing</code> to control the space between children. Values
        can be numbers (including decimals) and are converted through the shared
        spacing helper.
      </p>

      <h3>Row and column spacing</h3>
      <Description of={RowAndColumnSpacing} />
      <Canvas of={RowAndColumnSpacing} />

      <h2>Responsive values</h2>
      <Description of={ResponsiveValues} />
      <Canvas of={ResponsiveValues} />

      <h2>Interactive</h2>
      <Description of={Interactive} />
      <Canvas of={Interactive} />

      <h2>Auto-layout</h2>
      <Description of={AutoLayout} />
      <Canvas of={AutoLayout} />

      <h3>Variable width content</h3>
      <Description of={VariableWidthContent} />
      <Canvas of={VariableWidthContent} />

      <h2>Nested grid</h2>
      <p>
        A grid container rendered as a direct child of another grid container
        becomes a nested grid and inherits <code>columns</code> and{' '}
        <code>spacing</code> from the parent.
      </p>
      <p>
        Note that nested grid containers should be direct children. Non-grid
        elements in between create a new root container scope.
      </p>
      <pre>{`<Grid container>
  <Grid container> // Nested grid container inherits columns/spacing.
    <div>
      <Grid container> // New root container with a new variable scope.`}</pre>

      <h3>Inheriting spacing</h3>
      <Description of={InheritingSpacing} />
      <Canvas of={InheritingSpacing} />

      <h3>Inheriting columns</h3>
      <Description of={InheritingColumns} />
      <Canvas of={InheritingColumns} />

      <h2>Columns</h2>
      <Description of={Columns} />
      <Canvas of={Columns} />

      <h2>Offset</h2>
      <Description of={Offset} />
      <Canvas of={Offset} />

      <h2>Custom breakpoints</h2>
      <Description of={CustomBreakpoints} />
      <Canvas of={CustomBreakpoints} />

      <h2>Limitations</h2>

      <h3>Column direction</h3>
      <Description of={ColumnDirection} />
      <Canvas of={ColumnDirection} />
    </>
  )
}

const meta: Meta<typeof Grid> = {
  component: Grid,
  parameters: {
    layout: 'padded',
    docs: {
      page: GridDocsPage,
      description: {
        component:
          'MUI-style generic layout `Grid`. Use `Grid` with `container` for layout rows; item-mode `Grid` instances represent each grid item.'
      }
    }
  },
  args: {
    container: true,
    spacing: 2
  },
  argTypes: {
    container: {
      control: 'boolean'
    },
    columns: {
      control: 'number'
    },
    spacing: {
      control: 'inline-radio',
      options: [0, 0.5, 1, 2, 3, 4, 8, 12]
    },
    rowSpacing: {
      control: 'inline-radio',
      options: [undefined, 0, 0.5, 1, 2, 3, 4, 8, 12]
    },
    columnSpacing: {
      control: 'inline-radio',
      options: [undefined, 0, 0.5, 1, 2, 3, 4, 8, 12]
    },
    size: {
      control: 'inline-radio',
      options: [undefined, 'auto', 'grow', 3, 4, 6, 8, 12]
    },
    offset: {
      control: 'inline-radio',
      options: [undefined, 0, 1, 2, 3, 4, 'auto']
    },
    order: {
      control: 'inline-radio',
      options: [undefined, 0, 1, 2, 3, 'first', 'last', 'none']
    },
    direction: {
      control: 'inline-radio',
      options: ['row', 'row-reverse']
    },
    wrap: {
      control: 'inline-radio',
      options: ['wrap', 'nowrap', 'wrap-reverse']
    },
    justifyContent: {
      control: 'inline-radio',
      options: [
        undefined,
        'flex-start',
        'center',
        'flex-end',
        'space-between',
        'space-around',
        'space-evenly'
      ]
    },
    alignItems: {
      control: 'inline-radio',
      options: [
        undefined,
        'flex-start',
        'center',
        'flex-end',
        'stretch',
        'baseline'
      ]
    },
    component: {
      control: 'inline-radio',
      options: ['div', 'section', 'article', 'span']
    }
  }
}

export default meta

type Story = StoryObj<typeof Grid>

export const ComponentProp: Story = {
  name: 'Component prop',
  parameters: {
    docs: {
      description: {
        story:
          'Use `component` to change the rendered element. Keep `div` as the default for broad content-model compatibility, and opt into `span` only when the Grid content is phrasing-safe.'
      }
    }
  },
  render: () => (
    <Grid container spacing={2} testId="grid-component-root">
      <Grid component="span" size="auto" testId="grid-component-span-item">
        <span className="inline-flex rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] px-3 py-2 text-sm">
          inline span item
        </span>
      </Grid>
      <Grid
        component="section"
        size="grow"
        testId="grid-component-section-item"
      >
        <DemoItem label="section item" />
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const spanItem = canvas.getByTestId('grid-component-span-item')
    const sectionItem = canvas.getByTestId('grid-component-section-item')

    expect(spanItem).toBeVisible()
    expect(sectionItem).toBeVisible()
    expect(spanItem.tagName).toBe('SPAN')
    expect(sectionItem.tagName).toBe('SECTION')
  }
}

export const BasicGrid: Story = {
  name: 'Basic grid',
  parameters: {
    docs: {
      description: {
        story:
          'Add the `container` prop to create a grid layout that wraps grid items (`Grid` is always an item). Use `size` values to define how many columns each item occupies.'
      }
    }
  },
  render: () => (
    <Grid container spacing={2} testId="grid-basic">
      <Grid size={8} testId="grid-basic-item-1">
        <DemoItem label="size=8" />
      </Grid>
      <Grid size={4} testId="grid-basic-item-2">
        <DemoItem label="size=4" />
      </Grid>
      <Grid size={4} testId="grid-basic-item-3">
        <DemoItem label="size=4" />
      </Grid>
      <Grid size={8} testId="grid-basic-item-4">
        <DemoItem label="size=8" />
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-basic')).toBeVisible()

    const item1 = canvas.getByTestId('grid-basic-item-1')
    const item2 = canvas.getByTestId('grid-basic-item-2')
    const item3 = canvas.getByTestId('grid-basic-item-3')
    const item4 = canvas.getByTestId('grid-basic-item-4')

    expect(item1).toBeVisible()
    expect(item2).toBeVisible()
    expect(item3).toBeVisible()
    expect(item4).toBeVisible()

    const item1Rect = item1.getBoundingClientRect()
    const item2Rect = item2.getBoundingClientRect()
    const item3Rect = item3.getBoundingClientRect()
    const item4Rect = item4.getBoundingClientRect()

    expect(item1Rect.width).toBeGreaterThan(item2Rect.width)
    expect(item4Rect.width).toBeGreaterThan(item3Rect.width)

    expect(item1Rect.width / item2Rect.width).toBeGreaterThan(1.8)
    expect(item4Rect.width / item3Rect.width).toBeGreaterThan(1.8)

    expect(item3Rect.top).toBeGreaterThan(item1Rect.top)
  }
}

export const MultipleBreakpoints: Story = {
  name: 'Multiple breakpoints',
  parameters: {
    docs: {
      description: {
        story:
          'Items can define multiple `size` values across breakpoints (for example, `size={{ xs: 6, md: 8 }}`). Values apply upward to wider breakpoints, and larger breakpoints override smaller breakpoint values.'
      }
    }
  },
  render: () => (
    <Grid container spacing={2} testId="grid-breakpoints">
      <Grid size={{ xs: 6, md: 8 }} testId="grid-breakpoints-item-1">
        <DemoItem label="xs=6 md=8" />
      </Grid>
      <Grid size={{ xs: 6, md: 4 }} testId="grid-breakpoints-item-2">
        <DemoItem label="xs=6 md=4" />
      </Grid>
      <Grid size={{ xs: 6, md: 4 }} testId="grid-breakpoints-item-3">
        <DemoItem label="xs=6 md=4" />
      </Grid>
      <Grid size={{ xs: 6, md: 8 }} testId="grid-breakpoints-item-4">
        <DemoItem label="xs=6 md=8" />
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-breakpoints')).toBeVisible()
    expect(canvas.getByTestId('grid-breakpoints-item-4')).toBeVisible()
  }
}

export const RowAndColumnSpacing: Story = {
  name: 'Row and column spacing',
  parameters: {
    docs: {
      description: {
        story:
          'Use `rowSpacing` and `columnSpacing` to control row and column gaps independently, similar to CSS `row-gap` and `column-gap` behavior.'
      }
    }
  },
  render: () => (
    <Grid
      container
      rowSpacing={1}
      columnSpacing={{ xs: 1, sm: 2, md: 3 }}
      testId="grid-row-column-spacing"
    >
      <Grid size={6}>
        <DemoItem label="1" />
      </Grid>
      <Grid size={6}>
        <DemoItem label="2" />
      </Grid>
      <Grid size={6}>
        <DemoItem label="3" />
      </Grid>
      <Grid size={6}>
        <DemoItem label="4" />
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-row-column-spacing')).toBeVisible()
    expect(canvas.getByText('4')).toBeVisible()
  }
}

export const ResponsiveValues: Story = {
  name: 'Responsive values',
  parameters: {
    docs: {
      description: {
        story:
          'Set responsive prop values by breakpoint to adapt layout as the viewport changes. This demo combines responsive `spacing`, `columns`, and item `size` values.'
      }
    }
  },
  render: () => (
    <Grid
      container
      spacing={{ xs: 2, md: 3 }}
      columns={{ xs: 4, sm: 8, md: 12 }}
      testId="grid-responsive-values"
    >
      {[1, 2, 3, 4, 5, 6].map(value => (
        <Grid key={`responsive-${value}`} size={{ xs: 2, sm: 4, md: 4 }}>
          <DemoItem label={String(value)} />
        </Grid>
      ))}
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-responsive-values')).toBeVisible()
    expect(canvas.getByText('6')).toBeVisible()
  }
}

export const Interactive: Story = {
  name: 'Interactive',
  parameters: {
    docs: {
      description: {
        story:
          'Use this interactive demo to explore `direction`, `justifyContent`, and `alignItems` combinations and see their visual results in real time.'
      }
    }
  },
  render: () => <InteractiveGridDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const preview = canvas.getByTestId('grid-interactive-preview')
    const directionGroup = canvas.getByRole('group', { name: 'direction' })
    const justifyGroup = canvas.getByRole('group', { name: 'justifyContent' })
    const alignGroup = canvas.getByRole('group', { name: 'alignItems' })

    const rowRadio = within(directionGroup).getByRole('radio', {
      name: 'row'
    })
    const rowReverseRadio = within(directionGroup).getByRole('radio', {
      name: 'row-reverse'
    })
    const centerJustifyRadio = within(justifyGroup).getByRole('radio', {
      name: 'center'
    })
    const flexStartAlignRadio = within(alignGroup).getByRole('radio', {
      name: 'flex-start'
    })

    expect(preview).toBeVisible()
    expect(rowRadio).toBeChecked()
    expect(centerJustifyRadio).toBeChecked()

    await rowReverseRadio.click()
    expect(getComputedStyle(preview).flexDirection).toBe('row-reverse')

    await flexStartAlignRadio.click()
    expect(getComputedStyle(preview).alignItems).toBe('flex-start')

    await rowRadio.click()
    await centerJustifyRadio.click()
  }
}

export const AutoLayout: Story = {
  name: 'Auto-layout',
  parameters: {
    docs: {
      description: {
        story:
          'Auto-layout gives equal remaining space to `size="grow"` items. When one item has a fixed size like `size={6}`, neighboring grow items resize automatically around it.'
      }
    }
  },
  render: () => (
    <Grid container spacing={3} testId="grid-auto-layout">
      <Grid size="grow" testId="grid-auto-layout-grow-1">
        <DemoItem label="size=grow" />
      </Grid>
      <Grid size={6} testId="grid-auto-layout-fixed">
        <DemoItem label="size=6" />
      </Grid>
      <Grid size="grow" testId="grid-auto-layout-grow-2">
        <DemoItem label="size=grow" />
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-auto-layout')).toBeVisible()
    expect(canvas.getByTestId('grid-auto-layout-fixed')).toBeVisible()
  }
}

export const VariableWidthContent: Story = {
  name: 'Variable width content',
  parameters: {
    docs: {
      description: {
        story:
          'When `size="auto"` is used, item width adjusts to match its content. You can combine `auto`, fixed, and `grow` items in the same row.'
      }
    }
  },
  render: () => (
    <Grid container spacing={3} testId="grid-variable-width-content">
      <Grid size="auto" testId="grid-variable-auto">
        <DemoItem label="size=auto" />
      </Grid>
      <Grid size={6} testId="grid-variable-fixed">
        <DemoItem label="size=6" />
      </Grid>
      <Grid size="grow" testId="grid-variable-grow">
        <DemoItem label="size=grow" />
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-variable-width-content')).toBeVisible()
    expect(canvas.getByTestId('grid-variable-auto')).toBeVisible()
    expect(canvas.getByTestId('grid-variable-grow')).toBeVisible()
  }
}

export const InheritingSpacing: Story = {
  name: 'Inheriting spacing',
  parameters: {
    docs: {
      description: {
        story:
          'A nested grid `container` inherits `rowSpacing` and `columnSpacing` from its parent unless `spacing` is explicitly provided on the nested container.'
      }
    }
  },
  render: () => (
    <Grid container spacing={2} testId="grid-inheriting-spacing">
      <Grid size={{ xs: 12, md: 5, lg: 4 }}>
        <DemoNestedGridItem className="text-center">
          Email subscribe section
        </DemoNestedGridItem>
      </Grid>

      <Grid
        container
        spacing={4}
        size={{ xs: 12, md: 7, lg: 8 }}
        testId="grid-inheriting-spacing-nested"
      >
        <Grid size={{ xs: 6, lg: 3 }}>
          <DemoNestedGridCategory
            id="category-a"
            title="Category A"
            links={['Link 1.1', 'Link 1.2', 'Link 1.3']}
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <DemoNestedGridCategory
            id="category-b"
            title="Category B"
            links={['Link 2.1', 'Link 2.2', 'Link 2.3']}
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <DemoNestedGridCategory
            id="category-c"
            title="Category C"
            links={['Link 3.1', 'Link 3.2', 'Link 3.3']}
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <DemoNestedGridCategory
            id="category-d"
            title="Category D"
            links={['Link 4.1', 'Link 4.2', 'Link 4.3']}
          />
        </Grid>
      </Grid>

      <Grid container size={12} testId="grid-inheriting-spacing-inherited">
        <Grid size={{ xs: 6 }}>
          <DemoNestedGridItem className="text-center">
            Inherited spacing A
          </DemoNestedGridItem>
        </Grid>
        <Grid size={{ xs: 6 }}>
          <DemoNestedGridItem className="text-center">
            Inherited spacing B
          </DemoNestedGridItem>
        </Grid>
      </Grid>

      <Grid
        container
        size={12}
        justifyContent="space-between"
        alignItems="center"
        className="flex-col text-xs sm:flex-row"
        testId="grid-inheriting-spacing-footer"
      >
        <Grid order={{ xs: 2, sm: 1 }}>
          <DemoNestedGridItem className="inline-flex px-3 py-2">
            © Copyright
          </DemoNestedGridItem>
        </Grid>

        <Grid
          container
          columnSpacing={1}
          order={{ xs: 1, sm: 2 }}
          className="items-center"
        >
          <Grid size="auto">
            <DemoNestedGridItem className="inline-flex px-3 py-2">
              Link A
            </DemoNestedGridItem>
          </Grid>
          <Grid size="auto">
            <DemoNestedGridItem className="inline-flex px-3 py-2">
              Link B
            </DemoNestedGridItem>
          </Grid>
          <Grid size="auto">
            <DemoNestedGridItem className="inline-flex px-3 py-2">
              Link C
            </DemoNestedGridItem>
          </Grid>
        </Grid>
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const parent = canvas.getByTestId('grid-inheriting-spacing')
    const overriddenNested = canvas.getByTestId(
      'grid-inheriting-spacing-nested'
    )
    const inheritedNested = canvas.getByTestId(
      'grid-inheriting-spacing-inherited'
    )

    expect(parent).toBeVisible()
    expect(overriddenNested).toBeVisible()
    expect(inheritedNested).toBeVisible()
    expect(canvas.getByTestId('grid-inheriting-spacing-footer')).toBeVisible()

    expect(overriddenNested.className).toContain('[--grid-row-gap:')
    expect(overriddenNested.className).toContain('[--grid-column-gap:')
    expect(inheritedNested.className).not.toContain('[--grid-row-gap:')
    expect(inheritedNested.className).not.toContain('[--grid-column-gap:')

    expect(canvas.getByText('Email subscribe section')).toBeVisible()
    expect(canvas.getByText('Category D')).toBeVisible()
    expect(canvas.getByText('Link 4.3')).toBeVisible()
    expect(canvas.getByText('Inherited spacing A')).toBeVisible()
    expect(canvas.getByText('Inherited spacing B')).toBeVisible()
    expect(canvas.getByText('© Copyright')).toBeVisible()
    expect(canvas.getByText('Link C')).toBeVisible()
  }
}

export const InheritingColumns: Story = {
  name: 'Inheriting columns',
  parameters: {
    docs: {
      description: {
        story:
          'A nested grid container inherits `columns` from its parent unless `columns` is explicitly set. This example shows one nested container inheriting 24 columns and another overriding to 12.'
      }
    }
  },
  render: () => (
    <Grid container columns={24} spacing={2} testId="grid-inheriting-columns">
      <Grid size={8}>
        <DemoItem label="size=8/24" />
      </Grid>
      <Grid container size={16} testId="grid-inheriting-columns-inherited">
        <Grid size={12}>
          <DemoItem label="nested size=12/24" />
        </Grid>
        <Grid size={12}>
          <DemoItem label="nested size=12/24" />
        </Grid>
      </Grid>

      <Grid size={8}>
        <DemoItem label="size=8/24" />
      </Grid>

      <Grid size={16}>
        <Grid
          container
          columns={12}
          testId="grid-inheriting-columns-overridden"
        >
          <Grid size={6}>
            <DemoItem label="nested size=6/12" />
          </Grid>
          <Grid size={6}>
            <DemoItem label="nested size=6/12" />
          </Grid>
        </Grid>
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-inheriting-columns')).toBeVisible()
    expect(
      canvas.getByTestId('grid-inheriting-columns-inherited')
    ).toBeVisible()
    expect(
      canvas.getByTestId('grid-inheriting-columns-overridden')
    ).toBeVisible()

    expect(canvas.getAllByText('nested size=12/24')).toHaveLength(2)
    expect(canvas.getAllByText('nested size=6/12')).toHaveLength(2)
  }
}

export const Columns: Story = {
  name: 'Columns',
  parameters: {
    docs: {
      description: {
        story:
          'Use `columns` to change the default grid column count (`12`). Item `size` values are then calculated against that new total.'
      }
    }
  },
  render: () => (
    <Grid container spacing={2} columns={16} testId="grid-columns">
      <Grid size={8} testId="grid-columns-item-1">
        <DemoItem label="size=8" />
      </Grid>
      <Grid size={8} testId="grid-columns-item-2">
        <DemoItem label="size=8" />
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-columns')).toBeVisible()

    const item1 = canvas.getByTestId('grid-columns-item-1')
    const item2 = canvas.getByTestId('grid-columns-item-2')
    const item1Rect = item1.getBoundingClientRect()
    const item2Rect = item2.getBoundingClientRect()

    expect(Math.abs(item1Rect.width - item2Rect.width)).toBeLessThan(1)
  }
}

export const Offset: Story = {
  name: 'Offset',
  parameters: {
    docs: {
      description: {
        story:
          'The `offset` prop pushes items to the right. Use numeric offsets by breakpoint (for example, `offset={{ md: 2 }}`) or `"auto"` (for example, `offset={{ md: "auto" }}`) to move an item to the far edge of the container.'
      }
    }
  },
  render: () => (
    <Grid container spacing={3} testId="grid-offset">
      <Grid size={{ xs: 6, md: 2 }} offset={{ xs: 3, md: 0 }}>
        <DemoItem label="1" />
      </Grid>
      <Grid size={{ xs: 4, md: 2 }} offset={{ md: 'auto' }}>
        <DemoItem label="2" />
      </Grid>
      <Grid size={{ xs: 4, md: 2 }} offset={{ xs: 4, md: 0 }}>
        <DemoItem label="3" />
      </Grid>
      <Grid size={{ xs: 'grow', md: 6 }} offset={{ md: 2 }}>
        <DemoItem label="4" />
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-offset')).toBeVisible()
    expect(canvas.getByText('4')).toBeVisible()
  }
}

export const CustomBreakpoints: Story = {
  name: 'Custom breakpoints',
  parameters: {
    docs: {
      description: {
        story:
          'Grid supports responsive values across `xs`, `sm`, `md`, `lg`, `xl`, and `2xl`. This demo shows per-breakpoint values using the project breakpoint set.'
      }
    }
  },
  render: () => (
    <Grid
      container
      spacing={{ xs: 1, sm: 2, md: 3, lg: 4, xl: 8, '2xl': 12 }}
      columns={{ xs: 4, sm: 8, md: 12, xl: 16, '2xl': 24 }}
      testId="grid-custom-breakpoints"
    >
      {[1, 2, 3, 4].map(value => (
        <Grid
          key={`custom-breakpoint-item-${value}`}
          size={{ xs: 2, sm: 4, md: 4, lg: 3, xl: 4, '2xl': 6 }}
        >
          <DemoItem label={`Item ${value}`} />
        </Grid>
      ))}
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-custom-breakpoints')).toBeVisible()
    expect(canvas.getByText('Item 4')).toBeVisible()
  }
}

export const ColumnDirection: Story = {
  name: 'Column direction',
  parameters: {
    docs: {
      description: {
        story:
          'Grid intentionally does not support `direction="column"` or `direction="column-reverse"`. For vertical stacking, compose `Stack` inside a `Grid` item.'
      }
    }
  },
  render: () => (
    <Grid container spacing={2} testId="grid-column-direction">
      <Grid size={4} testId="grid-column-direction-left">
        <Stack spacing={2}>
          <DemoItem label="Column 1 - Row 1" />
          <DemoItem label="Column 1 - Row 2" />
          <DemoItem label="Column 1 - Row 3" />
        </Stack>
      </Grid>
      <Grid size={8} testId="grid-column-direction-right">
        <Box className="h-full box-border rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] p-3 text-sm">
          Column 2
        </Box>
      </Grid>
    </Grid>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('grid-column-direction')).toBeVisible()

    const leftColumn = canvas.getByTestId('grid-column-direction-left')
    const rightColumn = canvas.getByTestId('grid-column-direction-right')

    const row1 = canvas.getByText('Column 1 - Row 1')
    const row2 = canvas.getByText('Column 1 - Row 2')
    const row3 = canvas.getByText('Column 1 - Row 3')
    const column2 = canvas.getByText('Column 2')

    expect(row1).toBeVisible()
    expect(row2).toBeVisible()
    expect(row3).toBeVisible()
    expect(column2).toBeVisible()

    const leftRect = leftColumn.getBoundingClientRect()
    const rightRect = rightColumn.getBoundingClientRect()
    expect(rightRect.width).toBeGreaterThan(leftRect.width)

    const row1Rect = row1.getBoundingClientRect()
    const row2Rect = row2.getBoundingClientRect()
    const row3Rect = row3.getBoundingClientRect()

    expect(row2Rect.top).toBeGreaterThan(row1Rect.top)
    expect(row3Rect.top).toBeGreaterThan(row2Rect.top)
  }
}
