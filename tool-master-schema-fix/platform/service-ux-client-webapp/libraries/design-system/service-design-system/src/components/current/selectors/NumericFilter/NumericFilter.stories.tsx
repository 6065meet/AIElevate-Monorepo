import type { Meta, StoryObj } from '@storybook/react-vite'
import type React from 'react'
import { useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Button } from '../../buttons'
import {
  DEFAULT_NUMERIC_OPERATORS,
  NumericFilter,
  type NumericFilterProps,
  type NumericOperator
} from './NumericFilter'

export default {
  component: NumericFilter,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'The NumericFilter component provides a filter for numeric values with comparison operators. It includes a button trigger that opens a popover containing an operator selector and numeric input. Follows the same design patterns as BasicSelect and BasicPicker.'
      }
    }
  },
  argTypes: {
    label: {
      control: { type: 'text' },
      description: 'The label text to display for the NumericFilter component.'
    },
    labelPosition: {
      control: { type: 'select' },
      options: [
        'top-left',
        'top-center',
        'top-right',
        'bottom-left',
        'bottom-center',
        'bottom-right',
        'inline-before',
        'inline-after'
      ],
      description: 'Position of the label relative to the filter control',
      table: {
        category: 'Label',
        type: {
          summary: 'LabelPosition'
        },
        defaultValue: { summary: 'top-left' }
      }
    },
    size: {
      control: { type: 'select' },
      options: ['sm', 'md', 'lg'],
      description: 'Size of the control',
      table: {
        defaultValue: { summary: 'md' }
      }
    },
    placeholder: {
      control: { type: 'text' },
      description: 'Placeholder text for the numeric input',
      table: {
        defaultValue: { summary: 'Enter value...' }
      }
    },
    description: {
      control: { type: 'text' },
      description: 'The description text to display below the control.'
    },
    errorMessage: {
      type: 'string',
      control: { type: 'text' },
      description: 'The message to display when there is an error.'
    },
    operators: {
      description: 'Available comparison operators',
      table: {
        type: {
          summary: 'NumericOperatorConfig[]'
        }
      }
    },
    defaultOperator: {
      control: { type: 'select' },
      options: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'],
      description: 'Default operator when none is selected',
      table: {
        defaultValue: { summary: 'eq' }
      }
    },
    operator: {
      description: 'Current operator value (controlled)',
      table: {
        type: { summary: 'NumericOperator' }
      }
    },
    value: {
      description: 'Current numeric value (controlled)',
      table: {
        type: { summary: 'string' }
      }
    },
    onChange: {
      action: 'changed',
      description:
        'Callback function triggered when the operator or value changes.',
      table: {
        category: 'Events'
      }
    },
    triggerLabelFormatter: {
      description: 'Custom formatter for the trigger button label',
      table: {
        type: {
          summary:
            '(params: { operator: NumericOperator; operatorLabel: string; value: string }) => string'
        }
      }
    },
    isDisabled: {
      type: 'boolean',
      control: { type: 'boolean' },
      description: 'Disables the NumericFilter component if set to true.'
    },
    isInvalid: {
      type: 'boolean',
      control: { type: 'boolean' },
      description:
        'Indicates that the NumericFilter component is in an invalid state.'
    },
    isHighlighted: {
      type: 'boolean',
      control: { type: 'boolean' },
      description:
        'Highlights the control with border-control-highlight-border.'
    },
    isClearable: {
      type: 'boolean',
      control: { type: 'boolean' },
      description: 'Whether to show a clear button when there is a value',
      table: {
        defaultValue: { summary: 'true' }
      }
    },
    isClearButtonFocusable: {
      type: 'boolean',
      control: { type: 'boolean' },
      description: 'Whether the clear button should be part of the tab loop',
      table: {
        defaultValue: { summary: 'false' }
      }
    },
    clearButtonAriaLabel: {
      control: { type: 'text' },
      description: 'Aria label for the clear button',
      table: {
        defaultValue: { summary: 'Clear filter' }
      }
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof NumericFilter>

/*
 * Play function for testing interactivity
 */
const play = async (context: {
  args: NumericFilterProps
  canvasElement: HTMLElement
  step: any
  name: string
}) => {
  const { args, canvasElement, name } = context
  // Grab parent node because the popover renders outside the canvasElement
  const canvas = within(canvasElement.parentNode as HTMLElement)
  const componentCanvas = within(canvasElement)

  // Check if the trigger button is visible
  const triggerButton = componentCanvas.getByRole('button')
  await expect(triggerButton).toBeVisible()

  // Check for label (before opening popover, as label may appear multiple times after)
  if (args.label && typeof args.label === 'string') {
    const labels = componentCanvas.getAllByText(args.label)
    await expect(labels[0]).toBeVisible()
  }

  // Check if the button is disabled
  if (args.isDisabled) {
    await expect(triggerButton).toBeDisabled()
    return
  }

  await expect(triggerButton).toBeEnabled()

  // Open the popover
  await userEvent.click(triggerButton)
  await new Promise(resolve => setTimeout(resolve, 100))

  // Verify that popover content is rendered
  const operatorButtons = canvas.getAllByRole('button')
  expect(operatorButtons.length).toBeGreaterThan(1) // Should have trigger + operator select + clear button

  // Find the numeric input (findByRole waits for it to appear and be accessible)
  const numericInput = await canvas.findByRole(
    'spinbutton',
    {},
    { timeout: 2000 }
  )

  // Type a value in the input
  await userEvent.clear(numericInput)
  await userEvent.type(numericInput, '100')
  await new Promise(resolve => setTimeout(resolve, 100))

  // Click outside to close the popover
  await userEvent.click(document.body)
  await new Promise(resolve => setTimeout(resolve, 100))

  // Verify the trigger button text updated
  await waitFor(() => {
    expect(triggerButton.textContent).toContain('100')
  })

  // Test clear button if applicable
  if (args.isClearable !== false && !name.includes('Not Clearable')) {
    const clearButton = componentCanvas.getByLabelText(
      args.clearButtonAriaLabel || 'Clear filter'
    )
    await expect(clearButton).toBeVisible()
    await userEvent.click(clearButton)
    await new Promise(resolve => setTimeout(resolve, 100))

    // Verify the value is cleared
    await waitFor(() => {
      expect(triggerButton.textContent).not.toContain('100')
    })
  }
}

export const Default: StoryObj<typeof NumericFilter> = {
  args: {
    'aria-label': 'Default numeric filter'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  },
  play
} satisfies StoryObj<typeof NumericFilter>

export const WithLabel: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Price'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  },
  play
} satisfies StoryObj<typeof NumericFilter>

export const WithDescription: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Amount',
    description: 'Filter items by amount',
    'aria-label': 'Amount filter'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  },
  play
} satisfies StoryObj<typeof NumericFilter>

