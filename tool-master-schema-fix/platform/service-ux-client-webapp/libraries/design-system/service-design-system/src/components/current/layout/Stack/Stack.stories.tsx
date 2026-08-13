import type { Meta, StoryObj } from '@storybook/react-vite'
import type { CSSProperties, ReactNode } from 'react'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { cn } from '@/service-design-system/lib/utils'
import { DividerSelectors } from '@/service-design-system/selectors/components/Divider'
import { Box } from '../Box'
import { Divider } from '../Divider'
import { Stack } from './Stack'
import type { StackDirection } from './stack.types'

const DemoItem = ({
  children,
  className
}: {
  children: ReactNode
  className?: string
}) => (
  <Box
    className={cn(
      'rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] px-3 py-2 text-sm text-[var(--tokens-nav-head)]',
      className
    )}
  >
    {children}
  </Box>
)

const SPACING_OPTIONS = [0, 0.5, 1, 2, 3, 4, 8, 12] as const

const DIRECTION_OPTIONS: StackDirection[] = [
  'row',
  'row-reverse',
  'column',
  'column-reverse'
]

const JUSTIFY_OPTIONS: Array<NonNullable<CSSProperties['justifyContent']>> = [
  'flex-start',
  'center',
  'flex-end',
  'space-between',
  'space-around',
  'space-evenly'
]

const ALIGN_OPTIONS: Array<NonNullable<CSSProperties['alignItems']>> = [
  'flex-start',
  'center',
  'flex-end',
  'stretch',
  'baseline'
]

