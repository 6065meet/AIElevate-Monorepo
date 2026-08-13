import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
// Component imports
import {
  BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
  BasicCheckbox,
  BasicCheckboxGroup,
  BasicDatePicker,
  BasicDateRangePicker,
  BasicPicker,
  BasicSelect,
  Button,
  DisplayFormField,
  FormButtonRow,
  FormCell,
  FormContainer,
  FormRow,
  NumericFilter,
  type NumericOperator,
  SelectItem,
  type StandardRangeId,
  Switch,
  TextField,
  useFormContext
} from '@/service-design-system/index'
import type { ComponentSize } from '@/service-design-system/lib/componentSizes'

// Utility to ensure compatibility with components that don't support 'icon' size
const getCompatibleSize = (size?: ComponentSize): 'sm' | 'md' | 'lg' => {
  return size === 'icon' ? 'md' : size || 'md'
}

import type { DateValue } from '@internationalized/date'
import { parseDate } from '@internationalized/date'
import type { Key, RangeValue } from '@react-types/shared'

// Sample data
const countryOptions = [
  { id: 'US', name: 'United States' },
  { id: 'CA', name: 'Canada' },
  { id: 'UK', name: 'United Kingdom' },
  { id: 'DE', name: 'Germany' },
  { id: 'FR', name: 'France' },
  { id: 'JP', name: 'Japan' },
  { id: 'AU', name: 'Australia' },
  { id: 'BR', name: 'Brazil' },
  { id: 'IN', name: 'India' },
  { id: 'CN', name: 'China' }
]

const departmentOptions = [
  { id: 'engineering', name: 'Engineering' },
  { id: 'marketing', name: 'Marketing' },
  { id: 'sales', name: 'Sales' },
  { id: 'hr', name: 'Human Resources' },
  { id: 'finance', name: 'Finance' },
  { id: 'support', name: 'Customer Support' }
]

/**
 * Forms showcase demonstrates how the main form controls (BasicPicker, TextField, BasicSelect, BasicDateRangePicker)
 * compare with different configurations, sizes, variants, and states.
 *
 * @component Forms
 * @description This collection shows all form controls side-by-side to help visualize consistency
 * and differences in styling, sizing, and behavior across the design system.
 *
 * @example
 * ```tsx
 * <div className="space-y-6">
 *   <TextField label="Name" placeholder="Enter your name" />
 *   <BasicSelect label="Department" items={departments}>
 *     {(item) => <SelectItem>{item.name}</SelectItem>}
 *   </BasicSelect>
 *   <BasicPicker label="Countries" options={countries} />
 *   <BasicDateRangePicker label="Date Range" ranges={standardRanges} />
 * </div>
 * ```
 */
export default {
  title: 'Components/Current/form/Overview',
  component: TextField, // Primary component for the story
  parameters: {
    docs: {
      description: {
        component:
          'A comprehensive showcase of all main form controls including BasicPicker, TextField, BasicSelect, and BasicDateRangePicker with various configurations to compare their alignment with the design system.'
      }
    },
    layout: 'padded'
  },
  argTypes: {
    size: {
      control: { type: 'select' },
      options: ['sm', 'md', 'lg'],
      description: 'Size variant for all compatible components'
    },
    isHighlighted: {
      control: { type: 'boolean' },
      description: 'Highlights controls with border-control-highlight-border'
    },
    isDisabled: {
      control: { type: 'boolean' },
      description: 'Disables all form controls'
    },
    isInvalid: {
      control: { type: 'boolean' },
      description: 'Shows error state for all form controls'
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
      description: 'Label position for all controls'
    },
    singleColumnLayout: {
      control: { type: 'boolean' },
      description:
        'Display all controls in a single column to better see alignment issues'
    },
    isClearable: {
      control: { type: 'boolean' },
      description:
        'Enable clear/X icons on all controls (sets isClearable/hasClearButton/showClearButton props)'
    },
    forceDefaultValue: {
      control: { type: 'boolean' },
      description: 'Pre-populate all controls with default values on load'
    },
    alwaysShowClearButton: {
      control: { type: 'boolean' },
      description:
        'Always show clear button on TextField components (even when empty)'
    },
    hideLabels: {
      control: { type: 'boolean' },
      description: 'Hide all labels on form controls'
    },
    hideHeaders: {
      control: { type: 'boolean' },
      description: 'Hide all section headers'
    },
    horizontalGap: {
      control: { type: 'number' },
      description: 'Horizontal gap between controls in grid layout (in rem)'
    },
    verticalGap: {
      control: { type: 'number' },
      description: 'Vertical gap between controls in grid layout (in rem)'
    }
  },
  decorators: [withActions]
} satisfies Meta

// Define the props type for FormControlsShowcase
type FormControlsShowcaseProps = {
  size?: ComponentSize
  isHighlighted?: boolean
  isDisabled?: boolean
  isInvalid?: boolean
  labelPosition?:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right'
    | 'inline-before'
    | 'inline-after'
  showDescriptions?: boolean
  singleColumnLayout?: boolean
  isClearable?: boolean
  forceDefaultValue?: boolean
  alwaysShowClearButton?: boolean
  hideLabels?: boolean
  hideHeaders?: boolean
  horizontalGap?: number
  verticalGap?: number
}

type Story = StoryObj<FormControlsShowcaseProps>
const meta = {
  title: 'Components/Current/Forms/Overview',
  component: TextField
} satisfies Meta<typeof TextField>

// Form Controls Comparison Component
const FormControlsShowcase = ({
  size,
  isHighlighted,
  isDisabled,
  isInvalid,
  labelPosition,
  showDescriptions,
  singleColumnLayout,
  isClearable,
  forceDefaultValue,
  alwaysShowClearButton,
  hideLabels,
  hideHeaders,
  horizontalGap = 1.5,
  verticalGap = 1
}: {
  size?: ComponentSize
  isHighlighted?: boolean
  isDisabled?: boolean
  isInvalid?: boolean
  labelPosition?:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right'
    | 'inline-before'
    | 'inline-after'
  showDescriptions?: boolean
  singleColumnLayout?: boolean
  isClearable?: boolean
  forceDefaultValue?: boolean
  alwaysShowClearButton?: boolean
  hideLabels?: boolean
  hideHeaders?: boolean
  horizontalGap?: number
  verticalGap?: number
}) => {
  // Set initial values based on forceDefaultValue prop
  const [textValue, setTextValue] = useState(
    forceDefaultValue ? 'John Doe' : ''
  )
  const [tooltipTextValue, setTooltipTextValue] = useState(
    forceDefaultValue ? 'EMP-4821' : ''
  )
  const [textAreaValue, setTextAreaValue] = useState(
    forceDefaultValue ? 'Sample comments here' : ''
  )
  const [selectValue, setSelectValue] = useState<Key | null>(
    forceDefaultValue ? 'engineering' : null
  )
  const [pickerSelection, setPickerSelection] = useState<typeof countryOptions>(
    forceDefaultValue ? [countryOptions[0], countryOptions[2]] : []
  )
  const [tagsPickerSelection, setTagsPickerSelection] = useState<
    typeof departmentOptions
  >(forceDefaultValue ? [departmentOptions[0], departmentOptions[1]] : [])
  const [dateRange, setDateRange] = useState<RangeValue<DateValue> | null>(
    forceDefaultValue
      ? { start: parseDate('2024-01-01'), end: parseDate('2024-01-31') }
      : null
  )
  const [selectedRangeId, setSelectedRangeId] =
    useState<StandardRangeId>('last-7-days')
  const [datePickerValue, setDatePickerValue] = useState<DateValue | null>(
    forceDefaultValue ? parseDate('2024-12-31') : null
  )
  const [switchValue, setSwitchValue] = useState(false)
  const [checkboxValue, setCheckboxValue] = useState(false)
  const [checkboxGroupValue, setCheckboxGroupValue] = useState<string[]>([
    'option1'
  ])
  const [numericFilterOperator, setNumericFilterOperator] =
    useState<NumericOperator>('gte')
  const [numericFilterValue, setNumericFilterValue] = useState<string>(
    forceDefaultValue ? '100' : ''
  )

  return (
    <div className="space-y-8 max-w-7xl">
      <div
        className={
          singleColumnLayout
            ? 'flex flex-col'
            : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
        }
        style={{
          gap: singleColumnLayout ? `${verticalGap}rem` : undefined,
          rowGap: singleColumnLayout ? undefined : `${verticalGap}rem`,
          columnGap: singleColumnLayout ? undefined : `${horizontalGap}rem`
        }}
      >
        {/* TextField - TextArea */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">TextField (TextArea)</h3>
          )}
          <TextField
            label="Comments"
            placeholder="Enter your comments..."
            value={textAreaValue}
            onChange={setTextAreaValue}
            textArea={true}
            description={
              showDescriptions ? 'Additional comments or notes' : undefined
            }
            labelPosition={labelPosition}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            isInvalid={isInvalid}
            errorMessage={'This field is required'}
            hasClearButton={isClearable}
            alwaysShowClearButton={alwaysShowClearButton}
            size={size}
          />
        </div>

        {/* TextField */}
        <div className="space-y-4">
          {!hideHeaders && <h3 className="text-sm font-medium ">TextField</h3>}
          <TextField
            label={hideLabels ? undefined : 'Full Name'}
            placeholder="Enter your full name"
            value={textValue}
            onChange={setTextValue}
            description={showDescriptions ? 'Your full legal name' : undefined}
            labelPosition={labelPosition}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            isInvalid={isInvalid}
            errorMessage={'This field is required'}
            hasClearButton={isClearable}
            alwaysShowClearButton={alwaysShowClearButton}
            size={size}
          />
        </div>

        {/* TextField (with Tooltip) */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">TextField (with Tooltip)</h3>
          )}
          <TextField
            label={hideLabels ? undefined : 'Employee ID'}
            placeholder="Enter your employee ID"
            value={tooltipTextValue}
            onChange={setTooltipTextValue}
            tooltip="Found on your employee badge or offer letter"
            tooltipButtonAriaLabel="Where do I find my employee ID?"
            description={
              showDescriptions ? 'Used to verify your identity' : undefined
            }
            labelPosition={labelPosition}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            isInvalid={isInvalid}
            errorMessage={'This field is required'}
            hasClearButton={isClearable}
            alwaysShowClearButton={alwaysShowClearButton}
            size={size}
          />
        </div>

        {/* BasicSelect */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">BasicSelect</h3>
          )}
          <BasicSelect
            label={hideLabels ? undefined : 'Department'}
            selectedKey={selectValue}
            onSelectionChange={setSelectValue}
            items={departmentOptions}
            description={
              showDescriptions ? 'Select your department' : undefined
            }
            labelPosition={labelPosition}
            size={size}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            isClearable={isClearable}
            isInvalid={isInvalid}
            errorMessage={'Please select a department'}
          >
            {item => <SelectItem key={item.id}>{item.name}</SelectItem>}
          </BasicSelect>
        </div>

        {/* NumericFilter */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">NumericFilter</h3>
          )}
          <NumericFilter
            label={hideLabels ? undefined : 'Price Range'}
            placeholder="Enter amount"
            operator={numericFilterOperator}
            value={numericFilterValue}
            onChange={value => {
              if (value) {
                setNumericFilterOperator(value.operator)
                setNumericFilterValue(value.value)
              } else {
                setNumericFilterOperator('gte')
                setNumericFilterValue('')
              }
            }}
            description={
              showDescriptions ? 'Filter by numeric value' : undefined
            }
            labelPosition={labelPosition}
            size={size}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            isClearable={isClearable}
            isInvalid={isInvalid}
            errorMessage={'Please enter a valid amount'}
          />
        </div>

        {/* BasicPicker */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">BasicPicker</h3>
          )}
          <BasicPicker
            label={hideLabels ? undefined : 'Countries'}
            options={countryOptions}
            optionKey="id"
            optionLabel="name"
            selectedIds={pickerSelection.map(item => item.id)}
            onChange={setPickerSelection}
            placeholder="Search countries..."
            description={
              showDescriptions ? 'Select one or more countries' : undefined
            }
            labelPosition={labelPosition}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            isInvalid={isInvalid}
            errorMessage={'Please select at least one country'}
            isClearable={isClearable}
            size={size}
          />
        </div>

        {/* BasicPicker - Tags Mode */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">BasicPicker (Tags)</h3>
          )}
          <BasicPicker
            label={hideLabels ? undefined : 'Departments'}
            options={departmentOptions}
            optionKey="id"
            optionLabel="name"
            selectedIds={tagsPickerSelection.map(item => item.id)}
            onChange={setTagsPickerSelection}
            placeholder="Search departments..."
            triggerLabelMode="tags"
            description={
              showDescriptions ? 'Select departments (tags mode)' : undefined
            }
            labelPosition={labelPosition}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            isInvalid={isInvalid}
            errorMessage={'Please select at least one department'}
            isClearable={isClearable}
            size={size}
          />
        </div>

        {/* BasicDateRangePicker - Custom Range Selected */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">Custom Range Selected</h3>
          )}
          <BasicDateRangePicker
            label={hideLabels ? undefined : 'Custom Date Range'}
            buttonAriaLabel="Select custom date range"
            value={dateRange}
            onChange={setDateRange}
            ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
            rangeId={'custom' as StandardRangeId}
            onSelectedRangeChange={range => setSelectedRangeId(range.id)}
            description={
              showDescriptions ? 'Select custom date period' : undefined
            }
            errorMessage={'Please select a valid date range'}
            isInvalid={isInvalid}
            labelPosition={labelPosition}
            size={getCompatibleSize(size)}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            showClearButton={isClearable}
          />
        </div>

        {/* BasicDateRangePicker - Standard Range Selected */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">Standard Range Selected</h3>
          )}
          <BasicDateRangePicker
            label={hideLabels ? undefined : 'Standard Date Range'}
            buttonAriaLabel="Select standard date range"
            value={{
              start: parseDate('2024-01-01'),
              end: parseDate('2024-01-31')
            }}
            onChange={() => {}} // Static for demo
            ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
            rangeId={selectedRangeId}
            onSelectedRangeChange={range => setSelectedRangeId(range.id)}
            description={
              showDescriptions ? 'Select standard time period' : undefined
            }
            errorMessage={
              isInvalid ? 'Please select a valid date range' : undefined
            }
            isInvalid={isInvalid}
            labelPosition={labelPosition}
            size={getCompatibleSize(size)}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            showClearButton={isClearable}
          />
        </div>

        {/* BasicDateRangePicker - No Preset Ranges */}
        <div className="space-y-4 col-span-2">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">No Preset Ranges</h3>
          )}
          <BasicDateRangePicker
            label={hideLabels ? undefined : 'Simple Date Range'}
            buttonAriaLabel="Select date range"
            value={null}
            onChange={() => {}} // Static for demo
            description={showDescriptions ? 'Select any date range' : undefined}
            errorMessage={
              isInvalid ? 'Please select a valid date range' : undefined
            }
            isInvalid={isInvalid}
            labelPosition={labelPosition}
            size={getCompatibleSize(size)}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            showClearButton={isClearable}
            className="w-fit"
          />
        </div>

        {/* Switch */}
        <div className="space-y-4">
          {!hideHeaders && <h3 className="text-sm font-medium ">Switch</h3>}
          <Switch
            isSelected={switchValue}
            onChange={setSwitchValue}
            label={hideLabels ? undefined : 'Enable notifications'}
            labelPosition={labelPosition}
            description={
              showDescriptions ? 'Toggle email notifications on/off' : undefined
            }
            errorMessage={
              isInvalid ? 'Please enable notifications to continue' : undefined
            }
            isInvalid={isInvalid}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            size={size}
          />
        </div>

        {/* BasicCheckbox */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">BasicCheckbox</h3>
          )}
          <BasicCheckbox
            isSelected={checkboxValue}
            onChange={setCheckboxValue}
            label={hideLabels ? undefined : 'Terms & Conditions'}
            labelPosition={
              labelPosition === 'inline-before' ? 'before' : 'after'
            }
            description={
              showDescriptions ? 'Accept terms and conditions' : undefined
            }
            errorMessage={
              isInvalid ? 'You must accept the terms to continue' : undefined
            }
            isInvalid={isInvalid}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            size={size}
          />
        </div>

        {/* BasicCheckboxGroup */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">BasicCheckboxGroup</h3>
          )}
          <BasicCheckboxGroup
            value={checkboxGroupValue}
            onChange={setCheckboxGroupValue}
            label={hideLabels ? undefined : 'Preferences'}
            labelPosition={labelPosition}
            description={
              showDescriptions ? 'Select your preferences' : undefined
            }
            errorMessage={
              isInvalid ? 'Please select at least one option' : undefined
            }
            isInvalid={isInvalid}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            size={size}
          >
            <BasicCheckbox value="option1">Email notifications</BasicCheckbox>
            <BasicCheckbox value="option2">SMS notifications</BasicCheckbox>
            <BasicCheckbox value="option3">Push notifications</BasicCheckbox>
            <BasicCheckbox value="option4">Weekly digest</BasicCheckbox>
          </BasicCheckboxGroup>
        </div>

        {/* BasicDatePicker */}
        <div className="space-y-4">
          {!hideHeaders && (
            <h3 className="text-sm font-medium ">BasicDatePicker</h3>
          )}
          <BasicDatePicker
            label={hideLabels ? undefined : 'Appointment Date'}
            value={datePickerValue}
            onChange={setDatePickerValue}
            description={
              showDescriptions ? 'Select your appointment date' : undefined
            }
            labelPosition={labelPosition}
            isHighlighted={isHighlighted}
            isDisabled={isDisabled}
            isInvalid={isInvalid}
            errorMessage={'Please select a date'}
            showClearButton={isClearable}
            size={size}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col justify-end space-y-4">
          {!hideHeaders && <h3 className="text-sm font-medium ">Button</h3>}
          <div className="flex gap-3 flex-wrap">
            <Button size={size} isDisabled={isDisabled}>
              Submit Form
            </Button>
            <Button variant="secondary" size={size} isDisabled={isDisabled}>
              Cancel
            </Button>
            <Button variant="destructive" size={size} isDisabled={isDisabled}>
              Reset
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Default showcase showing all form controls with standard configuration
 */