export const WithPlaceholder: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Quantity',
    placeholder: 'Enter quantity...'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  },
  play
} satisfies StoryObj<typeof NumericFilter>

export const Disabled: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Price',
    isDisabled: true
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  },
  play
} satisfies StoryObj<typeof NumericFilter>

export const WithDefaultValue: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Price',
    value: '100',
    operator: 'gte'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const Controlled: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Price Filter'
  },
  render: function ControlledStory(args) {
    const [operator, setOperator] = useState<NumericOperator>('eq')
    const [value, setValue] = useState('')

    return (
      <div className="flex flex-col gap-4">
        <NumericFilter
          {...args}
          operator={operator}
          value={value}
          onChange={params => {
            if (params) {
              setOperator(params.operator)
              setValue(params.value)
            } else {
              setOperator('eq')
              setValue('')
            }
          }}
        />
        <div className="text-sm text-muted-foreground">
          <div>
            <strong>Operator:</strong> {operator}
          </div>
          <div>
            <strong>Value:</strong> {value || '(empty)'}
          </div>
        </div>
      </div>
    )
  }
} satisfies StoryObj<typeof NumericFilter>

export const CustomTriggerLabelFormatter: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Price',
    triggerLabelFormatter: ({ operatorLabel, value }) =>
      `${operatorLabel} $${value}`
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const WithMinMax: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Age',
    placeholder: 'Enter age (0-120)'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const WithStep: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Temperature',
    placeholder: 'Enter temperature'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const NotClearable: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Amount',
    isClearable: false,
    value: '50',
    operator: 'gt'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const Highlighted: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Price',
    isHighlighted: true
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const Invalid: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Amount',
    isInvalid: true,
    errorMessage: 'Please enter a valid amount',
    value: 'invalid'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const CustomOperators: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Score',
    operators: [
      { value: 'eq', label: '=', description: 'Equal to' },
      { value: 'gt', label: '>', description: 'Greater than' },
      { value: 'lt', label: '<', description: 'Less than' }
    ]
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const AllOperators: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Value',
    operators: DEFAULT_NUMERIC_OPERATORS
  },
  render: function AllOperatorsStory(args) {
    const [operator, setOperator] = useState<NumericOperator>('eq')
    const [value, setValue] = useState('100')

    return (
      <div className="flex flex-col gap-4">
        <NumericFilter
          {...args}
          operator={operator}
          value={value}
          onChange={params => {
            if (params) {
              setOperator(params.operator)
              setValue(params.value)
            } else {
              setOperator('eq')
              setValue('')
            }
          }}
        />
        <div className="text-sm text-muted-foreground space-y-1">
          <div>
            <strong>Current filter:</strong> {operator} {value || '(empty)'}
          </div>
          <div className="text-xs">
            Available operators: = (equals), ≠ (not equals), {'>'} (greater
            than), ≥ (greater than or equal), {'<'} (less than), ≤ (less than or
            equal)
          </div>
        </div>
      </div>
    )
  }
} satisfies StoryObj<typeof NumericFilter>