function InteractiveStackDemo() {
  const [direction, setDirection] = useState<StackDirection>('row')
  const [justifyContent, setJustifyContent] =
    useState<NonNullable<CSSProperties['justifyContent']>>('center')
  const [alignItems, setAlignItems] =
    useState<NonNullable<CSSProperties['alignItems']>>('center')
  const [spacing, setSpacing] = useState<number>(2)

  return (
    <Stack spacing={3} style={{ flexGrow: 1 }}>
      <Stack
        testId="stack-interactive-preview"
        direction={direction}
        spacing={spacing}
        className="rounded-sm border border-[var(--tokens-base-border)] p-4"
        style={{ justifyContent, alignItems, height: 240 }}
      >
        {[0, 1, 2].map(value => (
          <DemoItem key={value}>{`Item ${value + 1}`}</DemoItem>
        ))}
      </Stack>

      <div className="rounded-sm border border-[var(--tokens-base-border)] p-3">
        <div className="grid gap-3">
          <fieldset>
            <legend className="mb-1 text-xs font-medium">direction</legend>
            <div className="flex flex-wrap gap-3">
              {DIRECTION_OPTIONS.map(option => (
                <label
                  key={option}
                  className="inline-flex items-center gap-1 text-xs"
                >
                  <input
                    type="radio"
                    name="stack-direction"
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
            <legend className="mb-1 text-xs font-medium">alignItems</legend>
            <div className="flex flex-wrap gap-3">
              {ALIGN_OPTIONS.map(option => (
                <label
                  key={option}
                  className="inline-flex items-center gap-1 text-xs"
                >
                  <input
                    type="radio"
                    name="stack-align-items"
                    value={option}
                    checked={alignItems === option}
                    onChange={() => setAlignItems(option)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-xs font-medium">justifyContent</legend>
            <div className="flex flex-wrap gap-3">
              {JUSTIFY_OPTIONS.map(option => (
                <label
                  key={option}
                  className="inline-flex items-center gap-1 text-xs"
                >
                  <input
                    type="radio"
                    name="stack-justify-content"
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
            <legend className="mb-1 text-xs font-medium">spacing</legend>
            <div className="flex flex-wrap gap-3">
              {SPACING_OPTIONS.map(option => (
                <label
                  key={option}
                  className="inline-flex items-center gap-1 text-xs"
                >
                  <input
                    type="radio"
                    name="stack-spacing"
                    value={option}
                    checked={spacing === option}
                    onChange={() => setSpacing(Number(option))}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>
    </Stack>
  )
}

const meta: Meta<typeof Stack> = {
  component: Stack,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'MUI-style Stack primitive for one-dimensional layouts, including responsive direction/spacing, optional divider insertion, and useFlexGap support.'
      }
    }
  },
  args: {
    spacing: 2
  },
  argTypes: {
    direction: {
      control: 'inline-radio',
      options: ['column', 'column-reverse', 'row', 'row-reverse']
    },
    spacing: {
      control: 'inline-radio',
      options: SPACING_OPTIONS
    },
    useFlexGap: {
      control: 'boolean'
    }
  }
}

export default meta

type Story = StoryObj<typeof Stack>

export const Basics: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Stack acts as a generic container around the elements to be arranged. Use spacing to control the space between children; numeric values are converted through the shared spacing helper.'
      }
    }
  },
  render: args => (
    <div className="w-full max-w-xl">
      <Stack {...args} testId="stack-basic">
        <DemoItem>Item 1</DemoItem>
        <DemoItem>Item 2</DemoItem>
        <DemoItem>Item 3</DemoItem>
      </Stack>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const stack = canvas.getByTestId('stack-basic')

    expect(stack).toBeVisible()
    expect(canvas.getByText('Item 1')).toBeVisible()
    expect(canvas.getByText('Item 3')).toBeVisible()

    const [firstChild, secondChild] = Array.from(stack.children)
    const firstRect = firstChild.getBoundingClientRect()
    const secondRect = secondChild.getBoundingClientRect()

    expect(secondRect.top - firstRect.bottom).toBeGreaterThan(0)
  }
}

export const ComponentProp: Story = {
  name: 'Component prop',
  parameters: {
    docs: {
      description: {
        story:
          'Stack supports the `component` prop for rendering different HTML elements while preserving Stack behavior.'
      }
    }
  },
  render: () => (
    <Stack
      component="a"
      href="https://example.com"
      spacing={1}
      className="underline"
      testId="stack-component-anchor"
    >
      <span>Visit example</span>
      <span>External resource</span>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const anchor = canvas.getByTestId('stack-component-anchor')

    expect(anchor).toBeVisible()
    expect(anchor.tagName).toBe('A')
    expect(anchor).toHaveAttribute('href', 'https://example.com')
  }
}

export const Direction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'By default, Stack arranges children in a vertical column. Use direction to place items in a row or reverse either axis.'
      }
    }
  },
  args: {
    direction: 'row'
  },
  render: args => (
    <div className="w-full max-w-xl">
      <Stack {...args} spacing={2} testId="stack-direction">
        <DemoItem>Item 1</DemoItem>
        <DemoItem>Item 2</DemoItem>
        <DemoItem>Item 3</DemoItem>
      </Stack>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const stack = canvas.getByTestId('stack-direction')

    expect(stack).toBeVisible()
    expect(getComputedStyle(stack).flexDirection).toBe('row')

    const [firstChild, secondChild] = Array.from(stack.children)
    const firstRect = firstChild.getBoundingClientRect()
    const secondRect = secondChild.getBoundingClientRect()

    expect(secondRect.left - firstRect.right).toBeGreaterThan(0)
  }
}

export const Dividers: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Use the divider prop to insert an element between each child. The Divider primitive works for both horizontal and vertical stacks.'
      }
    }
  },
  args: {
    direction: 'row'
  },
  render: args => {
    const isRowDirection =
      args.direction === 'row' || args.direction === 'row-reverse'

    return (
      <div className="w-full max-w-xl">
        <Stack
          {...args}
          divider={
            <Divider orientation={isRowDirection ? 'vertical' : 'horizontal'} />
          }
          testId="stack-divider"
        >
          <DemoItem>Item 1</DemoItem>
          <DemoItem>Item 2</DemoItem>
          <DemoItem>Item 3</DemoItem>
        </Stack>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const stack = canvas.getByTestId('stack-divider')
    const dividers = canvas.getAllByTestId(DividerSelectors.root)

    expect(stack).toBeVisible()
    expect(dividers).toHaveLength(2)
    dividers.forEach(divider => {
      expect(divider).toHaveAttribute('aria-orientation', 'vertical')
    })

    const [itemOne, divider, itemTwo] = Array.from(stack.children)
    const itemOneRect = itemOne.getBoundingClientRect()
    const dividerRect = divider.getBoundingClientRect()
    const itemTwoRect = itemTwo.getBoundingClientRect()

    expect(dividerRect.left - itemOneRect.right).toBeGreaterThan(0)
    expect(itemTwoRect.left - dividerRect.right).toBeGreaterThan(0)
  }
}

export const DividerWithPrimitiveChildren: Story = {
  name: 'Divider with primitive children',
  parameters: {
    docs: {
      description: {
        story:
          'Primitive children such as `0` and empty strings are preserved when Stack inserts divider elements.'
      }
    }
  },
  render: () => (
    <div className="w-full max-w-xl">
      <Stack divider={<Divider />} testId="stack-divider-primitive">
        {0}
        {''}
        <span>Text child</span>
      </Stack>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const stack = canvas.getByTestId('stack-divider-primitive')
    const dividers = canvas.getAllByTestId(DividerSelectors.root)

    expect(stack).toBeVisible()
    expect(canvas.getByText('0')).toBeVisible()
    expect(canvas.getByText('Text child')).toBeVisible()
    expect(dividers).toHaveLength(2)
    dividers.forEach(divider => {
      expect(divider).toHaveAttribute('aria-orientation', 'horizontal')
    })
  }
}