export const AllFormControls: Story = {
  render: args => <FormControlsShowcase {...args} />,
  args: {},
  parameters: {
    docs: {
      description: {
        story:
          'Shows all main form controls (BasicPicker, TextField, BasicSelect) plus all three BasicDateRangePicker variants (Custom Range Selected, Standard Range Selected, No Preset Ranges) side-by-side with default styling for easy comparison.'
      }
    }
  }
}

/**
 * All form controls with values in single column layout for alignment testing
 */
export const SingleColumnWithClearButtons: Story = {
  render: args => <FormControlsShowcase {...args} />,
  args: {
    singleColumnLayout: true,
    isClearable: true,
    forceDefaultValue: true,
    alwaysShowClearButton: true
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls displayed in a single column with values and clear buttons visible. This layout is ideal for testing vertical alignment, spacing consistency, and clear button placement across all components.'
      }
    }
  }
}

/**
 * All form controls in single column layout without values
 */
export const SingleColumnEmptyClearable: Story = {
  render: args => <FormControlsShowcase {...args} />,
  args: {
    singleColumnLayout: true,
    isClearable: true,
    alwaysShowClearButton: true
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls displayed in a single column without values. This layout is ideal for testing vertical alignment and spacing consistency when controls are in their empty/placeholder state.'
      }
    }
  }
}

/**
 * All form controls in single column layout without labels, headers, or gaps for alignment testing
 */
export const AlignmentTestingMode: Story = {
  render: args => <FormControlsShowcase {...args} />,
  args: {
    singleColumnLayout: true,
    isClearable: true,
    alwaysShowClearButton: true,
    hideLabels: true,
    hideHeaders: true,
    horizontalGap: 0,
    verticalGap: 0
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls displayed in a single column with no labels, headers, or gaps. This stripped-down view makes it easy to spot alignment issues, height inconsistencies, and border misalignments across different form control types.'
      }
    }
  }
}

/**
 * All form controls in small size
 */
export const SmallSize: Story = {
  render: args => <FormControlsShowcase {...args} size="sm" />,
  args: {
    isHighlighted: false,
    isDisabled: false,
    isInvalid: false,
    labelPosition: 'top-left'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls including all three BasicDateRangePicker variants displayed in small size to check alignment and proportions.'
      }
    }
  }
}

/**
 * All form controls in large size
 */
export const LargeSize: Story = {
  render: args => <FormControlsShowcase {...args} size="lg" />,
  args: {
    isHighlighted: false,
    isDisabled: false,
    isInvalid: false,
    labelPosition: 'top-left'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls displayed in large size to check alignment and proportions.'
      }
    }
  }
}

/**
 * All form controls with highlighted borders
 */
export const Highlighted: Story = {
  render: args => <FormControlsShowcase {...args} isHighlighted={true} />,
  args: {
    isHighlighted: true,
    isDisabled: false,
    isInvalid: false,
    labelPosition: 'top-left'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls with highlighted border styling to show focus/attention states.'
      }
    }
  }
}

/**
 * All form controls in disabled state
 */
export const Disabled: Story = {
  render: args => <FormControlsShowcase {...args} isDisabled={true} />,
  args: {
    isHighlighted: false,
    isDisabled: true,
    isInvalid: false,
    labelPosition: 'top-left'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls in disabled state to check consistent disabled styling across components.'
      }
    }
  }
}

/**
 * All form controls with error states
 */
export const WithErrors: Story = {
  render: args => <FormControlsShowcase {...args} isInvalid={true} />,
  args: {
    isHighlighted: false,
    isDisabled: false,
    isInvalid: true,
    labelPosition: 'top-left'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls showing error states with validation messages.'
      }
    }
  }
}

/**
 * All form controls with descriptions
 */
export const WithDescriptions: Story = {
  render: args => <FormControlsShowcase {...args} showDescriptions={true} />,
  args: {
    isHighlighted: false,
    isDisabled: false,
    isInvalid: false,
    labelPosition: 'top-left'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls with description text to show how helper text is styled consistently.'
      }
    }
  }
}

/**
 * All form controls with inline labels
 */
export const InlineLabels: Story = {
  render: args => (
    <FormControlsShowcase {...args} labelPosition="inline-before" />
  ),
  args: {
    isHighlighted: false,
    isDisabled: false,
    isInvalid: false,
    labelPosition: 'inline-before'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls with inline labels positioned before the control.'
      }
    }
  }
}

/**
 * All form controls with default values pre-filled
 */