export const SmallSize: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Price',
    size: 'sm'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const LargeSize: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Price',
    size: 'lg'
  },
  render: (args, _context) => {
    return <NumericFilter {...args} />
  }
} satisfies StoryObj<typeof NumericFilter>

export const AllSizes: StoryObj<typeof NumericFilter> = {
  args: {},
  render: (args, _context) => {
    return (
      <div className="flex flex-col gap-6">
        <NumericFilter {...args} label="Small" size="sm" />
        <NumericFilter {...args} label="Medium" size="md" />
        <NumericFilter {...args} label="Large" size="lg" />
      </div>
    )
  }
} satisfies StoryObj<typeof NumericFilter>

export const LabelPositions: StoryObj<typeof NumericFilter> = {
  args: {},
  render: (args, _context) => {
    const [portalLabelTarget, setPortalLabelTarget] =
      useState<HTMLDivElement | null>(null)

    return (
      <div className="flex flex-col gap-6">
        <NumericFilter {...args} label="Top Left" labelPosition="top-left" />
        <NumericFilter
          {...args}
          label="Top Center"
          labelPosition="top-center"
        />
        <NumericFilter {...args} label="Top Right" labelPosition="top-right" />
        <NumericFilter
          {...args}
          label="Bottom Left"
          labelPosition="bottom-left"
        />
        <NumericFilter
          {...args}
          label="Bottom Center"
          labelPosition="bottom-center"
        />
        <NumericFilter
          {...args}
          label="Bottom Right"
          labelPosition="bottom-right"
        />
        <div className="flex items-center gap-2">
          <NumericFilter
            {...args}
            label="Inline Before:"
            labelPosition="inline-before"
          />
        </div>
        <div className="flex items-center gap-2">
          <NumericFilter
            {...args}
            label="Inline After"
            labelPosition="inline-after"
          />
        </div>

        <div className="rounded-lg border border-dashed border-gray-300 p-3">
          <h4 className="mb-2 text-sm font-medium">
            Portal Label Target Example
          </h4>
          <div className="grid grid-cols-[10rem_minmax(0,1fr)] items-center gap-3">
            <div
              data-testid="numericfilter-label-portal-target"
              ref={setPortalLabelTarget}
              className="min-h-6"
            />
            <NumericFilter
              {...args}
              label="Portal Label"
              labelPortalTarget={portalLabelTarget}
            />
          </div>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const portalTarget = canvas.getByTestId('numericfilter-label-portal-target')
    const portalLabel = within(portalTarget).getByText('Portal Label')
    await expect(portalLabel).toBeVisible()

    const portalTrigger = canvas.getByRole('button', { name: /Portal Label/i })
    await expect(portalTrigger).toBeVisible()
  }
} satisfies StoryObj<typeof NumericFilter>

export const InFormContext: StoryObj<typeof NumericFilter> = {
  args: {
    label: 'Minimum Price',
    placeholder: 'Enter minimum price'
  },
  render: function FormContextStory(args) {
    const [minPrice, setMinPrice] = useState<{
      operator: NumericOperator
      value: string
    } | null>(null)
    const [maxPrice, setMaxPrice] = useState<{
      operator: NumericOperator
      value: string
    } | null>(null)

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault()
      console.log('Form submitted:', { minPrice, maxPrice })
    }

    return (
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 w-80">
        <NumericFilter
          {...args}
          label="Minimum Price"
          operator={minPrice?.operator}
          value={minPrice?.value}
          onChange={setMinPrice}
          triggerLabelFormatter={({ operatorLabel, value }) =>
            `Min ${operatorLabel} $${value}`
          }
        />
        <NumericFilter
          label="Maximum Price"
          placeholder="Enter maximum price"
          operator={maxPrice?.operator}
          value={maxPrice?.value}
          onChange={setMaxPrice}
          triggerLabelFormatter={({ operatorLabel, value }) =>
            `Max ${operatorLabel} $${value}`
          }
        />
        <div className="flex gap-2">
          <Button type="submit">Apply Filters</Button>
          <Button
            type="button"
            variant="outline"
            onPress={() => {
              setMinPrice(null)
              setMaxPrice(null)
            }}
          >
            Reset
          </Button>
        </div>
        <div className="text-sm text-muted-foreground">
          <div>
            <strong>Min Price:</strong>{' '}
            {minPrice ? `${minPrice.operator} ${minPrice.value}` : 'Not set'}
          </div>
          <div>
            <strong>Max Price:</strong>{' '}
            {maxPrice ? `${maxPrice.operator} ${maxPrice.value}` : 'Not set'}
          </div>
        </div>
      </form>
    )
  }
} satisfies StoryObj<typeof NumericFilter>