export const ResponsiveValues: Story = {
  name: 'Responsive values',
  parameters: {
    docs: {
      description: {
        story:
          'Direction and spacing can change with the active breakpoint by passing responsive values to each prop.'
      }
    }
  },
  render: () => (
    <div className="w-full max-w-xl">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 1, sm: 2, md: 4 }}
        testId="stack-responsive"
      >
        <DemoItem>Item 1</DemoItem>
        <DemoItem>Item 2</DemoItem>
        <DemoItem>Item 3</DemoItem>
      </Stack>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const stack = canvas.getByTestId('stack-responsive')

    expect(stack).toBeVisible()

    const [firstChild, secondChild] = Array.from(stack.children)
    const firstRect = firstChild.getBoundingClientRect()
    const secondRect = secondChild.getBoundingClientRect()

    expect(secondRect.left - firstRect.right).toBeGreaterThan(0)
  }
}

export const NestedStacks: Story = {
  name: 'Nested stacks',
  parameters: {
    docs: {
      description: {
        story:
          'Nested stacks keep the parent spacing on the correct axis, so a column stack containing row stacks does not introduce horizontal drift.'
      }
    }
  },
  render: () => (
    <div className="w-full max-w-xl">
      <Stack spacing={1} testId="stack-nested-root">
        <DemoItem className="w-fit">Heading</DemoItem>
        <Stack direction="row" spacing={1} testId="stack-nested-row">
          <DemoItem>Item 1</DemoItem>
          <DemoItem>Item 2</DemoItem>
        </Stack>
      </Stack>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const root = canvas.getByTestId('stack-nested-root')
    const row = canvas.getByTestId('stack-nested-row')
    const [heading] = Array.from(root.children)

    expect(root).toBeVisible()
    expect(row).toBeVisible()

    const headingRect = heading.getBoundingClientRect()
    const rowRect = row.getBoundingClientRect()

    expect(rowRect.top - headingRect.bottom).toBeGreaterThan(0)
    expect(Math.abs(rowRect.left - headingRect.left)).toBeLessThan(1)
  }
}

export const FlexboxGap: Story = {
  name: 'Flexbox gap',
  parameters: {
    docs: {
      description: {
        story:
          'Set useFlexGap to true to use native flexbox gap spacing. This avoids nested-selector margin limitations, but browser support should be considered.'
      }
    }
  },
  render: () => (
    <div className="w-[12.5rem]">
      <Stack
        direction="row"
        spacing={{ xs: 1, sm: 2 }}
        useFlexGap
        testId="stack-flex-gap"
        style={{ flexWrap: 'wrap' }}
      >
        <DemoItem className="grow">Item 1</DemoItem>
        <DemoItem className="grow">Item 2</DemoItem>
        <DemoItem className="grow">Long content</DemoItem>
      </Stack>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const stack = canvas.getByTestId('stack-flex-gap')
    expect(stack).toBeVisible()
    expect(getComputedStyle(stack).gap).not.toBe('0px')
  }
}

export const InteractiveDemo: Story = {
  name: 'Interactive demo',
  parameters: {
    docs: {
      description: {
        story:
          'Use the interactive controls to explore direction, alignItems, justifyContent, and spacing combinations and see their visual effect in real time.'
      }
    }
  },
  render: () => <InteractiveStackDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const preview = canvas.getByTestId('stack-interactive-preview')
    const rowRadio = canvas.getByRole('radio', { name: 'row' })
    const rowReverseRadio = canvas.getByRole('radio', { name: 'row-reverse' })
    const spacingTwoRadio = canvas.getByRole('radio', { name: '2' })
    const spacingFourRadio = canvas.getByRole('radio', { name: '4' })

    expect(preview).toBeVisible()
    expect(rowRadio).toBeChecked()
    expect(spacingTwoRadio).toBeChecked()

    await userEvent.click(rowReverseRadio)
    expect(getComputedStyle(preview).flexDirection).toBe('row-reverse')

    await userEvent.click(spacingFourRadio)
    expect(spacingFourRadio).toBeChecked()

    await userEvent.click(rowRadio)
    await userEvent.click(spacingTwoRadio)

    expect(rowRadio).toBeChecked()
    expect(spacingTwoRadio).toBeChecked()
    expect(getComputedStyle(preview).flexDirection).toBe('row')
  }
}