export const WithDefaultValuesSupplied: Story = {
  render: args => {
    const FormControlsWithDefaults = () => {
      const [textValue, setTextValue] = useState('John Doe')
      const [switchValue, setSwitchValue] = useState(true)
      const [checkboxValue, setCheckboxValue] = useState(true)
      const [checkboxGroupValue, setCheckboxGroupValue] = useState<string[]>([
        'option1',
        'option3'
      ])
      const [textAreaValue, setTextAreaValue] = useState(
        'I have extensive experience in software development and team leadership. I am passionate about creating user-friendly applications and improving development processes.'
      )
      const [selectValue, setSelectValue] = useState<Key | null>('engineering')
      const [pickerSelection, setPickerSelection] = useState<
        typeof countryOptions
      >([
        countryOptions[0], // United States
        countryOptions[2], // United Kingdom
        countryOptions[3] // Germany
      ])
      const [tagsPickerSelection, setTagsPickerSelection] = useState<
        typeof departmentOptions
      >([
        departmentOptions[0], // Engineering
        departmentOptions[1] // Marketing
      ])
      const [dateRange, setDateRange] = useState<RangeValue<DateValue> | null>({
        start: parseDate('2024-09-01'),
        end: parseDate('2024-09-30')
      })
      const [selectedRangeId, setSelectedRangeId] =
        useState<StandardRangeId>('last-7-days')
      const [datePickerValue, setDatePickerValue] = useState<DateValue | null>(
        parseDate('2024-10-15')
      )

      return (
        <div className="space-y-8 max-w-7xl">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {/* TextField - TextArea with default value */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">TextField (TextArea)</h3>
              <TextField
                label="Bio"
                placeholder="Enter your bio..."
                value={textAreaValue}
                onChange={setTextAreaValue}
                textArea={true}
                labelPosition={args.labelPosition || 'top-left'}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                isInvalid={args.isInvalid || false}
                size={args.size}
              />
            </div>

            {/* TextField with default value */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">TextField</h3>
              <TextField
                label="Full Name"
                placeholder="Enter your full name"
                value={textValue}
                onChange={setTextValue}
                labelPosition={args.labelPosition || 'top-left'}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                isInvalid={args.isInvalid || false}
                size={args.size}
              />
            </div>

            {/* BasicSelect with default value */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicSelect</h3>
              <BasicSelect
                label="Department"
                selectedKey={selectValue}
                onSelectionChange={setSelectValue}
                items={departmentOptions}
                labelPosition={args.labelPosition || 'top-left'}
                size={args.size}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                isClearable={true}
                isInvalid={args.isInvalid || false}
              >
                {item => <SelectItem key={item.id}>{item.name}</SelectItem>}
              </BasicSelect>
            </div>

            {/* BasicPicker with default selection */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicPicker</h3>
              <BasicPicker
                label="Countries"
                options={countryOptions}
                optionKey="id"
                optionLabel="name"
                onChange={setPickerSelection}
                placeholder="Search countries..."
                selectedIds={pickerSelection.map(item => item.id)}
                labelPosition={args.labelPosition || 'top-left'}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                isInvalid={args.isInvalid || false}
                isClearable={true}
                size={args.size}
              />
            </div>

            {/* BasicPicker - Tags Mode with default selection */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicPicker (Tags)</h3>
              <BasicPicker
                label="Departments"
                options={departmentOptions}
                optionKey="id"
                optionLabel="name"
                onChange={setTagsPickerSelection}
                placeholder="Search departments..."
                selectedIds={tagsPickerSelection.map(item => item.id)}
                triggerLabelMode="tags"
                labelPosition={args.labelPosition || 'top-left'}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                isInvalid={args.isInvalid || false}
                isClearable={true}
                size={args.size}
              />
            </div>

            {/* BasicDateRangePicker - Custom Range Selected */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">Custom Range Selected</h3>
              <BasicDateRangePicker
                label="Custom Date Range"
                buttonAriaLabel="Select custom date range"
                value={dateRange}
                onChange={setDateRange}
                ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
                rangeId={'custom' as StandardRangeId}
                onSelectedRangeChange={range => setSelectedRangeId(range.id)}
                labelPosition={args.labelPosition || 'top-left'}
                size={getCompatibleSize(args.size || 'md')}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                showClearButton={true}
              />
            </div>

            {/* BasicDateRangePicker - Standard Range Selected */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">Standard Range Selected</h3>
              <BasicDateRangePicker
                label="Standard Date Range"
                buttonAriaLabel="Select standard date range"
                value={{
                  start: parseDate('2024-09-25'),
                  end: parseDate('2024-10-02')
                }}
                onChange={() => {}} // Static for demo
                ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
                rangeId={selectedRangeId}
                onSelectedRangeChange={range => setSelectedRangeId(range.id)}
                labelPosition={args.labelPosition || 'top-left'}
                size={getCompatibleSize(args.size || 'md')}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                showClearButton={true}
              />
            </div>

            {/* BasicDateRangePicker - No Preset Ranges */}
            <div className="space-y-4 col-span-2">
              <h3 className="text-sm font-medium ">No Preset Ranges</h3>
              <BasicDateRangePicker
                label="Simple Date Range"
                buttonAriaLabel="Select date range"
                value={{
                  start: parseDate('2024-08-01'),
                  end: parseDate('2024-08-31')
                }}
                onChange={() => {}} // Static for demo
                labelPosition={args.labelPosition || 'top-left'}
                size={getCompatibleSize(args.size || 'md')}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                showClearButton={true}
                className="w-fit"
              />
            </div>

            {/* Switch with default value */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">Switch</h3>
              <Switch
                isSelected={switchValue}
                onChange={setSwitchValue}
                label="Enable notifications"
                labelPosition={args.labelPosition}
                description="Receive email updates and alerts"
                errorMessage={
                  args.isInvalid
                    ? 'Please enable notifications to continue'
                    : undefined
                }
                isInvalid={args.isInvalid || false}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                size={getCompatibleSize(args.size || 'md')}
              />
            </div>

            {/* BasicCheckbox with default value */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicCheckbox</h3>
              <BasicCheckbox
                isSelected={checkboxValue}
                onChange={setCheckboxValue}
                label="Terms & Conditions"
                labelPosition={
                  args.labelPosition === 'inline-before' ? 'before' : 'after'
                }
                description="Accept terms and conditions"
                errorMessage={
                  args.isInvalid
                    ? 'You must accept the terms to continue'
                    : undefined
                }
                isInvalid={args.isInvalid || false}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                size={args.size}
              />
            </div>

            {/* BasicCheckboxGroup with default values */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicCheckboxGroup</h3>
              <BasicCheckboxGroup
                value={checkboxGroupValue}
                onChange={setCheckboxGroupValue}
                label="Preferences"
                labelPosition={args.labelPosition}
                isDisabled={args.isDisabled || false}
                size={args.size}
              >
                <BasicCheckbox value="option1">
                  Email notifications
                </BasicCheckbox>
                <BasicCheckbox value="option2">SMS notifications</BasicCheckbox>
                <BasicCheckbox value="option3">
                  Push notifications
                </BasicCheckbox>
                <BasicCheckbox value="option4">Weekly digest</BasicCheckbox>
              </BasicCheckboxGroup>
            </div>

            {/* BasicDatePicker with default value */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicDatePicker</h3>
              <BasicDatePicker
                label="Appointment Date"
                value={datePickerValue}
                onChange={setDatePickerValue}
                description="Selected appointment date"
                labelPosition={args.labelPosition}
                isHighlighted={args.isHighlighted || false}
                isDisabled={args.isDisabled || false}
                isInvalid={args.isInvalid || false}
                showClearButton={true}
                size={args.size}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col justify-end space-y-4">
              <h3 className="text-sm font-medium ">Button</h3>
              <div className="flex gap-3 flex-wrap">
                <Button isDisabled={args.isDisabled || false} size={args.size}>
                  Update Information
                </Button>
                <Button
                  variant="secondary"
                  isDisabled={args.isDisabled || false}
                  size={args.size}
                >
                  Cancel Changes
                </Button>
                <Button
                  variant="ghost"
                  size={args.size}
                  isDisabled={args.isDisabled || false}
                >
                  Preview
                </Button>
              </div>
            </div>
          </div>
        </div>
      )
    }

    return <FormControlsWithDefaults />
  },
  args: {
    isHighlighted: false,
    isDisabled: false,
    isInvalid: false,
    labelPosition: 'top-left'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls including all three BasicDateRangePicker variants with realistic default values pre-filled to show how they appear with existing data.'
      }
    }
  }
}

/**
 * All form controls in disabled state with default values pre-filled
 */
export const DisabledWithDefaultValuesSupplied: Story = {
  render: args => {
    const FormControlsWithDefaultsDisabled = () => {
      const [textValue, setTextValue] = useState('John Doe')
      const [switchValue, setSwitchValue] = useState(true)
      const [checkboxValue, setCheckboxValue] = useState(true)
      const [checkboxGroupValue, setCheckboxGroupValue] = useState<string[]>([
        'option1',
        'option3'
      ])
      const [textAreaValue, setTextAreaValue] = useState(
        'I have extensive experience in software development and team leadership. I am passionate about creating user-friendly applications and improving development processes.'
      )
      const [selectValue, setSelectValue] = useState<Key | null>('engineering')
      const [pickerSelection, setPickerSelection] = useState<
        typeof countryOptions
      >([
        countryOptions[0], // United States
        countryOptions[2], // United Kingdom
        countryOptions[3] // Germany
      ])
      const [tagsPickerSelection, setTagsPickerSelection] = useState<
        typeof departmentOptions
      >([
        departmentOptions[0], // Engineering
        departmentOptions[1] // Marketing
      ])
      const [dateRange, setDateRange] = useState<RangeValue<DateValue> | null>({
        start: parseDate('2024-09-01'),
        end: parseDate('2024-09-30')
      })
      const [selectedRangeId, setSelectedRangeId] =
        useState<StandardRangeId>('last-7-days')
      const [datePickerValue, setDatePickerValue] = useState<DateValue | null>(
        parseDate('2024-10-15')
      )

      return (
        <div className="space-y-8 max-w-7xl">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {/* TextField - TextArea with default value - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">TextField (TextArea)</h3>
              <TextField
                label="Bio"
                placeholder="Enter your bio..."
                value={textAreaValue}
                onChange={setTextAreaValue}
                textArea={true}
                labelPosition={args.labelPosition || 'top-left'}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                isInvalid={args.isInvalid || false}
                size={args.size}
              />
            </div>

            {/* TextField with default value - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">TextField</h3>
              <TextField
                label="Full Name"
                placeholder="Enter your full name"
                value={textValue}
                onChange={setTextValue}
                labelPosition={args.labelPosition || 'top-left'}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                isInvalid={args.isInvalid || false}
                size={args.size}
              />
            </div>

            {/* BasicSelect with default value - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicSelect</h3>
              <BasicSelect
                label="Department"
                selectedKey={selectValue}
                onSelectionChange={setSelectValue}
                items={departmentOptions}
                labelPosition={args.labelPosition || 'top-left'}
                size={args.size}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                isClearable={true}
                isInvalid={args.isInvalid}
              >
                {item => <SelectItem key={item.id}>{item.name}</SelectItem>}
              </BasicSelect>
            </div>

            {/* BasicPicker with default selection - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicPicker</h3>
              <BasicPicker
                label="Countries"
                options={countryOptions}
                optionKey="id"
                optionLabel="name"
                onChange={setPickerSelection}
                placeholder="Search countries..."
                selectedIds={pickerSelection.map(item => item.id)}
                labelPosition={args.labelPosition || 'top-left'}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                isInvalid={args.isInvalid || false}
                isClearable={true}
                size={args.size}
              />
            </div>

            {/* BasicPicker - Tags Mode with default selection - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicPicker (Tags)</h3>
              <BasicPicker
                label="Departments"
                options={departmentOptions}
                optionKey="id"
                optionLabel="name"
                onChange={setTagsPickerSelection}
                placeholder="Search departments..."
                selectedIds={tagsPickerSelection.map(item => item.id)}
                triggerLabelMode="tags"
                labelPosition={args.labelPosition || 'top-left'}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                isInvalid={args.isInvalid || false}
                isClearable={true}
                size={args.size}
              />
            </div>

            {/* BasicDateRangePicker - Custom Range Selected - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">Custom Range Selected</h3>
              <BasicDateRangePicker
                label="Custom Date Range"
                buttonAriaLabel="Select custom date range"
                value={dateRange}
                onChange={setDateRange}
                ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
                rangeId={'custom' as StandardRangeId}
                onSelectedRangeChange={range => setSelectedRangeId(range.id)}
                labelPosition={args.labelPosition || 'top-left'}
                size={getCompatibleSize(args.size || 'md')}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                showClearButton={true}
              />
            </div>

            {/* BasicDateRangePicker - Standard Range Selected - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">Standard Range Selected</h3>
              <BasicDateRangePicker
                label="Standard Date Range"
                buttonAriaLabel="Select standard date range"
                value={{
                  start: parseDate('2024-09-25'),
                  end: parseDate('2024-10-02')
                }}
                onChange={() => {}} // Static for demo
                ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
                rangeId={selectedRangeId}
                onSelectedRangeChange={range => setSelectedRangeId(range.id)}
                labelPosition={args.labelPosition || 'top-left'}
                size={getCompatibleSize(args.size || 'md')}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                showClearButton={true}
              />
            </div>

            {/* BasicDateRangePicker - No Preset Ranges - disabled */}
            <div className="space-y-4 col-span-2">
              <h3 className="text-sm font-medium ">No Preset Ranges</h3>
              <BasicDateRangePicker
                label="Simple Date Range"
                buttonAriaLabel="Select date range"
                value={{
                  start: parseDate('2024-08-01'),
                  end: parseDate('2024-08-31')
                }}
                onChange={() => {}} // Static for demo
                labelPosition={args.labelPosition || 'top-left'}
                size={getCompatibleSize(args.size || 'md')}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                showClearButton={true}
                className="w-fit"
              />
            </div>

            {/* Switch with default value - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">Switch</h3>
              <Switch
                isSelected={switchValue}
                onChange={setSwitchValue}
                label="Enable notifications"
                labelPosition={args.labelPosition}
                description="Receive email updates and alerts"
                errorMessage={
                  args.isInvalid
                    ? 'Please enable notifications to continue'
                    : undefined
                }
                isInvalid={args.isInvalid || false}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                size={args.size}
              />
            </div>

            {/* BasicCheckbox with default value - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicCheckbox</h3>
              <BasicCheckbox
                isSelected={checkboxValue}
                onChange={setCheckboxValue}
                label="Terms & Conditions"
                labelPosition={
                  args.labelPosition === 'inline-before' ? 'before' : 'after'
                }
                description="Accept terms and conditions"
                errorMessage={
                  args.isInvalid
                    ? 'You must accept the terms to continue'
                    : undefined
                }
                isInvalid={args.isInvalid || false}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                size={args.size}
              />
            </div>

            {/* BasicCheckboxGroup with default values - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicCheckboxGroup</h3>
              <BasicCheckboxGroup
                value={checkboxGroupValue}
                onChange={setCheckboxGroupValue}
                label="Preferences"
                isDisabled={true}
                labelPosition={args.labelPosition}
                size={args.size}
              >
                <BasicCheckbox value="option1">
                  Email notifications
                </BasicCheckbox>
                <BasicCheckbox value="option2">SMS notifications</BasicCheckbox>
                <BasicCheckbox value="option3">
                  Push notifications
                </BasicCheckbox>
                <BasicCheckbox value="option4">Weekly digest</BasicCheckbox>
              </BasicCheckboxGroup>
            </div>

            {/* BasicDatePicker with default value - disabled */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium ">BasicDatePicker</h3>
              <BasicDatePicker
                label="Appointment Date"
                value={datePickerValue}
                onChange={setDatePickerValue}
                description="Selected appointment date"
                labelPosition={args.labelPosition}
                isHighlighted={args.isHighlighted || false}
                isDisabled={true}
                isInvalid={args.isInvalid || false}
                showClearButton={true}
                size={args.size}
              />
            </div>

            {/* Action Buttons - disabled */}
            <div className="flex flex-col justify-end space-y-4">
              <h3 className="text-sm font-medium ">Button</h3>
              <div className="flex gap-3 flex-wrap">
                <Button isDisabled={true} size={args.size}>
                  Update Information
                </Button>
                <Button variant="secondary" isDisabled={true} size={args.size}>
                  Cancel Changes
                </Button>
                <Button variant="ghost" size={args.size} isDisabled={true}>
                  Preview
                </Button>
              </div>
            </div>
          </div>
        </div>
      )
    }

    return <FormControlsWithDefaultsDisabled />
  },
  args: {
    isHighlighted: false,
    isDisabled: true,
    isInvalid: false,
    labelPosition: 'top-left'
  },
  parameters: {
    docs: {
      description: {
        story:
          'All form controls including all three BasicDateRangePicker variants with realistic default values pre-filled but in disabled state to show how they appear with existing data that cannot be modified.'
      }
    }
  }
}

/**
 * Comprehensive form layout example
 */
export const FormLayoutExample: Story = {
  render: args => {
    const [formData, setFormData] = useState({
      firstName: '',
      lastName: '',
      email: '',
      department: null as Key | null,
      countries: [] as typeof countryOptions,
      skills: [] as typeof departmentOptions,
      reportingPeriod: null as RangeValue<DateValue> | null,
      appointmentDate: null as DateValue | null,
      notes: '',
      enableNotifications: false,
      acceptTerms: false,
      preferences: [] as string[]
    })

    const [showErrors, setShowErrors] = useState(false)

    const getErrorMessage = (field: string): string => {
      if (!showErrors) return ''

      switch (field) {
        case 'firstName':
          return formData.firstName.trim() === ''
            ? 'First name is required'
            : ''
        case 'lastName':
          return formData.lastName.trim() === '' ? 'Last name is required' : ''
        case 'email':
          if (formData.email.trim() === '') return 'Email address is required'
          if (!/\S+@\S+\.\S+/.test(formData.email))
            return 'Please enter a valid email address'
          return ''
        case 'department':
          return formData.department === null
            ? 'Please select a department'
            : ''
        case 'countries':
          return formData.countries.length === 0
            ? 'Please select at least one country'
            : ''
        case 'skills':
          return formData.skills.length === 0
            ? 'Please add at least one skill'
            : ''
        case 'reportingPeriod':
          return formData.reportingPeriod === null
            ? 'Please select a reporting period'
            : ''
        case 'appointmentDate':
          return formData.appointmentDate === null
            ? 'Please select an appointment date'
            : ''
        case 'notes':
          return formData.notes.trim() === ''
            ? 'Additional notes are required'
            : ''
        case 'acceptTerms':
          return !formData.acceptTerms
            ? 'You must accept the terms and conditions'
            : ''
        case 'enableNotifications':
          return !formData.enableNotifications
            ? 'Please enable notifications to continue'
            : ''
        case 'preferences':
          return formData.preferences.length === 0
            ? 'Please select at least one communication preference'
            : ''
        default:
          return ''
      }
    }

    const isFieldInvalid = (field: string): boolean => {
      return showErrors && getErrorMessage(field) !== ''
    }

    const handleSaveEmployee = () => {
      setShowErrors(true)
    }

    return (
      <div className="max-w-2xl mx-auto space-y-6 p-6 rounded-lg border">
        <div>
          <h2 className="text-xl font-semibold mb-1">
            Employee Information Form
          </h2>
          <p className=" text-sm">Please fill out all required fields</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField
            label="First Name *"
            value={formData.firstName}
            onChange={value =>
              setFormData(prev => ({ ...prev, firstName: value }))
            }
            placeholder="Enter first name"
            isRequired
            isInvalid={isFieldInvalid('firstName')}
            errorMessage={getErrorMessage('firstName')}
            size={args.size}
          />
          <TextField
            label="Last Name *"
            value={formData.lastName}
            onChange={value =>
              setFormData(prev => ({ ...prev, lastName: value }))
            }
            placeholder="Enter last name"
            isRequired
            isInvalid={isFieldInvalid('lastName')}
            errorMessage={getErrorMessage('lastName')}
            size={args.size}
          />
        </div>

        <TextField
          label="Email Address *"
          type="email"
          value={formData.email}
          onChange={value => setFormData(prev => ({ ...prev, email: value }))}
          placeholder="Enter email address"
          isRequired
          isInvalid={isFieldInvalid('email')}
          errorMessage={getErrorMessage('email')}
          size={args.size}
        />

        <BasicSelect
          label="Department *"
          selectedKey={formData.department}
          onSelectionChange={value =>
            setFormData(prev => ({ ...prev, department: value }))
          }
          items={departmentOptions}
          placeholder="Select department"
          isRequired
          isInvalid={isFieldInvalid('department')}
          errorMessage={getErrorMessage('department')}
          size={args.size}
        >
          {item => <SelectItem key={item.id}>{item.name}</SelectItem>}
        </BasicSelect>

        <BasicPicker
          label="Countries of Operation"
          options={countryOptions}
          optionKey="id"
          optionLabel="name"
          onChange={selection =>
            setFormData(prev => ({ ...prev, countries: selection }))
          }
          placeholder="Search and select countries..."
          description="Select all countries where you will be working"
          isInvalid={isFieldInvalid('countries')}
          errorMessage={getErrorMessage('countries')}
          size={args.size}
        />

        <BasicPicker
          label="Skills & Expertise"
          options={departmentOptions}
          optionKey="id"
          optionLabel="name"
          onChange={selection =>
            setFormData(prev => ({ ...prev, skills: selection }))
          }
          placeholder="Add your skills..."
          triggerLabelMode="tags"
          description="Add your skills and areas of expertise (tags mode)"
          isInvalid={isFieldInvalid('skills')}
          errorMessage={getErrorMessage('skills')}
          size={args.size}
        />

        <BasicDateRangePicker
          label="Reporting Period *"
          buttonAriaLabel="Select reporting period"
          value={formData.reportingPeriod}
          onChange={(range: RangeValue<DateValue> | null) =>
            setFormData(prev => ({ ...prev, reportingPeriod: range }))
          }
          ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
          description="Choose the period for your reports"
          isInvalid={isFieldInvalid('reportingPeriod')}
          errorMessage={getErrorMessage('reportingPeriod')}
          size={getCompatibleSize(args.size || 'md')}
        />

        <BasicDatePicker
          label="Appointment Date *"
          value={formData.appointmentDate}
          onChange={(date: DateValue | null) =>
            setFormData(prev => ({ ...prev, appointmentDate: date }))
          }
          description="Select your preferred appointment date"
          isInvalid={isFieldInvalid('appointmentDate')}
          errorMessage={getErrorMessage('appointmentDate')}
          size={args.size}
        />

        <TextField
          label="Additional Notes"
          textArea
          value={formData.notes}
          onChange={value => setFormData(prev => ({ ...prev, notes: value }))}
          placeholder="Enter any additional notes..."
          resize="y"
          isInvalid={isFieldInvalid('notes')}
          errorMessage={getErrorMessage('notes')}
          size={args.size}
        />

        <Switch
          isSelected={formData.enableNotifications}
          onChange={value =>
            setFormData(prev => ({ ...prev, enableNotifications: value }))
          }
          label="Enable email notifications *"
          labelPosition={args.labelPosition}
          description="Receive updates about your account and system changes"
          isInvalid={isFieldInvalid('enableNotifications')}
          errorMessage={getErrorMessage('enableNotifications')}
          size={args.size}
        />

        <BasicCheckbox
          isSelected={formData.acceptTerms}
          onChange={value =>
            setFormData(prev => ({ ...prev, acceptTerms: value }))
          }
          label="I accept the Terms and Conditions *"
          labelPosition={
            args.labelPosition === 'inline-before' ? 'before' : 'after'
          }
          description="Please read and accept our terms and conditions to proceed"
          isInvalid={isFieldInvalid('acceptTerms')}
          errorMessage={getErrorMessage('acceptTerms')}
          size={args.size}
        />

        <BasicCheckboxGroup
          value={formData.preferences}
          onChange={value =>
            setFormData(prev => ({ ...prev, preferences: value }))
          }
          label="Communication Preferences *"
          labelPosition={args.labelPosition}
          description="Select how you'd like to receive updates"
          isInvalid={isFieldInvalid('preferences')}
          errorMessage={getErrorMessage('preferences')}
          size={args.size}
        >
          <BasicCheckbox value="weekly-digest">Weekly digest</BasicCheckbox>
          <BasicCheckbox value="project-updates">Project updates</BasicCheckbox>
          <BasicCheckbox value="system-alerts">System alerts</BasicCheckbox>
          <BasicCheckbox value="newsletter">Company newsletter</BasicCheckbox>
        </BasicCheckboxGroup>

        {/* Form Actions */}
        <div className="flex gap-3 pt-4 border-t">
          <Button
            variant="default"
            size={args.size}
            onPress={handleSaveEmployee}
          >
            Save Employee
          </Button>
          <Button variant="secondary" size={args.size}>
            Save as Draft
          </Button>
          <Button variant="ghost" size={args.size}>
            Cancel
          </Button>
        </div>
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          'A realistic form layout example showing how all form controls work together in a cohesive design.'
      }
    }
  }
}

/**
 * Width control test - demonstrates that all form controls properly respect width overrides via className
 */
export const WidthControlTest: Story = {
  render: args => {
    const [textValue, setTextValue] = useState('John Doe')
    const [selectValue, setSelectValue] = useState<Key | null>('engineering')
    const [pickerSelection, setPickerSelection] = useState<
      typeof countryOptions
    >([countryOptions[0]])
    const [dateRange, setDateRange] = useState<RangeValue<DateValue> | null>({
      start: parseDate('2024-01-01'),
      end: parseDate('2024-01-31')
    })
    const [datePickerValue, setDatePickerValue] = useState<DateValue | null>(
      parseDate('2024-12-31')
    )

    return (
      <div className="space-y-12 max-w-7xl">
        <div>
          <h3 className="text-lg font-semibold mb-4">Width Override Tests</h3>
          <p className="text-sm text-muted-foreground mb-6">
            Each control below has a different width constraint applied via
            className to verify that width overrides work correctly.
          </p>
        </div>

        <div className="space-y-8">
          {/* Fixed Width Tests */}
          <div className="space-y-4">
            <h4 className="text-md font-medium">
              Fixed Width (w-[200px], w-[300px], w-[400px])
            </h4>

            <div className="space-y-3">
              <TextField
                label="TextField - w-[200px]"
                value={textValue}
                onChange={setTextValue}
                placeholder="200px width"
                className="w-[200px]"
                size={args.size}
              />

              <BasicSelect
                label="BasicSelect - w-[300px]"
                selectedKey={selectValue}
                onSelectionChange={setSelectValue}
                items={departmentOptions}
                placeholder="300px width"
                className="w-[300px]"
                size={args.size}
              >
                {item => <SelectItem>{item.name}</SelectItem>}
              </BasicSelect>

              <BasicPicker
                label="BasicPicker - w-[400px]"
                options={countryOptions}
                optionKey="id"
                optionLabel="name"
                selectedIds={pickerSelection.map(item => item.id)}
                onChange={setPickerSelection}
                placeholder="400px width"
                className="w-[400px]"
                size={args.size}
              />

              <BasicDateRangePicker
                label="BasicDateRangePicker - w-[300px]"
                buttonAriaLabel="Select date range"
                value={dateRange}
                onChange={setDateRange}
                ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
                className="w-[300px]"
                size={getCompatibleSize(args.size)}
              />

              <BasicDatePicker
                label="BasicDatePicker - w-[250px]"
                value={datePickerValue}
                onChange={setDatePickerValue}
                className="w-[250px]"
                size={args.size}
              />
            </div>
          </div>

          {/* Max Width Tests */}
          <div className="space-y-4">
            <h4 className="text-md font-medium">
              Max Width (max-w-xs, max-w-sm, max-w-md)
            </h4>

            <div className="space-y-3">
              <TextField
                label="TextField - max-w-xs"
                value={textValue}
                onChange={setTextValue}
                placeholder="Max width extra small"
                className="max-w-xs"
                size={args.size}
              />

              <BasicSelect
                label="BasicSelect - max-w-sm"
                selectedKey={selectValue}
                onSelectionChange={setSelectValue}
                items={departmentOptions}
                placeholder="Max width small"
                className="max-w-sm"
                size={args.size}
              >
                {item => <SelectItem>{item.name}</SelectItem>}
              </BasicSelect>

              <BasicPicker
                label="BasicPicker - max-w-md"
                options={countryOptions}
                optionKey="id"
                optionLabel="name"
                selectedIds={pickerSelection.map(item => item.id)}
                onChange={setPickerSelection}
                placeholder="Max width medium"
                className="max-w-md"
                size={args.size}
              />
            </div>
          </div>

          {/* Percentage Width Tests */}
          <div className="space-y-4">
            <h4 className="text-md font-medium">
              Percentage Width (w-1/2, w-2/3, w-3/4)
            </h4>

            <div className="space-y-3">
              <TextField
                label="TextField - w-1/2"
                value={textValue}
                onChange={setTextValue}
                placeholder="50% width"
                className="w-1/2"
                size={args.size}
              />

              <BasicSelect
                label="BasicSelect - w-2/3"
                selectedKey={selectValue}
                onSelectionChange={setSelectValue}
                items={departmentOptions}
                placeholder="66.66% width"
                className="w-2/3"
                size={args.size}
              >
                {item => <SelectItem>{item.name}</SelectItem>}
              </BasicSelect>

              <BasicPicker
                label="BasicPicker - w-3/4"
                options={countryOptions}
                optionKey="id"
                optionLabel="name"
                selectedIds={pickerSelection.map(item => item.id)}
                onChange={setPickerSelection}
                placeholder="75% width"
                className="w-3/4"
                size={args.size}
              />
            </div>
          </div>

          {/* Min Width Tests */}
          <div className="space-y-4">
            <h4 className="text-md font-medium">
              Min Width (min-w-[200px], min-w-[300px])
            </h4>

            <div className="space-y-3">
              <TextField
                label="TextField - min-w-[200px]"
                value=""
                onChange={() => {}}
                placeholder="Min 200px width"
                className="min-w-[200px]"
                size={args.size}
              />

              <BasicSelect
                label="BasicSelect - min-w-[300px]"
                selectedKey={null}
                onSelectionChange={() => {}}
                items={departmentOptions}
                placeholder="Min 300px width"
                className="min-w-[300px]"
                size={args.size}
              >
                {item => <SelectItem>{item.name}</SelectItem>}
              </BasicSelect>
            </div>
          </div>
        </div>
      </div>
    )
  },
  args: {
    size: 'md'
  },
  parameters: {
    docs: {
      description: {
        story:
          'Demonstrates that all form controls properly respect width constraints applied via className prop. Tests fixed widths (w-[200px]), max widths (max-w-sm), percentage widths (w-1/2), and min widths (min-w-[200px]). This story helps verify that wrapper divs or other structural elements do not interfere with width control (see AI-11531).'
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FormContainer / FormRow / FormContext
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Adaptive helpers — each reads isReadOnly + readOnlyMode from FormContext and
 * swaps its own rendering without any prop-threading from the parent form.
 *
 * 'static'      → renders as a plain-text DisplayFormField (no input chrome)
 * 'interactive' → renders as a native read-only control (focusable, selectable text)
 * not read-only → normal editable control
 */
function AdaptiveTextField({
  label,
  value,
  onChange,
  description,
  type = 'text',
  textArea = false
}: {
  label: string
  value: string
  onChange: (v: string) => void
  description?: string
  type?: 'text' | 'email' | 'password'
  textArea?: boolean
}) {
  const ctx = useFormContext()

  if (ctx?.isReadOnly && ctx?.readOnlyMode === 'static') {
    return (
      <DisplayFormField
        label={label}
        value={value}
        obscured={type === 'password'}
        textArea={textArea}
      />
    )
  }

  return (
    <TextField
      label={label}
      value={value}
      onChange={onChange}
      description={description}
      type={type}
      textArea={textArea}
      isReadOnly={ctx?.isReadOnly && ctx?.readOnlyMode === 'interactive'}
    />
  )
}

function AdaptiveSelect({
  label,
  selectedKey,
  displayValue,
  onSelectionChange,
  description,
  children
}: {
  label: string
  selectedKey: string | null
  displayValue?: string
  onSelectionChange: (key: string) => void
  description?: string
  children: React.ReactNode
}) {
  const ctx = useFormContext()

  if (ctx?.isReadOnly && ctx?.readOnlyMode === 'static') {
    return (
      <DisplayFormField label={label} value={displayValue ?? selectedKey} />
    )
  }

  return (
    <BasicSelect
      label={label}
      selectedKey={selectedKey}
      onSelectionChange={key => onSelectionChange(String(key))}
      description={description}
      isDisabled={
        ctx?.isDisabled ||
        (ctx?.isReadOnly && ctx?.readOnlyMode === 'interactive')
      }
    >
      {children}
    </BasicSelect>
  )
}

function AdaptivePicker({
  label,
  options,
  selectedValues,
  onChange,
  description
}: {
  label: string
  options: typeof countryOptions
  selectedValues: typeof countryOptions
  onChange: (v: typeof countryOptions) => void
  description?: string
}) {
  const ctx = useFormContext()

  if (ctx?.isReadOnly && ctx?.readOnlyMode === 'static') {
    const display =
      selectedValues.length > 0
        ? selectedValues.map(v => v.name).join(', ')
        : '\u2014'
    return <DisplayFormField label={label} value={display} />
  }

  return (
    <BasicPicker
      label={label}
      options={options}
      optionKey="id"
      optionLabel="name"
      selectedIds={selectedValues.map(v => v.id)}
      onChange={onChange}
      description={description}
      isDisabled={
        ctx?.isDisabled ||
        (ctx?.isReadOnly && ctx?.readOnlyMode === 'interactive')
      }
    />
  )
}

function AdaptiveDatePicker({
  label,
  value,
  onChange,
  description
}: {
  label: string
  value: DateValue | null
  onChange: (v: DateValue | null) => void
  description?: string
}) {
  const ctx = useFormContext()

  if (ctx?.isReadOnly && ctx?.readOnlyMode === 'static') {
    return (
      <DisplayFormField
        label={label}
        value={value ? value.toString() : '\u2014'}
      />
    )
  }

  return (
    <BasicDatePicker
      label={label}
      value={value}
      onChange={onChange}
      description={description}
      isReadOnly={ctx?.isReadOnly && ctx?.readOnlyMode === 'interactive'}
    />
  )
}

function AdaptiveDateRangePicker({
  label,
  value,
  onChange,
  description
}: {
  label: string
  value: RangeValue<DateValue> | null
  onChange: (v: RangeValue<DateValue> | null) => void
  description?: string
}) {
  const ctx = useFormContext()

  if (ctx?.isReadOnly && ctx?.readOnlyMode === 'static') {
    const display = value
      ? `${value.start.toString()} \u2192 ${value.end.toString()}`
      : '\u2014'
    return <DisplayFormField label={label} value={display} />
  }

  return (
    <BasicDateRangePicker
      label={label}
      buttonAriaLabel={`Select ${label}`}
      value={value}
      onChange={onChange}
      ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
      description={description}
      isDisabled={
        ctx?.isDisabled ||
        (ctx?.isReadOnly && ctx?.readOnlyMode === 'interactive')
      }
    />
  )
}

// ─────────────────────────────────────────────────────────────────────────────

/**
 * FormContainer automatically pushes isDisabled, isLoading, and isReadOnly
 * down to all nested controls via React context — no prop-threading required.
 *
 * This story shows three states side-by-side using every control type that
 * natively consumes FormContext: TextField, BasicSelect, BasicPicker,
 * BasicDatePicker, BasicDateRangePicker, Switch, BasicCheckbox, and
 * BasicCheckboxGroup.
 */
export const FormContainerContextBasics: Story = {
  render: () => {
    const [name, setName] = useState('Jane Smith')
    const [email, setEmail] = useState('jane@example.com')
    const [password, setPassword] = useState('s3cr3t-p@ssw0rd')
    const [notes, setNotes] = useState(
      'Joined in 2023. Works remotely from London.\nPrefers async communication.'
    )
    const [dept, setDept] = useState<Key | null>('engineering')
    const [skills, setSkills] = useState<typeof departmentOptions>([
      departmentOptions[0]
    ])
    const [startDate, setStartDate] = useState<DateValue | null>(
      parseDate('2024-06-15')
    )
    const [range, setRange] = useState<RangeValue<DateValue> | null>({
      start: parseDate('2024-01-01'),
      end: parseDate('2024-03-31')
    })
    const [notify, setNotify] = useState(true)
    const [terms, setTerms] = useState(false)
    const [prefs, setPrefs] = useState<string[]>(['email'])

    const fields = (
      <>
        <FormRow>
          <TextField label="Full Name" value={name} onChange={setName} />
          <TextField label="Email" value={email} onChange={setEmail} />
        </FormRow>
        <FormRow>
          <TextField
            label="Password"
            value={password}
            onChange={setPassword}
            type="password"
            description="Must be at least 12 characters"
          />
        </FormRow>
        <FormRow>
          <TextField
            label="Notes"
            value={notes}
            onChange={setNotes}
            textArea
            description="Free-form notes about this user"
          />
        </FormRow>
        <FormRow>
          <BasicSelect
            label="Department"
            selectedKey={dept}
            onSelectionChange={setDept}
            items={departmentOptions}
            placeholder="Select department"
          >
            {(item: (typeof departmentOptions)[number]) => (
              <SelectItem key={item.id} id={item.id}>
                {item.name}
              </SelectItem>
            )}
          </BasicSelect>
          <BasicPicker
            label="Skills"
            options={departmentOptions}
            optionKey="id"
            optionLabel="name"
            selectedIds={skills.map(s => s.id)}
            onChange={setSkills}
            placeholder="Add skills\u2026"
          />
        </FormRow>
        <FormRow>
          <BasicDatePicker
            label="Start Date"
            value={startDate}
            onChange={setStartDate}
          />
          <BasicDateRangePicker
            label="Reporting Period"
            buttonAriaLabel="Select reporting period"
            value={range}
            onChange={setRange}
            ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
          />
        </FormRow>
        <FormRow>
          <Switch
            label="Email notifications"
            isSelected={notify}
            onChange={setNotify}
            description="Receive account and system updates"
          />
          <BasicCheckbox
            label="Accept Terms"
            isSelected={terms}
            onChange={setTerms}
            description="Read and accept our terms to proceed"
          />
        </FormRow>
        <FormRow>
          <BasicCheckboxGroup
            label="Communication channels"
            value={prefs}
            onChange={setPrefs}
            description="Choose how you want to hear from us"
          >
            <BasicCheckbox value="email" label="Email" />
            <BasicCheckbox value="sms" label="SMS" />
            <BasicCheckbox value="push" label="Push notifications" />
          </BasicCheckboxGroup>
        </FormRow>
      </>
    )

    return (
      <div className="space-y-10">
        <div>
          <h3 className="text-sm font-semibold mb-1">Editable (default)</h3>
          <p className="text-xs text-muted-foreground mb-3">
            No state props on individual controls \u2014{' '}
            <code>FormContainer</code> is the single source of truth.
          </p>
          <FormContainer>{fields}</FormContainer>
        </div>

        <div>
          <h3 className="text-sm font-semibold mb-1">isDisabled via context</h3>
          <p className="text-xs text-muted-foreground mb-3">
            Set <code>isDisabled</code> once on <code>FormContainer</code> and
            every control \u2014 TextField, BasicSelect, BasicPicker,
            BasicDatePicker, BasicDateRangePicker, Switch, BasicCheckbox,
            BasicCheckboxGroup \u2014 inherits it automatically.
          </p>
          <FormContainer isDisabled>{fields}</FormContainer>
        </div>

        <div>
          <h3 className="text-sm font-semibold mb-1">isLoading via context</h3>
          <p className="text-xs text-muted-foreground mb-3">
            Set <code>isLoading</code> once on <code>FormContainer</code> to
            show skeleton loaders in all supported controls while data is being
            fetched.
          </p>
          <FormContainer isLoading>{fields}</FormContainer>
        </div>
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          'FormContainer pushes isDisabled and isLoading to every nested control via React context. All control types that natively consume FormContext are shown \u2014 TextField, BasicSelect, BasicPicker, BasicDatePicker, BasicDateRangePicker, Switch, BasicCheckbox, BasicCheckboxGroup \u2014 so you can verify consistent behaviour across the full set.'
      }
    }
  }
}

/**
 * Per-control isLoading override: each control exposes its own isLoading prop
 * (or isFormLoading for BasicPicker which already uses isLoading for async
 * option fetching) so you can keep most of the form interactive while only
 * specific fields show a skeleton — e.g. when fetching a default value for a
 * single field asynchronously.
 */
export const PerControlIsLoading: Story = {
  render: () => {
    const [name, setName] = useState('Jane Smith')
    const [email, setEmail] = useState('jane@example.com')
    const [dept, setDept] = useState<Key | null>('engineering')
    const [skills, setSkills] = useState<typeof departmentOptions>([
      departmentOptions[0]
    ])
    const [startDate, setStartDate] = useState<DateValue | null>(
      parseDate('2024-06-15')
    )
    const [range, setRange] = useState<RangeValue<DateValue> | null>({
      start: parseDate('2024-01-01'),
      end: parseDate('2024-03-31')
    })
    const [notify, setNotify] = useState(true)
    const [terms, setTerms] = useState(false)
    const [prefs, setPrefs] = useState<string[]>(['email'])

    return (
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs text-muted-foreground mb-4">
          Each control below has <code>isLoading</code> (or{' '}
          <code>isFormLoading</code> for BasicPicker) set directly on the
          control — independent of <code>FormContainer</code>. The rest of the
          form stays fully interactive.
        </p>
        <FormContainer>
          <FormRow>
            {/* Normal — editable */}
            <TextField
              label="Full Name (editable)"
              value={name}
              onChange={setName}
            />
            {/* isLoading on an individual TextField */}
            <TextField
              label="Email (loading)"
              value={email}
              onChange={setEmail}
              isLoading
            />
          </FormRow>
          <FormRow>
            {/* isLoading on a textArea TextField */}
            <TextField
              label="Notes (loading, textArea)"
              value=""
              onChange={() => {}}
              textArea
              isLoading
            />
          </FormRow>
          <FormRow>
            {/* isLoading on BasicSelect */}
            <BasicSelect
              label="Department (loading)"
              selectedKey={dept}
              onSelectionChange={setDept}
              items={departmentOptions}
              placeholder="Select department"
              isLoading
            >
              {(item: (typeof departmentOptions)[number]) => (
                <SelectItem key={item.id} id={item.id}>
                  {item.name}
                </SelectItem>
              )}
            </BasicSelect>
            {/* isFormLoading on BasicPicker (its own isLoading is for async options) */}
            <BasicPicker
              label="Skills (loading)"
              options={departmentOptions}
              optionKey="id"
              optionLabel="name"
              selectedIds={skills.map(s => s.id)}
              onChange={setSkills}
              placeholder="Add skills…"
              isFormLoading
            />
          </FormRow>
          <FormRow>
            {/* isLoading on BasicDatePicker */}
            <BasicDatePicker
              label="Start Date (loading)"
              value={startDate}
              onChange={setStartDate}
              isLoading
            />
            {/* isLoading on BasicDateRangePicker */}
            <BasicDateRangePicker
              label="Reporting Period (loading)"
              buttonAriaLabel="Select reporting period"
              value={range}
              onChange={setRange}
              ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
              isLoading
            />
          </FormRow>
          <FormRow>
            {/* isLoading on Switch */}
            <Switch
              label="Email notifications (loading)"
              isSelected={notify}
              onChange={setNotify}
              isLoading
            />
            {/* isLoading on BasicCheckbox */}
            <BasicCheckbox
              label="Accept Terms (loading)"
              isSelected={terms}
              onChange={setTerms}
              isLoading
            />
          </FormRow>
          <FormRow>
            {/* Normal group — no loading */}
            <BasicCheckboxGroup
              label="Communication channels (normal)"
              value={prefs}
              onChange={setPrefs}
            >
              <BasicCheckbox value="email" label="Email" />
              <BasicCheckbox value="sms" label="SMS" />
              <BasicCheckbox value="push" label="Push notifications" />
            </BasicCheckboxGroup>
          </FormRow>
        </FormContainer>
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          "Per-control isLoading override: isLoading (or isFormLoading for BasicPicker) is set directly on each control independently of FormContainer. This lets you show a skeleton for a single field while the rest of the form stays interactive — useful when only one field's value is being fetched asynchronously. Note that BasicCheckboxGroup does not yet support isLoading (checkboxes inside it do)."
      }
    }
  }
}

/**
 * Static read-only mode renders every field as a plain DisplayFormField —
 * no input chrome, completely non-interactive. Ideal for detail/summary drawers.
 *
 * Controls that natively read isReadOnly from context (TextField, BasicDatePicker)
 * handle the swap themselves. For controls without native read-only support
 * (BasicSelect, BasicPicker, BasicDateRangePicker) the Adaptive* wrappers
 * demonstrate the recommended useFormContext() pattern.
 *
 * Switch, BasicCheckbox, BasicCheckboxGroup natively inherit isDisabled from
 * context which is the closest equivalent for boolean toggles.
 */
export const FormContainerStaticReadOnly: Story = {
  render: () => {
    const [name] = useState('Jane Smith')
    const [email] = useState('jane@example.com')
    const [phone] = useState('+1 (555) 234-5678')
    const [password] = useState('s3cr3t-p@ssw0rd')
    const [notes] = useState(
      'Joined in 2023. Works remotely from London.\nPrefers async communication.'
    )
    const [dept] = useState('engineering')
    const [country] = useState('US')
    const [skills] = useState<typeof departmentOptions>([
      departmentOptions[0],
      departmentOptions[2]
    ])
    const [startDate] = useState<DateValue | null>(parseDate('2023-03-01'))
    const [range] = useState<RangeValue<DateValue> | null>({
      start: parseDate('2024-01-01'),
      end: parseDate('2024-03-31')
    })
    const [notify] = useState(true)
    const [terms] = useState(true)
    const [prefs] = useState<string[]>(['email', 'push'])

    const deptLabel = departmentOptions.find(d => d.id === dept)?.name ?? dept
    const countryLabel =
      countryOptions.find(c => c.id === country)?.name ?? country

    const [isLoading, setIsLoading] = useState(false)

    const staticFields = (
      <>
        <FormRow>
          <AdaptiveTextField
            label="Full Name"
            value={name}
            onChange={() => {}}
          />
          <AdaptiveTextField label="Email" value={email} onChange={() => {}} />
        </FormRow>
        <FormRow>
          <AdaptiveTextField
            label="Password"
            value={password}
            onChange={() => {}}
            type="password"
            description="Must be at least 12 characters"
          />
        </FormRow>
        <FormRow>
          <AdaptiveTextField label="Phone" value={phone} onChange={() => {}} />
          <AdaptiveSelect
            label="Department"
            selectedKey={dept}
            displayValue={deptLabel}
            onSelectionChange={() => {}}
          >
            {departmentOptions.map(o => (
              <SelectItem key={o.id} id={o.id}>
                {o.name}
              </SelectItem>
            ))}
          </AdaptiveSelect>
        </FormRow>
        <FormRow>
          <AdaptiveSelect
            label="Country"
            selectedKey={country}
            displayValue={countryLabel}
            onSelectionChange={() => {}}
          >
            {countryOptions.map(o => (
              <SelectItem key={o.id} id={o.id}>
                {o.name}
              </SelectItem>
            ))}
          </AdaptiveSelect>
          <AdaptivePicker
            label="Skills"
            options={departmentOptions}
            selectedValues={skills}
            onChange={() => {}}
            description="Areas of expertise"
          />
        </FormRow>
        <FormRow>
          <AdaptiveDatePicker
            label="Start Date"
            value={startDate}
            onChange={() => {}}
          />
          <AdaptiveDateRangePicker
            label="Reporting Period"
            value={range}
            onChange={() => {}}
          />
        </FormRow>
        <FormRow>
          <Switch
            label="Email notifications"
            isSelected={notify}
            onChange={() => {}}
            description="Currently enabled"
          />
          <BasicCheckbox
            label="Accept Terms"
            isSelected={terms}
            onChange={() => {}}
            description="Agreed on sign-up"
          />
        </FormRow>
        <FormRow>
          <BasicCheckboxGroup
            label="Communication channels"
            value={prefs}
            onChange={() => {}}
          >
            <BasicCheckbox value="email" label="Email" />
            <BasicCheckbox value="sms" label="SMS" />
            <BasicCheckbox value="push" label="Push notifications" />
          </BasicCheckboxGroup>
        </FormRow>
      </>
    )

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Switch
            label="isLoading"
            isSelected={isLoading}
            onChange={setIsLoading}
          />
          <p className="text-xs text-muted-foreground">
            Toggle to simulate fetching data while in static read-only mode.
            Each field swaps to a flat text-height skeleton.
          </p>
        </div>
        <FormContainer isReadOnly readOnlyMode="static" isLoading={isLoading}>
          {staticFields}
        </FormContainer>
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          "Static read-only mode (readOnlyMode='static'): the Adaptive* wrappers call useFormContext() and swap to DisplayFormField when isReadOnly + readOnlyMode==='static'. TextField and BasicDatePicker handle this natively. Switch, BasicCheckbox and BasicCheckboxGroup inherit isDisabled from context as the closest read-only equivalent for boolean controls. Use the isLoading toggle to overlay skeleton placeholders on top of the static view — the two props are independent and can be combined freely."
      }
    }
  }
}

/**
 * Interactive read-only mode: controls stay as native inputs but refuse edits.
 * Text fields show a distinct read-only background and remain focusable so
 * users can select and copy values — useful for a view mode that can switch
 * into edit mode without a full re-render.
 */
export const FormContainerInteractiveReadOnly: Story = {
  render: () => {
    const [name] = useState('Jane Smith')
    const [email] = useState('jane@example.com')
    const [phone] = useState('+1 (555) 234-5678')
    const [password] = useState('s3cr3t-p@ssw0rd')
    const [notes] = useState(
      'Joined in 2023. Works remotely from London.\nPrefers async communication.'
    )
    const [dept] = useState('engineering')
    const [country] = useState('US')
    const [skills] = useState<typeof departmentOptions>([
      departmentOptions[0],
      departmentOptions[2]
    ])
    const [startDate] = useState<DateValue | null>(parseDate('2023-03-01'))
    const [range] = useState<RangeValue<DateValue> | null>({
      start: parseDate('2024-01-01'),
      end: parseDate('2024-03-31')
    })
    const [notify] = useState(true)
    const [terms] = useState(true)
    const [prefs] = useState<string[]>(['email', 'push'])

    const deptLabel = departmentOptions.find(d => d.id === dept)?.name ?? dept
    const countryLabel =
      countryOptions.find(c => c.id === country)?.name ?? country

    const [isLoading, setIsLoading] = useState(false)

    const interactiveFields = (
      <>
        <FormRow>
          <AdaptiveTextField
            label="Full Name"
            value={name}
            onChange={() => {}}
          />
          <AdaptiveTextField label="Email" value={email} onChange={() => {}} />
        </FormRow>
        <FormRow>
          <AdaptiveTextField
            label="Password"
            value={password}
            onChange={() => {}}
            type="password"
            description="Must be at least 12 characters"
          />
        </FormRow>
        <FormRow>
          <AdaptiveTextField
            label="Notes"
            value={notes}
            onChange={() => {}}
            textArea
            description="Free-form notes about this user"
          />
        </FormRow>
        <FormRow>
          <AdaptiveTextField label="Phone" value={phone} onChange={() => {}} />
          <AdaptiveSelect
            label="Department"
            selectedKey={dept}
            displayValue={deptLabel}
            onSelectionChange={() => {}}
          >
            {departmentOptions.map(o => (
              <SelectItem key={o.id} id={o.id}>
                {o.name}
              </SelectItem>
            ))}
          </AdaptiveSelect>
        </FormRow>
        <FormRow>
          <AdaptiveSelect
            label="Country"
            selectedKey={country}
            displayValue={countryLabel}
            onSelectionChange={() => {}}
          >
            {countryOptions.map(o => (
              <SelectItem key={o.id} id={o.id}>
                {o.name}
              </SelectItem>
            ))}
          </AdaptiveSelect>
          <AdaptivePicker
            label="Skills"
            options={departmentOptions}
            selectedValues={skills}
            onChange={() => {}}
          />
        </FormRow>
        <FormRow>
          <AdaptiveDatePicker
            label="Start Date"
            value={startDate}
            onChange={() => {}}
          />
          <AdaptiveDateRangePicker
            label="Reporting Period"
            value={range}
            onChange={() => {}}
          />
        </FormRow>
        <FormRow>
          <Switch
            label="Email notifications"
            isSelected={notify}
            onChange={() => {}}
            description="Currently enabled"
          />
          <BasicCheckbox
            label="Accept Terms"
            isSelected={terms}
            onChange={() => {}}
          />
        </FormRow>
        <FormRow>
          <BasicCheckboxGroup
            label="Communication channels"
            value={prefs}
            onChange={() => {}}
          >
            <BasicCheckbox value="email" label="Email" />
            <BasicCheckbox value="sms" label="SMS" />
            <BasicCheckbox value="push" label="Push notifications" />
          </BasicCheckboxGroup>
        </FormRow>
      </>
    )

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Switch
            label="isLoading"
            isSelected={isLoading}
            onChange={setIsLoading}
          />
          <p className="text-xs text-muted-foreground">
            Toggle to simulate fetching data while in interactive read-only
            mode. Each field swaps to a full input-height skeleton.
          </p>
        </div>
        <FormContainer
          isReadOnly
          readOnlyMode="interactive"
          isLoading={isLoading}
        >
          {interactiveFields}
        </FormContainer>
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          "Interactive read-only mode (readOnlyMode='interactive'): controls remain native inputs with isReadOnly set — users can tab to them and copy text but cannot type. TextField shows a distinct read-only background. Selects and Pickers fall back to isDisabled since HTML has no native read-only select. Switch, BasicCheckbox and BasicCheckboxGroup inherit isDisabled from context. Use the isLoading toggle to overlay skeleton placeholders on top of the interactive view — the two props are independent and can be combined freely."
      }
    }
  }
}

/**
 * Toggle between all four states in one place.
 * Every control type is present so the difference between modes
 * (edit / disabled / interactive read-only / static read-only) is immediately
 * visible across the full control set.
 */
export const FormContainerReadOnlyModeToggle: Story = {
  render: () => {
    const [mode, setMode] = useState<
      'edit' | 'disabled' | 'interactive' | 'static'
    >('edit')
    const [isLoading, setIsLoading] = useState(false)
    const [name, setName] = useState('Jane Smith')
    const [email, setEmail] = useState('jane@example.com')
    const [phone, setPhone] = useState('+1 (555) 234-5678')
    const [password, setPassword] = useState('s3cr3t-p@ssw0rd')
    const [notes, setNotes] = useState(
      'Joined in 2023. Works remotely from London.\nPrefers async communication.'
    )
    const [dept, setDept] = useState('engineering')
    const [country, setCountry] = useState('US')
    const [skills, setSkills] = useState<typeof departmentOptions>([
      departmentOptions[0]
    ])
    const [startDate, setStartDate] = useState<DateValue | null>(
      parseDate('2023-03-01')
    )
    const [range, setRange] = useState<RangeValue<DateValue> | null>({
      start: parseDate('2024-01-01'),
      end: parseDate('2024-03-31')
    })
    const [notify, setNotify] = useState(true)
    const [terms, setTerms] = useState(false)
    const [prefs, setPrefs] = useState<string[]>(['email', 'push'])

    const deptLabel = departmentOptions.find(d => d.id === dept)?.name ?? dept
    const countryLabel =
      countryOptions.find(c => c.id === country)?.name ?? country

    const isReadOnly = mode === 'interactive' || mode === 'static'
    const readOnlyMode = mode === 'static' ? 'static' : 'interactive'
    const isDisabled = mode === 'disabled'

    const MODES = [
      { id: 'edit', label: 'Edit' },
      { id: 'disabled', label: 'Disabled' },
      { id: 'interactive', label: 'Read-only (interactive)' },
      { id: 'static', label: 'Read-only (static)' }
    ] as const

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {MODES.map(m => (
            <Button
              key={m.id}
              size="sm"
              variant={mode === m.id ? 'default' : 'secondary'}
              onPress={() => setMode(m.id)}
            >
              {m.label}
            </Button>
          ))}
          <div className="ml-2 h-4 w-px bg-border" />
          <Switch
            label="isLoading"
            isSelected={isLoading}
            onChange={setIsLoading}
          />
        </div>

        <p className="text-xs text-muted-foreground">
          {mode === 'edit' && 'All controls are fully editable.'}
          {mode === 'disabled' &&
            'isDisabled is set on FormContainer — no control can be interacted with.'}
          {mode === 'interactive' &&
            'isReadOnly + readOnlyMode="interactive" — controls are focusable and text is selectable but values cannot change.'}
          {mode === 'static' &&
            'isReadOnly + readOnlyMode="static" — Adaptive wrappers swap to DisplayFormField; no input chrome at all.'}
          {isLoading &&
            ' isLoading is also active — every field shows a skeleton.'}
        </p>

        <FormContainer
          isReadOnly={isReadOnly}
          readOnlyMode={readOnlyMode}
          isDisabled={isDisabled}
          isLoading={isLoading}
        >
          <FormRow>
            <AdaptiveTextField
              label="Full Name"
              value={name}
              onChange={setName}
            />
            <AdaptiveTextField
              label="Email"
              value={email}
              onChange={setEmail}
            />
          </FormRow>
          <FormRow>
            <AdaptiveTextField
              label="Password"
              value={password}
              onChange={setPassword}
              type="password"
              description="Must be at least 12 characters"
            />
          </FormRow>
          <FormRow>
            <AdaptiveTextField
              label="Notes"
              value={notes}
              onChange={setNotes}
              textArea
              description="Free-form notes about this user"
            />
          </FormRow>
          <FormRow>
            <AdaptiveTextField
              label="Phone"
              value={phone}
              onChange={setPhone}
            />
            <AdaptiveSelect
              label="Department"
              selectedKey={dept}
              displayValue={deptLabel}
              onSelectionChange={setDept}
            >
              {departmentOptions.map(o => (
                <SelectItem key={o.id} id={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </AdaptiveSelect>
          </FormRow>
          <FormRow>
            <AdaptiveSelect
              label="Country"
              selectedKey={country}
              displayValue={countryLabel}
              onSelectionChange={setCountry}
            >
              {countryOptions.map(o => (
                <SelectItem key={o.id} id={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </AdaptiveSelect>
            <AdaptivePicker
              label="Skills"
              options={departmentOptions}
              selectedValues={skills}
              onChange={setSkills}
            />
          </FormRow>
          <FormRow>
            <AdaptiveDatePicker
              label="Start Date"
              value={startDate}
              onChange={setStartDate}
            />
            <AdaptiveDateRangePicker
              label="Reporting Period"
              value={range}
              onChange={setRange}
            />
          </FormRow>
          <FormRow>
            <Switch
              label="Email notifications"
              isSelected={notify}
              onChange={setNotify}
              description="Receive account and system updates"
            />
            <BasicCheckbox
              label="Accept Terms"
              isSelected={terms}
              onChange={setTerms}
              description="Agreed on sign-up"
            />
          </FormRow>
          <FormRow>
            <BasicCheckboxGroup
              label="Communication channels"
              value={prefs}
              onChange={setPrefs}
            >
              <BasicCheckbox value="email" label="Email" />
              <BasicCheckbox value="sms" label="SMS" />
              <BasicCheckbox value="push" label="Push notifications" />
            </BasicCheckboxGroup>
          </FormRow>
        </FormContainer>
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          'Toggle between all four modes and independently toggle isLoading to compare every combination. Edit: all controls editable. Disabled: isDisabled on FormContainer disables everything. Interactive read-only: native inputs that block editing. Static read-only: Adaptive wrappers swap to DisplayFormField. isLoading is a separate Switch that overlays skeletons regardless of mode — the skeleton height adapts (input-height for interactive, text-height for static). Only FormContainer props change; no rewiring of individual controls.'
      }
    }
  }
}

/**
 * Demonstrates how useFormContext() lets you build a completely custom
 * context-aware component that adapts to all four form states without
 * receiving any props from the parent form.
 *
 * AdaptiveNumericRange renders two TextFields in edit mode and a single
 * DisplayFormField in static read-only mode. The parent form only touches
 * FormContainer — it never passes mode props down.
 */
function AdaptiveNumericRange({
  label,
  min,
  max,
  onMinChange,
  onMaxChange
}: {
  label: string
  min: string
  max: string
  onMinChange: (v: string) => void
  onMaxChange: (v: string) => void
}) {
  const ctx = useFormContext()
  const isStatic = ctx?.isReadOnly && ctx?.readOnlyMode === 'static'
  const isInteractive = ctx?.isReadOnly && ctx?.readOnlyMode === 'interactive'
  const isDisabled = ctx?.isDisabled
  const isLoading = ctx?.isLoading

  if (isLoading) {
    return <DisplayFormField label={label} value="" isLoading />
  }

  if (isStatic) {
    return (
      <DisplayFormField
        label={label}
        value={min && max ? `${min} – ${max}` : min || max || '—'}
      />
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <TextField
          label="Min"
          value={min}
          onChange={onMinChange}
          isReadOnly={!!isInteractive}
          isDisabled={isDisabled}
          aria-label={`${label} minimum`}
        />
        <span className="text-muted-foreground pt-5">–</span>
        <TextField
          label="Max"
          value={max}
          onChange={onMaxChange}
          isReadOnly={!!isInteractive}
          isDisabled={isDisabled}
          aria-label={`${label} maximum`}
        />
      </div>
    </div>
  )
}

export const FormContainerCustomContextAwareComponent: Story = {
  render: () => {
    const [mode, setMode] = useState<
      'edit' | 'disabled' | 'interactive' | 'static'
    >('edit')
    const [isLoading, setIsLoading] = useState(false)
    const [name, setName] = useState('Acme EHR Integration')
    const [description, setDescription] = useState(
      'Primary EHR connection for the Acme hospital network.\nUsed by the billing and scheduling teams.'
    )
    const [apiKey, setApiKey] = useState('sk-prod-a1b2c3d4e5f6')
    const [minAge, setMinAge] = useState('18')
    const [maxAge, setMaxAge] = useState('65')
    const [minCount, setMinCount] = useState('1')
    const [maxCount, setMaxCount] = useState('500')
    const [dept, setDept] = useState('engineering')

    const deptLabel = departmentOptions.find(d => d.id === dept)?.name ?? dept
    const isReadOnly = mode === 'interactive' || mode === 'static'
    const isDisabled = mode === 'disabled'
    const readOnlyMode = mode === 'static' ? 'static' : 'interactive'

    const MODES = [
      { id: 'edit', label: 'Edit' },
      { id: 'disabled', label: 'Disabled' },
      { id: 'interactive', label: 'Read-only (interactive)' },
      { id: 'static', label: 'Read-only (static)' }
    ] as const

    return (
      <div className="space-y-4 max-w-2xl">
        <div>
          <h3 className="text-sm font-semibold mb-1">
            Custom context-aware component
          </h3>
          <p className="text-xs text-muted-foreground mb-3">
            <code>AdaptiveNumericRange</code> is a bespoke component that reads{' '}
            <code>useFormContext()</code> internally and adapts its own
            rendering. The parent form only sets state on{' '}
            <code>FormContainer</code> \u2014 it never passes props to{' '}
            <code>AdaptiveNumericRange</code> directly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {MODES.map(m => (
            <Button
              key={m.id}
              size="sm"
              variant={mode === m.id ? 'default' : 'secondary'}
              onPress={() => setMode(m.id)}
            >
              {m.label}
            </Button>
          ))}
          <div className="ml-2 h-4 w-px bg-border" />
          <Switch
            label="isLoading"
            isSelected={isLoading}
            onChange={setIsLoading}
          />
        </div>

        <FormContainer
          isReadOnly={isReadOnly}
          readOnlyMode={readOnlyMode}
          isDisabled={isDisabled}
          isLoading={isLoading}
        >
          <FormRow>
            <AdaptiveTextField
              label="Integration Name"
              value={name}
              onChange={setName}
            />
            <AdaptiveTextField
              label="API Key"
              value={apiKey}
              onChange={setApiKey}
              type="password"
              description="Obscured in read-only view"
            />
          </FormRow>
          <FormRow>
            <AdaptiveTextField
              label="Description"
              value={description}
              onChange={setDescription}
              textArea
              description="Brief description of this integration"
            />
          </FormRow>
          <FormRow>
            <AdaptiveSelect
              label="Team"
              selectedKey={dept}
              displayValue={deptLabel}
              onSelectionChange={setDept}
            >
              {departmentOptions.map(o => (
                <SelectItem key={o.id} id={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </AdaptiveSelect>
          </FormRow>
          <FormRow>
            <AdaptiveNumericRange
              label="Age range"
              min={minAge}
              max={maxAge}
              onMinChange={setMinAge}
              onMaxChange={setMaxAge}
            />
            <AdaptiveNumericRange
              label="Record count threshold"
              min={minCount}
              max={maxCount}
              onMinChange={setMinCount}
              onMaxChange={setMaxCount}
            />
          </FormRow>
        </FormContainer>
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          'Shows how useFormContext() enables fully custom context-aware components. AdaptiveNumericRange reads isReadOnly, readOnlyMode, isDisabled, and isLoading from FormContext and adapts its own rendering. Toggle isLoading independently of the mode buttons to see skeleton overlays at any state. The parent form only ever sets props on FormContainer; no prop-drilling required.'
      }
    }
  }
}

/**
 * Realistic drawer-style edit form: starts in static read-only (summary view)
 * and transitions to fully editable when the user clicks Edit.
 * On Save, isLoading is set on FormContainer during the mock network call, then
 * the form returns to read-only. Switching modes only changes FormContainer props.
 */
export const FormContainerDrawerEditPattern: Story = {
  render: () => {
    const [isEditing, setIsEditing] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const [name, setName] = useState('Acme EHR Production')
    const [host, setHost] = useState('ehr.acme.com')
    const [port, setPort] = useState('443')
    const [apiKey, setApiKey] = useState('sk-prod-a1b2c3d4e5f6')
    const [dept, setDept] = useState('engineering')
    const [regions, setRegions] = useState<typeof countryOptions>([
      countryOptions[0],
      countryOptions[2]
    ])
    const [activeFrom, setActiveFrom] = useState<DateValue | null>(
      parseDate('2023-01-15')
    )
    const [contractPeriod, setContractPeriod] =
      useState<RangeValue<DateValue> | null>({
        start: parseDate('2023-01-01'),
        end: parseDate('2025-12-31')
      })
    const [enabled, setEnabled] = useState(true)
    const [alertChannels, setAlertChannels] = useState<string[]>([
      'email',
      'push'
    ])

    const deptLabel = departmentOptions.find(d => d.id === dept)?.name ?? dept

    const handleSave = () => {
      setIsSaving(true)
      setTimeout(() => {
        setIsSaving(false)
        setIsEditing(false)
      }, 1500)
    }

    return (
      <div className="max-w-2xl border rounded-lg overflow-hidden">
        {/* Drawer header */}
        <div className="flex items-center justify-between px-6 py-4 border-b bg-muted/40">
          <div>
            <h2 className="text-base font-semibold">{name}</h2>
            <p className="text-xs text-muted-foreground">EHR Connection</p>
          </div>
          {!isEditing && (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => setIsEditing(true)}
            >
              Edit
            </Button>
          )}
        </div>

        {/* Form body */}
        <div className="px-6 pb-4">
          <FormContainer
            isReadOnly={!isEditing}
            readOnlyMode="static"
            isLoading={isSaving}
          >
            <FormRow>
              <AdaptiveTextField
                label="Connection Name"
                value={name}
                onChange={setName}
              />
              <AdaptiveSelect
                label="Owning Team"
                selectedKey={dept}
                displayValue={deptLabel}
                onSelectionChange={setDept}
              >
                {departmentOptions.map(o => (
                  <SelectItem key={o.id} id={o.id}>
                    {o.name}
                  </SelectItem>
                ))}
              </AdaptiveSelect>
            </FormRow>
            <FormRow>
              <AdaptiveTextField
                label="Host"
                value={host}
                onChange={setHost}
                description="Fully qualified domain name"
              />
              <AdaptiveTextField
                label="Port"
                value={port}
                onChange={setPort}
                description="Default: 443"
              />
            </FormRow>
            <FormRow>
              <AdaptiveTextField
                label="API Key"
                value={apiKey}
                onChange={setApiKey}
                type="password"
                description="Stored encrypted; obscured in read-only view"
              />
            </FormRow>
            <FormRow>
              <AdaptivePicker
                label="Active Regions"
                options={countryOptions}
                selectedValues={regions}
                onChange={setRegions}
                description="Regions this connection serves"
              />
              <AdaptiveDatePicker
                label="Active From"
                value={activeFrom}
                onChange={setActiveFrom}
              />
            </FormRow>
            <FormRow>
              <AdaptiveDateRangePicker
                label="Contract Period"
                value={contractPeriod}
                onChange={setContractPeriod}
              />
            </FormRow>
            <FormRow>
              <Switch
                label="Connection enabled"
                isSelected={enabled}
                onChange={setEnabled}
                description="Temporarily disable without deleting"
              />
            </FormRow>
            <FormRow>
              <BasicCheckboxGroup
                label="Alert channels"
                value={alertChannels}
                onChange={setAlertChannels}
                description="Where to send connection health alerts"
              >
                <BasicCheckbox value="email" label="Email" />
                <BasicCheckbox value="sms" label="SMS" />
                <BasicCheckbox value="push" label="Push notifications" />
              </BasicCheckboxGroup>
            </FormRow>
          </FormContainer>
        </div>

        {/* Footer — only visible in edit mode */}
        {isEditing && (
          <div className="flex justify-end gap-3 px-6 py-4 border-t bg-muted/40">
            <Button
              variant="ghost"
              size="sm"
              onPress={() => setIsEditing(false)}
              isDisabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              onPress={handleSave}
              isDisabled={isSaving}
            >
              {isSaving ? 'Saving\u2026' : 'Save changes'}
            </Button>
          </div>
        )}
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          'A realistic drawer edit pattern: the form starts in static read-only (summary view) and transitions to fully editable when the user clicks Edit. On Save, isLoading is set on FormContainer during the mock network call, then the form returns to read-only. Only FormContainer props change between modes \u2014 every Adaptive* field adapts automatically via useFormContext().'
      }
    }
  }
}

/**
 * `FormButtonRow` is a specialised row for form action buttons (e.g. Cancel and
 * Submit). Unlike `FormRow`, which stretches children across a grid, buttons
 * are aligned to the **right** (flex-end) so they sit at the trailing edge of
 * the form by default — the conventional placement for form actions.
 *
 * Pass `className="justify-start"` (or any Tailwind justify utility) to
 * override the default alignment.
 */
export const FormButtonRowDefault: StoryObj<typeof FormButtonRow> = {
  name: 'FormButtonRow / Default (right-aligned)',
  render: () => (
    <FormContainer>
      <FormRow>
        <DisplayFormField label="First Name" value="Ada" />
        <DisplayFormField label="Last Name" value="Lovelace" />
      </FormRow>
      <FormButtonRow>
        <Button variant="ghost">Cancel</Button>
        <Button variant="default">Save changes</Button>
      </FormButtonRow>
    </FormContainer>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Buttons are aligned to the right by default. Wrap Cancel / Submit actions in `FormButtonRow` to get consistent placement at the bottom of a form or drawer.'
      }
    }
  }
}

export const FormButtonRowLeftAligned: StoryObj<typeof FormButtonRow> = {
  name: 'FormButtonRow / Left-aligned (className override)',
  render: () => (
    <FormContainer>
      <FormRow>
        <DisplayFormField label="Department" value="Engineering" />
      </FormRow>
      <FormButtonRow className="justify-start">
        <Button variant="destructive">Delete record</Button>
      </FormButtonRow>
    </FormContainer>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Override alignment with a standard Tailwind justify utility, e.g. `className="justify-start"` for a left-aligned destructive action.'
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FormRow columns + FormCell
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Equal-width distribution (default auto-fit behaviour).
 * No `columns` prop and no `FormCell` needed — each direct child gets an equal share.
 */
export const FormRowAutoFit: StoryObj<typeof FormRow> = {
  name: 'FormRow / Auto-fit (default equal widths)',
  render: () => (
    <FormContainer>
      <FormRow>
        <TextField label="First Name" placeholder="Ada" />
        <TextField label="Last Name" placeholder="Lovelace" />
      </FormRow>
      <FormRow>
        <TextField label="Street" placeholder="123 Main St" />
        <TextField label="City" placeholder="London" />
        <TextField label="ZIP" placeholder="EC1A 1BB" />
      </FormRow>
    </FormContainer>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Default `auto-fit` behaviour: each direct child of `FormRow` receives an equal share of the available width. No `columns` prop or `FormCell` needed for equal-width layouts.'
      }
    }
  }
}

/**
 * Mixed column spans — the primary use-case for FormCell.
 * A 3-column grid where the description field spans 2 columns and the
 * code field spans 1.
 */
export const FormRowColSpan: StoryObj<typeof FormRow> = {
  name: 'FormRow / FormCell colSpan (mixed widths)',
  render: () => (
    <FormContainer>
      {/* Row 1: 2-col, first field takes both */}
      <FormRow columns={2}>
        <FormCell colSpan="full">
          <TextField
            label="Full-width field (colSpan=full)"
            placeholder="spans both columns"
          />
        </FormCell>
      </FormRow>

      {/* Row 2: 3-col, description=2, code=1 */}
      <FormRow columns={3}>
        <FormCell colSpan={2}>
          <TextField
            label="Description (colSpan=2)"
            placeholder="spans two columns"
          />
        </FormCell>
        <FormCell>
          <TextField label="Code (colSpan=1)" placeholder="one column" />
        </FormCell>
      </FormRow>

      {/* Row 3: 4-col mixed */}
      <FormRow columns={4}>
        <TextField label="First Name" placeholder="Ada" />
        <TextField label="Last Name" placeholder="Lovelace" />
        <FormCell colSpan={2}>
          <TextField label="Email (colSpan=2)" placeholder="ada@example.com" />
        </FormCell>
      </FormRow>
    </FormContainer>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Set `columns` on `FormRow` to opt into an explicit grid, then use `FormCell colSpan` to stretch a field across multiple columns. Bare controls (without `FormCell`) still occupy one column each.'
      }
    }
  }
}

/**
 * `colStart` lets you pin a cell to a specific grid column, leaving
 * preceding columns intentionally empty.
 */
export const FormRowColStart: StoryObj<typeof FormRow> = {
  name: 'FormRow / FormCell colStart (pinned position)',
  render: () => (
    <FormContainer>
      {/* Row: 3-col, second field deliberately pinned to col 3 */}
      <FormRow columns={3}>
        <TextField label="First Name" placeholder="Ada" />
        {/* col 2 is intentionally empty */}
        <FormCell colStart={3}>
          <TextField label="Pinned to col 3" placeholder="colStart=3" />
        </FormCell>
      </FormRow>

      {/* Row: 4-col, action button pinned to last column */}
      <FormRow columns={4}>
        <TextField label="Name" placeholder="Ada Lovelace" />
        <TextField label="Department" placeholder="Engineering" />
        {/* col 3 intentionally empty */}
        <FormCell colStart={4}>
          <div className="flex items-end h-full">
            <Button variant="outline" size="sm">
              Lookup
            </Button>
          </div>
        </FormCell>
      </FormRow>
    </FormContainer>
  ),
  parameters: {
    docs: {
      description: {
        story:
          '`colStart` pins a `FormCell` to a specific grid column. Columns before the start position are left empty, which is useful for alignment with other rows or for placing action elements at a predictable position.'
      }
    }
  }
}

/**
 * `width` prop for fixed-size fields that don't fit proportional fractions.
 * The cell steps out of grid flow and takes exactly the specified width.
 */
export const FormRowFixedWidth: StoryObj<typeof FormRow> = {
  name: 'FormRow / FormCell width (fixed px/rem/%)',
  render: () => (
    <FormContainer>
      {/* Narrow fixed-width field next to a fluid field */}
      <FormRow columns={3}>
        <FormCell width="120px">
          <TextField label="ZIP (120px)" placeholder="EC1A" />
        </FormCell>
        <FormCell colSpan={2}>
          <TextField label="City (colSpan=2, fluid)" placeholder="London" />
        </FormCell>
      </FormRow>

      {/* rem-based width */}
      <FormRow columns={3}>
        <FormCell width="8rem">
          <TextField label="Code (8rem)" placeholder="ENG" />
        </FormCell>
        <FormCell colSpan={2}>
          <TextField
            label="Description (colSpan=2, fluid)"
            placeholder="Engineering"
          />
        </FormCell>
      </FormRow>

      {/* percentage width */}
      <FormRow columns={2}>
        <FormCell width="30%">
          <TextField label="Label (30%)" placeholder="short" />
        </FormCell>
        <FormCell colSpan={1}>
          <TextField
            label="Value (1 col, fluid)"
            placeholder="longer content here"
          />
        </FormCell>
      </FormRow>
    </FormContainer>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Use `width` on `FormCell` when you need a precise measurement (px, rem, %) that no grid fraction can express. The cell takes `flex: none` and the exact width, while sibling cells with `colSpan` remain fluid. Prefer `colSpan` for proportional sizing.'
      }
    }
  }
}

/**
 * Kitchen-sink layout combining all FormCell features.
 */
export const FormRowKitchenSink: StoryObj<typeof FormRow> = {
  name: 'FormRow / FormCell kitchen sink',
  render: () => (
    <FormContainer>
      {/* Full-width banner field */}
      <FormRow columns={3}>
        <FormCell colSpan="full">
          <TextField
            label="Full name (colSpan=full in 3-col row)"
            placeholder="Ada Lovelace"
          />
        </FormCell>
      </FormRow>

      {/* Mixed: fixed zip + fluid city + fluid state */}
      <FormRow columns={4}>
        <FormCell width="100px">
          <TextField label="ZIP (100px)" placeholder="EC1A" />
        </FormCell>
        <FormCell colSpan={2}>
          <TextField label="City (colSpan=2)" placeholder="London" />
        </FormCell>
        <FormCell>
          <TextField label="State" placeholder="ENG" />
        </FormCell>
      </FormRow>

      {/* Pin a button to the last column */}
      <FormRow columns={4}>
        <FormCell colSpan={3}>
          <TextField
            label="Search query (colSpan=3)"
            placeholder="Type to search…"
          />
        </FormCell>
        <FormCell>
          <div className="flex items-end h-full pb-0.5">
            <Button variant="default" className="w-full">
              Search
            </Button>
          </div>
        </FormCell>
      </FormRow>

      {/* Auto-fit row (no columns prop) — still works as before */}
      <FormRow>
        <TextField label="Phone" placeholder="+44 20 7946 0000" />
        <TextField label="Department" placeholder="Engineering" />
        <TextField label="Role" placeholder="Developer" />
      </FormRow>
    </FormContainer>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Combines `colSpan="full"`, `colSpan={n}`, a fixed `width`, and a bare control alongside auto-fit rows to show all width-control primitives working together. Note the last row has no `columns` prop and uses the default auto-fit behaviour.'
      }
    }
  }
}