export const MultipleFilters: StoryObj<typeof NumericFilter> = {
  args: {},
  render: function MultipleFiltersStory(args) {
    const [filters, setFilters] = useState<{
      price: { operator: NumericOperator; value: string } | null
      quantity: { operator: NumericOperator; value: string } | null
      weight: { operator: NumericOperator; value: string } | null
    }>({
      price: null,
      quantity: null,
      weight: null
    })

    return (
      <div className="flex flex-col gap-4 w-96">
        <div className="space-y-3">
          <NumericFilter
            {...args}
            label="Price ($)"
            placeholder="Enter price"
            operator={filters.price?.operator}
            value={filters.price?.value}
            onChange={value => setFilters(prev => ({ ...prev, price: value }))}
            triggerLabelFormatter={({ operatorLabel, value }) =>
              `${operatorLabel} $${value}`
            }
          />
          <NumericFilter
            {...args}
            label="Quantity"
            placeholder="Enter quantity"
            operator={filters.quantity?.operator}
            value={filters.quantity?.value}
            onChange={value =>
              setFilters(prev => ({ ...prev, quantity: value }))
            }
          />
          <NumericFilter
            {...args}
            label="Weight (kg)"
            placeholder="Enter weight"
            operator={filters.weight?.operator}
            value={filters.weight?.value}
            onChange={value => setFilters(prev => ({ ...prev, weight: value }))}
          />
        </div>

        <div className="text-sm text-muted-foreground space-y-1 p-3 bg-muted rounded">
          <div className="font-semibold mb-2">Active Filters:</div>
          <div>
            <strong>Price:</strong>{' '}
            {filters.price
              ? `${filters.price.operator} $${filters.price.value}`
              : 'None'}
          </div>
          <div>
            <strong>Quantity:</strong>{' '}
            {filters.quantity
              ? `${filters.quantity.operator} ${filters.quantity.value}`
              : 'None'}
          </div>
          <div>
            <strong>Weight:</strong>{' '}
            {filters.weight
              ? `${filters.weight.operator} ${filters.weight.value} kg`
              : 'None'}
          </div>
        </div>

        <Button
          variant="outline"
          onPress={() =>
            setFilters({ price: null, quantity: null, weight: null })
          }
        >
          Clear All Filters
        </Button>
      </div>
    )
  }
} satisfies StoryObj<typeof NumericFilter>
