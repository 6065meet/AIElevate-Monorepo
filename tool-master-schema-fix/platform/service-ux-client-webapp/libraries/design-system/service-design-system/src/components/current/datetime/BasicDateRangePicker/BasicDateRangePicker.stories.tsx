import { type DateValue, parseDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { TextField } from '@/service-design-system/components/current/form/inputs/TextField/TextField'
import { BasicMenu } from '@/service-design-system/components/current/menus/BasicMenu'
import { MenuItem } from '@/service-design-system/components/current/menus/Menu'
import {
  getLastQuarter,
  getQuarter,
  getSafeLocale
} from '@/service-design-system/lib/dates'
import { CalendarSelectors } from '@/service-design-system/selectors/components/Calendar'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import {
  BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
  BasicDateRangePicker,
  type BasicDateRangePickerLabelFormatterProps,
  type BasicDateRangePickerProps,
  getLastQuarterLabelFn,
  getMonthLabelFn,
  getQuarterLabel,
  type StandardRangeId
} from './BasicDateRangePicker'

const render = (
  BasicDateRangePickerProps: BasicDateRangePickerProps<StandardRangeId>,
  context: any,
  width = 320
) => {
  const showTestIds = context.viewMode === 'story'
  return (
    <div style={width ? { width: `${width}px` } : undefined}>
      <BasicDateRangePicker
        {...BasicDateRangePickerProps}
        wrapperProps={
          showTestIds ? { 'data-testid': 'daterangepicker' } : undefined
        }
      />
    </div>
  )
}

//test a few dates
const testGetQuarter = () => {
  const testCases = [
    { date: '2025-01-15', expectedQuarter: '2025-01-01 to 2025-03-31' },
    { date: '2025-04-15', expectedQuarter: '2025-04-01 to 2025-06-30' },
    { date: '2025-07-15', expectedQuarter: '2025-07-01 to 2025-09-30' },
    { date: '2025-10-15', expectedQuarter: '2025-10-01 to 2025-12-31' },
    { date: '2025-12-15', expectedQuarter: '2025-10-01 to 2025-12-31' }
  ]
  testCases.forEach(({ date, expectedQuarter }) => {
    const parsedDate = parseDate(date)
    const quarter = getQuarter(parsedDate)
    const formattedQuarter = `${quarter.start.toString()} to ${quarter.end.toString()}`
    expect(
      formattedQuarter,
      `getQuarter(${date}) should be ${expectedQuarter}`
    ).toBe(expectedQuarter)
  })
}
const testGetLastQuarter = () => {
  const testCasesLastQuarter = [
    { date: '2025-01-15', expectedQuarter: '2024-10-01 to 2024-12-31' },
    { date: '2025-04-15', expectedQuarter: '2025-01-01 to 2025-03-31' },
    { date: '2025-07-15', expectedQuarter: '2025-04-01 to 2025-06-30' },
    { date: '2025-10-15', expectedQuarter: '2025-07-01 to 2025-09-30' },
    { date: '2025-12-15', expectedQuarter: '2025-07-01 to 2025-09-30' },
    { date: '2025-12-31', expectedQuarter: '2025-07-01 to 2025-09-30' },
    { date: '2026-01-01', expectedQuarter: '2025-10-01 to 2025-12-31' },
    { date: '2026-02-15', expectedQuarter: '2025-10-01 to 2025-12-31' }
  ]
  testCasesLastQuarter.forEach(({ date, expectedQuarter }) => {
    const parsedDate = parseDate(date)
    const quarter = getLastQuarter(parsedDate)
    const formattedQuarter = `${quarter.start.toString()} to ${quarter.end.toString()}`
    expect(
      formattedQuarter,
      `getLastQuarter(${date}) should be ${expectedQuarter}`
    ).toBe(expectedQuarter)
  })
}

const testGetQuarterLabel = () => {
  const testCasesQuarterLabel = [
    { date: '2025-01-15', expectedLabel: 'Q1 2025' },
    { date: '2025-04-15', expectedLabel: 'Q2 2025' },
    { date: '2025-07-15', expectedLabel: 'Q3 2025' },
    { date: '2025-10-15', expectedLabel: 'Q4 2025' },
    { date: '2025-12-15', expectedLabel: 'Q4 2025' },
    { date: '2025-12-31', expectedLabel: 'Q4 2025' },
    { date: '2026-01-01', expectedLabel: 'Q1 2026' },
    { date: '2026-02-15', expectedLabel: 'Q1 2026' }
  ]
  testCasesQuarterLabel.forEach(({ date, expectedLabel }) => {
    const parsedDate = parseDate(date)
    const quarterLabel = getQuarterLabel(parsedDate)
    expect(
      quarterLabel,
      `getQuarterLabel(${date}) should be ${expectedLabel}`
    ).toBe(expectedLabel)
  })
}

const testGetLastQuarterLabel = () => {
  const testCasesLastQuarterLabel = [
    { date: '2025-01-15', expectedLabel: 'Q4 2024' },
    { date: '2025-04-15', expectedLabel: 'Q1 2025' },
    { date: '2025-07-15', expectedLabel: 'Q2 2025' },
    { date: '2025-10-15', expectedLabel: 'Q3 2025' },
    { date: '2025-12-15', expectedLabel: 'Q3 2025' },
    { date: '2025-12-31', expectedLabel: 'Q3 2025' },
    { date: '2026-01-01', expectedLabel: 'Q4 2025' },
    { date: '2026-02-15', expectedLabel: 'Q4 2025' }
  ]
  testCasesLastQuarterLabel.forEach(({ date, expectedLabel }) => {
    const parsedDate = parseDate(date)
    const quarterLabel = getLastQuarterLabelFn(parsedDate)()
    expect(
      quarterLabel,
      `getLastQuarterLabelFn(${date}) should return a function when executed returns ${expectedLabel}`
    ).toBe(expectedLabel)
  })
}

const testGetMonthLabel = () => {
  const testCasesLastQuarterLabel = [
    { date: '2024-01-15', expectedLabel: 'January 2024' },
    { date: '2025-04-15', expectedLabel: 'April 2025' },
    { date: '2025-07-15', expectedLabel: 'July 2025' },
    { date: '2025-10-15', expectedLabel: 'October 2025' },
    { date: '2025-12-15', expectedLabel: 'December 2025' },
    { date: '2025-12-31', expectedLabel: 'December 2025' },
    { date: '2026-01-01', expectedLabel: 'January 2026' },
    { date: '2026-02-15', expectedLabel: 'February 2026' }
  ]
  testCasesLastQuarterLabel.forEach(({ date, expectedLabel }) => {
    const parsedDate = parseDate(date)
    const props: BasicDateRangePickerLabelFormatterProps = {
      locale: 'en-US',
      range: {
        start: parsedDate,
        end: parsedDate
      },
      isSelected: true,
      dateFormatter: undefined,
      dateRangeFormat: undefined,
      groupByYear: false,
      customRangeLabel: undefined
    }
    const monthLabel = getMonthLabelFn(parsedDate)(props)
    expect(
      monthLabel,
      `getMonthLabelFn(${date}) should return a function when executed returns ${expectedLabel}`
    ).toBe(expectedLabel)
  })
}

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: BasicDateRangePickerProps<StandardRangeId>
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const datePicker = canvas.getByTestId('daterangepicker')
  expect(datePicker).toBeVisible()
  testGetLastQuarter()
  testGetQuarter()
  testGetQuarterLabel()
  testGetLastQuarterLabel()
  testGetMonthLabel()
}
export default {
  //title: 'Design System/BasicDateRangePicker',
  component: BasicDateRangePicker,
  parameters: {
    docs: {
      description: {
        component:
          'The `BasicDateRangePicker` component allows users to select a range of dates, including the ability to select from a list of predefined dates via a dropdown. It supports various features such as custom ranges, invalid state, and different size variants.'
      }
    },
    layout: 'centered',
    actions: {
      argTypesRegex: '^on.*'
    }
  },
  argTypes: {
    description: {
      control: {
        type: 'text'
      }
    },
    errorMessage: {
      control: {
        type: 'text'
      }
    },
    label: {
      control: {
        type: 'text'
      }
    },
    labelPosition: {
      control: {
        type: 'select'
      },
      options: [
        'top-left',
        'top-center',
        'top-right',
        'bottom-left',
        'bottom-center',
        'bottom-right',
        'inline-before',
        'inline-after'
      ]
    },
    buttonIcon: {
      control: {
        type: 'text'
      }
    },
    separator: {
      control: {
        type: 'text'
      }
    },
    isHighlighted: {
      control: {
        type: 'boolean'
      },
      description: 'Highlights the control with border-control-highlight-border'
    },
    clearButtonIcon: {
      control: {
        type: 'text'
      }
    },
    showClearButton: {
      control: {
        type: 'boolean'
      },
      description: 'Whether the date range picker shows a clear button'
    },
    showCalendarOnClear: {
      control: {
        type: 'boolean'
      },
      description:
        'Whether to show the calendar when the clear button is clicked. Defaults to true.'
    },
    showRangeSelectListOnClear: {
      control: {
        type: 'boolean'
      },
      description:
        'Whether to show the range select list when the clear button is clicked and ranges are available. Defaults to false.'
    },
    subVariant: {
      control: {
        type: 'select'
      },
      options: ['primary', 'secondary', 'destructive'],
      description: 'Determines the color variant of the buttons'
    },
    size: {
      control: {
        type: 'select'
      },
      options: ['sm', 'default', 'lg'],
      description: 'Determines the size of the date range picker'
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof BasicDateRangePicker>

export const Basic: StoryObj<typeof BasicDateRangePicker<StandardRangeId>> = {
  args: {
    'aria-label': 'Date Range'
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

/**
 * The control is responsive to its CONTAINER (not the viewport): when the box it
 * sits in is too narrow to show both date inputs side by side, they stack into a
 * single, taller control. This is a pure-CSS container query (no JS) — the calendar
 * and clear buttons stay on the right, spanning both stacked rows.
 */
export const ResponsiveContainer: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(null)
    const widths = [420, 320, 260, 200]
    return (
      <div className="flex flex-col gap-6">
        {widths.map(width => (
          <div key={width}>
            <div className="mb-1 text-xs text-muted-foreground">
              {width}px container
            </div>
            <div style={{ width }} data-testid={`container-${width}`}>
              <BasicDateRangePicker
                buttonAriaLabel="Open calendar"
                value={range}
                onChange={setRange}
              />
            </div>
          </div>
        ))}
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const topOf = (el: HTMLElement) => el.getBoundingClientRect().top
    const inputs = (containerTestId: string) => {
      const scope = within(canvas.getByTestId(containerTestId))
      return {
        start: scope.getByTestId(
          DatePickerSelectors.simpleDateRangePicker.dateInputStart
        ),
        end: scope.getByTestId(
          DatePickerSelectors.simpleDateRangePicker.dateInputEnd
        )
      }
    }

    // Narrow container (200px): the overflow-driven stacking (measured async by a
    // ResizeObserver) drops the end input below the start input.
    await waitFor(() => {
      const narrow = inputs('container-200')
      expect(
        topOf(narrow.end),
        'Inputs should stack (end below start) in a narrow container'
      ).toBeGreaterThan(topOf(narrow.start) + 8)
    })

    // Wide container (420px): the two inputs stay side by side on the same row.
    const wide = inputs('container-420')
    expect(
      Math.abs(topOf(wide.start) - topOf(wide.end)),
      'Inputs should be on the same row in a wide container'
    ).toBeLessThan(4)
  }
}

/**
 * Inline labels with progressively less AVAILABLE space (the number shown is the
 * space INSIDE the padded container — what the control actually has to work with,
 * which is what determines its layout). The control degrades in two steps: it
 * first collapses the two date inputs into a stack, and only when even that no
 * longer fits beside the label does the whole thing wrap — the label onto its own
 * line (above for `inline-before`, below for `inline-after`). The narrowest example
 * is the stacked control's own minimum (~172×60px), so it still fits without
 * overflowing.
 */
export const InlineLabelResponsive: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(null)
    // What each demo container adds around the AVAILABLE space, with border-box
    // sizing: `p-3` (12px/side = 24px) + the 1px border (1px/side = 2px) = 26px.
    const containerInset = 26
    // Smallest the stacked control can be (one input over the other + the buttons);
    // matches `min-w-[10.75rem]` on the inline control in BasicDateRangePicker.
    const stackedControlMinWidth = 172
    const availableWidths = [400, 280, 210, stackedControlMinWidth]
    return (
      <div className="flex flex-col gap-6">
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
          <strong>Minimum size:</strong> the stacked control is at most as small
          as <strong>~172 × 60px</strong> (one date input over the other, plus
          the clear and calendar buttons). The widths below are the space{' '}
          <em>available inside</em> each container (its padding and border
          excluded) — the value the layout actually responds to. Below ~172px of
          available width the control can shrink no further and will overflow.
        </div>
        {availableWidths.map(available => (
          <div key={available} className="flex flex-wrap gap-8">
            {(['inline-before', 'inline-after'] as const).map(position => (
              <div key={position}>
                <div className="mb-1 text-xs text-muted-foreground">
                  {position} · {available}px available
                </div>
                <div
                  style={{ width: available + containerInset }}
                  data-testid={`inline-${position}-${available}`}
                  className="rounded-lg border border-gray-200 bg-gray-50 p-3"
                >
                  <BasicDateRangePicker
                    buttonAriaLabel="Open calendar"
                    labelPosition={position}
                    label={
                      position === 'inline-before' ? 'Date:' : '(pick a date)'
                    }
                    value={range}
                    onChange={setRange}
                  />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    )
  }
}

export const Label: StoryObj<typeof BasicDateRangePicker<StandardRangeId>> = {
  args: {
    label: 'Date Range'
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

export const Highlighted: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    buttonAriaLabel: 'Select date range',
    isHighlighted: true
  },
  render: (args, context) => {
    return (
      <div className="space-y-8 p-4">
        <div className="space-y-4">
          <h2 className="text-xl font-bold">BasicDateRangePicker</h2>
          <h3 className="text-lg font-semibold">
            Highlighted Date Range Picker States
          </h3>
          <p className="text-sm text-muted-foreground">
            Shows the highlighted border styling across different
            BasicDateRangePicker modes
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {/* Simple mode (no ranges) */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Simple Mode (No Ranges)</h4>
            <BasicDateRangePicker<StandardRangeId>
              {...args}
              label="Simple Date Range Picker"
              // No ranges prop - uses SimpleDateRangePicker internally
            />
          </div>

          {/* With ranges, standard range selected */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium">
              With Ranges (Standard Range Selected)
            </h4>
            <BasicDateRangePicker<StandardRangeId>
              {...args}
              label="Standard Range Selected"
              ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
              defaultRangeId="last-7-days"
              // Uses RangeSelector internally
            />
          </div>

          {/* With ranges, custom range selected */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium">
              With Ranges (Custom Range Selected)
            </h4>
            <BasicDateRangePicker<StandardRangeId>
              {...args}
              label="Custom Range Selected"
              ranges={BASIC_DATE_RANGE_PICKER_STANDARD_RANGES}
              defaultRangeId="custom"
              defaultValue={{
                start: parseDate('2025-04-10'),
                end: parseDate('2025-04-16')
              }}
              // Uses CustomRangeSelector internally
            />
          </div>
        </div>
      </div>
    )
  }
}

/**
 * Demonstrates different label positioning options for the BasicDateRangePicker.
 * The labelPosition prop controls where the label appears relative to the date picker control.
 */
export const LabelPositions: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    buttonAriaLabel: 'Select date range'
  },
  render: (args, context) => {
    const [portalLabelTarget, setPortalLabelTarget] =
      useState<HTMLDivElement | null>(null)

    const positions = [
      { value: 'top-left' as const, label: 'Top Left (Default)' },
      { value: 'top-center' as const, label: 'Top Center' },
      { value: 'top-right' as const, label: 'Top Right' },
      { value: 'bottom-left' as const, label: 'Bottom Left' },
      { value: 'bottom-center' as const, label: 'Bottom Center' },
      { value: 'bottom-right' as const, label: 'Bottom Right' },
      { value: 'inline-before' as const, label: 'Inline Before' },
      { value: 'inline-after' as const, label: 'Inline After' }
    ]

    return (
      <div className="space-y-8 p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {positions.map(position => (
            <div key={position.value} className="space-y-2">
              <h3 className="text-sm font-medium text-gray-600">
                {position.label}
              </h3>
              <div className="p-4 border border-gray-200 rounded-lg bg-gray-50">
                <BasicDateRangePicker
                  {...args}
                  labelPosition={position.value}
                  label={
                    position.value.startsWith('inline')
                      ? position.value === 'inline-before'
                        ? 'Date:'
                        : '(pick a date)'
                      : 'Select Date Range'
                  }
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h3 className="font-medium text-blue-900 mb-2">Label Positioning:</h3>
          <p className="text-sm text-blue-800">
            The labelPosition prop controls where the label appears relative to
            the date range picker control. Inline positions are useful for forms
            where you want more compact layouts.
          </p>
        </div>

        <div className="p-4 border border-dashed border-gray-300 rounded-lg">
          <h3 className="font-medium mb-3">Portal Label Target Example</h3>
          <div className="grid grid-cols-[10rem_minmax(0,1fr)] items-center gap-3">
            <div
              data-testid="basicdaterange-label-portal-target"
              ref={setPortalLabelTarget}
              className="min-h-6"
            />
            <BasicDateRangePicker
              {...args}
              label="Portal Range"
              labelPortalTarget={portalLabelTarget}
            />
          </div>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const dateGroups = canvas.getAllByRole('group')

    expect(dateGroups.length).toBeGreaterThan(0)

    const portalTarget = canvas.getByTestId(
      'basicdaterange-label-portal-target'
    )
    const portalLabel = within(portalTarget).getByText('Portal Range')
    await expect(portalLabel).toBeVisible()
  }
}

export const InvalidState: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    label: 'Date Range',
    errorMessage: 'Invalid date range',
    isInvalid: true
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

export const MinAndMax: StoryObj<typeof BasicDateRangePicker<StandardRangeId>> =
  {
    args: {
      minValue: parseDate('2025-04-10'),
      maxValue: parseDate('2025-04-16')
    },
    render: (args, context) => {
      return render(args, context)
    },
    play: play
  }
export const DefaultValue: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

export const ControlledValue: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    value: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

export const NotClearable: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    showClearButton: false
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

/**
 * Demonstrates the showCalendarOnClear prop which controls whether the calendar opens
 * automatically after clearing the date range. When set to false, clearing the range
 * will not open the calendar, giving you more control over the user experience.
 *
 * This story shows three scenarios:
 * 1. Default behavior (showCalendarOnClear: true) with standard ranges
 * 2. Controlled behavior (showCalendarOnClear: false) with standard ranges
 * 3. Custom range pre-selected with controlled behavior to demonstrate it works with custom ranges
 */
export const ShowCalendarOnClear: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    const [clearLog, setClearLog] = useState<string[]>([])

    const addToLog = (message: string) => {
      const timestamp = new Date().toLocaleTimeString()
      setClearLog(prev => [...prev, `${timestamp}: ${message}`])
    }

    return (
      <div className="space-y-6 p-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Calendar Opens on Clear
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                When you clear the date range, the calendar will automatically
                open.
              </p>
              <BasicDateRangePicker
                {...args}
                showCalendarOnClear={true}
                onClear={() => {
                  addToLog(
                    'Standard Range - Calendar will open (showCalendarOnClear: true)'
                  )
                  return undefined
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-with-calendar'
                }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Calendar Does Not Open on Clear (Default)
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                When you clear the date range, the calendar will stay closed.
              </p>
              <BasicDateRangePicker
                {...args}
                showCalendarOnClear={false}
                onClear={() => {
                  addToLog(
                    'Standard Range - Calendar stays closed (showCalendarOnClear: false)'
                  )
                  return undefined
                }}
                wrapperProps={{ 'data-testid': 'daterangepicker-no-calendar' }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Custom Range - No Calendar on Clear (Default)
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                Pre-selected custom range. Calendar stays closed when cleared.
              </p>
              <BasicDateRangePicker
                {...args}
                defaultRangeId="custom"
                showCalendarOnClear={false}
                onClear={() => {
                  addToLog(
                    'Custom Range - Calendar stays closed (showCalendarOnClear: false)'
                  )
                  return undefined
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-custom-no-calendar'
                }}
              />
            </div>
          </div>
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Simple Range Picker - No Calendar on Clear (Default)
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                simple date range. Calendar stays closed when cleared.
              </p>
              <BasicDateRangePicker
                {...args}
                ranges={undefined}
                showCalendarOnClear={false}
                onClear={() => {
                  addToLog(
                    'Custom Range - Calendar stays closed (showCalendarOnClear: false)'
                  )
                  return undefined
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-custom-no-calendar'
                }}
              />
            </div>
          </div>
        </div>

        {clearLog.length > 0 && (
          <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-medium text-gray-900 mb-2">
              Clear Event Log:
            </h4>
            <div className="space-y-1 text-xs text-gray-700 max-h-32 overflow-y-auto">
              {clearLog.map(entry => (
                <div key={entry} className="font-mono">
                  {entry}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setClearLog([])}
              className="mt-2 text-xs text-blue-600 hover:text-blue-800"
            >
              Clear Log
            </button>
          </div>
        )}

        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">How to use:</h4>
          <ol className="text-sm text-blue-800 space-y-1">
            <li>1. Select a date range in any of the three pickers above</li>
            <li>2. Click the clear (×) button to clear the selection</li>
            <li>3. Observe the different behaviors:</li>
            <li className="ml-4">
              • Left picker: Calendar opens automatically (default behavior)
            </li>
            <li className="ml-4">• Middle picker: Calendar stays closed</li>
            <li className="ml-4">
              • Right picker: Custom range pre-selected, calendar stays closed
              when cleared
            </li>
            <li>4. Check the event log to see when clear events occur</li>
            <li>
              5. The right picker demonstrates that showCalendarOnClear works
              with custom ranges too
            </li>
          </ol>
        </div>
      </div>
    )
  }
}

/**
 * Demonstrates the new opt-in showRangeSelectListOnClear prop which controls whether the range
 * selector dropdown automatically opens when the clear button is clicked and ranges are available.
 *
 * This story shows three scenarios:
 * 1. Range selector opens on clear (showRangeSelectListOnClear: true)
 * 2. Range selector does not open on clear (default behavior: false)
 * 3. Combined behavior: Range selector opens AND calendar opens on clear
 *
 * To test: Select a date range, then click the clear (×) button and observe the different behaviors.
 */
export const ShowRangeSelectListOnClear: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    const [clearLog, setClearLog] = useState<string[]>([])

    const addToLog = (message: string) => {
      const timestamp = new Date().toLocaleTimeString()
      setClearLog(prev => [...prev, `${timestamp}: ${message}`])
    }

    return (
      <div className="space-y-6 p-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Range Selector Opens on Clear
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                When you clear the date range, the range selector dropdown will
                automatically open.
              </p>
              <BasicDateRangePicker
                {...args}
                showRangeSelectListOnClear={true}
                onClear={() => {
                  addToLog(
                    'Range selector will open (showRangeSelectListOnClear: true)'
                  )
                  return undefined
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-with-range-selector'
                }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Range Selector Does Not Open on Clear (Default)
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                When you clear the date range, the range selector dropdown stays
                closed.
              </p>
              <BasicDateRangePicker
                {...args}
                showRangeSelectListOnClear={false}
                onClear={() => {
                  addToLog(
                    'Range selector stays closed (showRangeSelectListOnClear: false)'
                  )
                  return undefined
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-no-range-selector'
                }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Both Range Selector AND Calendar Open on Clear
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                Both the range selector and calendar will open when cleared.
              </p>
              <BasicDateRangePicker
                {...args}
                showRangeSelectListOnClear={true}
                showCalendarOnClear={true}
                onClear={() => {
                  addToLog('Both range selector and calendar will open')
                  return undefined
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-both-open'
                }}
              />
            </div>
          </div>
        </div>

        {clearLog.length > 0 && (
          <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-medium text-gray-900 mb-2">
              Clear Event Log:
            </h4>
            <div className="space-y-1 text-xs text-gray-700 max-h-32 overflow-y-auto">
              {clearLog.map(entry => (
                <div key={entry} className="font-mono">
                  {entry}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setClearLog([])}
              className="mt-2 text-xs text-blue-600 hover:text-blue-800"
            >
              Clear Log
            </button>
          </div>
        )}

        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">How to use:</h4>
          <ol className="text-sm text-blue-800 space-y-1">
            <li>1. Select a date range in any of the three pickers above</li>
            <li>2. Click the clear (×) button to clear the selection</li>
            <li>3. Observe the different behaviors:</li>
            <li className="ml-4">
              • Left picker: Range selector dropdown opens automatically
            </li>
            <li className="ml-4">
              • Middle picker: Range selector stays closed (default)
            </li>
            <li className="ml-4">
              • Right picker: Both range selector and calendar open
            </li>
            <li>4. Check the event log to see when clear events occur</li>
            <li>
              5. This feature only works when ranges are provided to the
              component
            </li>
          </ol>
        </div>
      </div>
    )
  }
}

/**
 * Demonstrates that showRangeSelectListOnClear will still work even when onClear returns false.
 * This story shows that when showRangeSelectListOnClear is explicitly enabled, the range selector
 * dropdown will open regardless of whether the onClear callback prevents default clear behavior.
 *
 * This is useful when you want to prevent the actual clearing of the date range but still
 * want to show the range selector to allow users to pick a new range.
 */
export const ShowRangeSelectListOnClearWithPreventedDefault: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    const [clearLog, setClearLog] = useState<string[]>([])

    const addToLog = (message: string) => {
      const timestamp = new Date().toLocaleTimeString()
      setClearLog(prev => [...prev, `${timestamp}: ${message}`])
    }

    return (
      <div className="space-y-6 p-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Range Selector Opens Despite onClear Returning False
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                The onClear callback returns false (preventing default clear
                behavior), but the range selector still opens because
                showRangeSelectListOnClear is enabled.
              </p>
              <BasicDateRangePicker
                {...args}
                showRangeSelectListOnClear={true}
                onClear={() => {
                  addToLog(
                    'onClear returned false (default behavior prevented), but range selector still opens'
                  )
                  return false // Prevent default clear behavior
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-prevented-but-opens'
                }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                No Range Selector When Disabled (Control)
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                Same onClear callback returning false, but
                showRangeSelectListOnClear is disabled, so nothing happens when
                clear is clicked.
              </p>
              <BasicDateRangePicker
                {...args}
                showRangeSelectListOnClear={false}
                onClear={() => {
                  addToLog(
                    'onClear returned false, showRangeSelectListOnClear disabled - nothing happens'
                  )
                  return false // Prevent default clear behavior
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-prevented-no-opens'
                }}
              />
            </div>
          </div>
        </div>

        {clearLog.length > 0 && (
          <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-medium text-gray-900 mb-2">
              Clear Event Log:
            </h4>
            <div className="space-y-1 text-xs text-gray-700 max-h-32 overflow-y-auto">
              {clearLog.map(entry => (
                <div key={entry} className="font-mono">
                  {entry}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setClearLog([])}
              className="mt-2 text-xs text-blue-600 hover:text-blue-800"
            >
              Clear Log
            </button>
          </div>
        )}

        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">How to test:</h4>
          <ol className="text-sm text-blue-800 space-y-1">
            <li>
              1. Note that both pickers start with the same date range selected
            </li>
            <li>2. Click the clear (×) button on the left picker</li>
            <li>
              3. Observe that the range selector dropdown opens even though the
              date range wasn't actually cleared
            </li>
            <li>4. Click the clear (×) button on the right picker</li>
            <li>
              5. Observe that nothing happens because showRangeSelectListOnClear
              is disabled
            </li>
            <li>
              6. Check the event log to see the different behaviors logged
            </li>
          </ol>
        </div>
      </div>
    )
  }
}

/**
 * Demonstrates the showCalendarOnCustomRangeSelect prop which controls whether the calendar
 * automatically opens when switching from a non-custom range to a custom range.
 *
 * This story shows two scenarios:
 * 1. Calendar opens automatically when selecting Custom Range (default behavior)
 * 2. Calendar does not open when selecting Custom Range (disabled behavior)
 *
 * To test: Start with any preset range (like "Last 7 Days") then switch to "Custom Range"
 * and observe the different behaviors.
 */
export const ShowCalendarOnCustomRangeSelect: StoryObj<
  typeof BasicDateRangePicker
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'last-7-days', // Start with a preset range
    label: 'Date Range Picker'
  },
  render: (args, context) => {
    const [selectionLog, setSelectionLog] = useState<string[]>([])

    const addToLog = (message: string) => {
      const timestamp = new Date().toLocaleTimeString()
      setSelectionLog(prev => [...prev, `${timestamp}: ${message}`])
    }

    return (
      <div className="space-y-6 p-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Calendar Opens on Custom Range Select (Default)
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                When you switch from a preset range to "Custom Range", the
                calendar will automatically open.
              </p>
              <BasicDateRangePicker
                {...args}
                showCalendarOnCustomRangeSelect={true}
                onSelectedRangeChange={selectedRange => {
                  addToLog(
                    `Selected range: "${
                      typeof selectedRange.label === 'function'
                        ? selectedRange.label({
                            range: null,
                            isSelected: false
                          })
                        : selectedRange.label || selectedRange.id
                    }" ${
                      !selectedRange.range
                        ? '(Calendar will open)'
                        : '(Preset range)'
                    }`
                  )
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-auto-open-calendar'
                }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Calendar Does Not Open on Custom Range Select
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                When you switch to "Custom Range", the calendar will stay
                closed.
              </p>
              <BasicDateRangePicker
                {...args}
                showCalendarOnCustomRangeSelect={false}
                onSelectedRangeChange={selectedRange => {
                  addToLog(
                    `Selected range: "${
                      typeof selectedRange.label === 'function'
                        ? selectedRange.label({
                            range: null,
                            isSelected: false
                          })
                        : selectedRange.label || selectedRange.id
                    }" ${
                      !selectedRange.range
                        ? '(Calendar stays closed)'
                        : '(Preset range)'
                    }`
                  )
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-no-auto-open-calendar'
                }}
              />
            </div>
          </div>
        </div>

        {selectionLog.length > 0 && (
          <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-medium text-gray-900 mb-2">
              Range Selection Event Log:
            </h4>
            <div className="space-y-1 text-xs text-gray-700 max-h-32 overflow-y-auto">
              {selectionLog.map(entry => (
                <div key={entry} className="font-mono">
                  {entry}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSelectionLog([])}
              className="mt-2 text-xs text-blue-600 hover:text-blue-800"
            >
              Clear Log
            </button>
          </div>
        )}

        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">How to test:</h4>
          <ol className="text-sm text-blue-800 space-y-1">
            <li>1. Both pickers start with "Last 7 Days" selected</li>
            <li>2. Click the dropdown arrow to open the range selector</li>
            <li>3. Select "Custom Range" from the dropdown</li>
            <li>4. Observe the different behaviors:</li>
            <li className="ml-4">
              • Left picker: Calendar opens automatically
              (showCalendarOnCustomRangeSelect: true)
            </li>
            <li className="ml-4">
              • Right picker: Calendar stays closed
              (showCalendarOnCustomRangeSelect: false)
            </li>
            <li>
              5. Try switching to other preset ranges and back to Custom Range
            </li>
            <li>6. Check the event log to see when range selections occur</li>
            <li className="text-xs text-blue-600 mt-2">
              💡 Tip: The showCalendarOnCustomRangeSelect prop only triggers
              when switching FROM a preset range TO custom range, not when
              already on custom range.
            </li>
          </ol>
        </div>
      </div>
    )
  }
}

export const CustomRangeList: StoryObj<typeof BasicDateRangePicker<string>> = {
  args: {
    ranges: [
      {
        id: 'random_range',
        label: 'Random range',
        range: {
          start: parseDate('2025-04-10'),
          end: parseDate('2025-04-16')
        }
      },
      {
        id: 'another_range',
        label: 'Another range',
        range: {
          start: parseDate('2025-04-20'),
          end: parseDate('2025-04-25')
        }
      }
    ]
  },
  render: (
    BasicDateRangePickerProps: BasicDateRangePickerProps<string>,
    context: any,
    width = 320
  ) => {
    const showTestIds = context.viewMode === 'story'
    return (
      <div style={width ? { width: `${width}px` } : undefined}>
        <BasicDateRangePicker
          {...BasicDateRangePickerProps}
          wrapperProps={
            showTestIds ? { 'data-testid': 'daterangepicker' } : undefined
          }
        />
      </div>
    )
  }
}

export const StandardRangeList: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

export const StandardRangeListLastMonthSelected: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'last-month'
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}
export const StandardRangeListCustomSelected: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom'
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

/**
 * Regression guard: in the custom-range layout the Clear (X) button is nested
 * inside a react-aria `DateRangePicker`, whose group swallows the native
 * Enter/Space→click. The button must still be operable by keyboard (Enter and
 * Space), not just by mouse. `onClear` returns `false` so activation is recorded
 * without mutating the value, letting us fire all three interactions in a row.
 */
export const ClearButtonKeyboardActivation: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    },
    onClear: fn(() => false)
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const clearButton = await canvas.findByTestId(
      DatePickerSelectors.clearButton.button
    )

    clearButton.focus()
    await expect(clearButton).toHaveFocus()

    // Enter must activate the clear button (the reported failure).
    await userEvent.keyboard('{Enter}')
    await expect(args.onClear).toHaveBeenCalledTimes(1)

    // Space must activate it too.
    await userEvent.keyboard(' ')
    await expect(args.onClear).toHaveBeenCalledTimes(2)

    // Mouse click continues to work.
    await userEvent.click(clearButton)
    await expect(args.onClear).toHaveBeenCalledTimes(3)
  }
}

export const StandardRangeListGroupByYear: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    groupByYear: true,
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}
export const StandardRangeListCustomDateFormat: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    dateFormatter: (date: DateValue | null, locale?: string) => {
      if (!date) return 'NONE'
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      const finalLocale = getSafeLocale(locale)

      return date.toDate(tz).toLocaleDateString(finalLocale, {
        month: '2-digit',
        day: '2-digit',
        year: '2-digit'
      })
    },
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: play
}

export const StandardRangeListCustomDateRangeFormat: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    dateRangeFormat: '{start} through {end}',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return render(args, context, 360)
  },
  play: play
}

export const StandardRangeListControlledValue: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'last-quarter'
  },
  render: (args, context) => {
    const lastQuarter =
      BASIC_DATE_RANGE_PICKER_STANDARD_RANGES.find(
        range => range.id === 'last-quarter'
      )?.range || null
    const [value, setValue] = useState<RangeValue<DateValue> | null>(
      lastQuarter
    )
    args.value = value
    args.onChange = (newValue: RangeValue<DateValue> | null) => {
      setValue(newValue)
    }
    const picker = render(args, context, 360)
    return (
      <div>
        {picker}
        <div className="flex flex-col gap-4 mt-4 p-4 border rounded bg-muted">
          <TextField
            value={value?.start?.toString()}
            label="Start Date"
            isReadOnly
          />
          <TextField
            value={value?.end?.toString()}
            label="End Date"
            isReadOnly
          />
        </div>
      </div>
    )
  },
  play: play
}

export const SubVariantPrimary: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    subVariant: 'primary',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return render(args, context, 360)
  },
  play: play
}

export const SubVariantSecondary: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    subVariant: 'secondary',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return render(args, context, 360)
  },
  play: play
}

export const SubVariantDestructive: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    subVariant: 'destructive',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return render(args, context, 360)
  },
  play: play
}

export const WithoutRangesSubVariants: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    label: 'Select Date Range',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return (
      <div className="space-y-8">
        <div>
          <h3 className="text-sm font-medium mb-2">Primary Variant</h3>
          {render({ ...args, subVariant: 'primary' }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Secondary Variant</h3>
          {render({ ...args, subVariant: 'secondary' }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Destructive Variant</h3>
          {render({ ...args, subVariant: 'destructive' }, context, 360)}
        </div>
      </div>
    )
  }
}

export const SubVariantPrimaryOverrideTextColor: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    subVariant: 'primary',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    },
    triggerTextClassName: 'text-purple-500 font-bold'
  },
  render: (args, context) => {
    return render(args, context, 360)
  },
  play: play
}

export const SubVariantPrimaryOverrideTextColorNoPredefinedRanges: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    defaultRangeId: 'custom',
    subVariant: 'primary',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    },
    triggerTextClassName: 'text-purple-500 font-bold'
  },
  render: (args, context) => {
    return render(args, context, 360)
  },
  play: play
}
export const SubVariantPrimaryTextVariantText: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    subVariant: 'primary',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    },
    textVariant: 'text'
  },
  render: (args, context) => {
    return render(args, context, 360)
  },
  play: play
}

export const SizeVariants: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    label: 'Select Date Range',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    },
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom'
  },
  render: (args, context) => {
    return (
      <div className="space-y-8">
        <div>
          <h3 className="text-sm font-medium mb-2">Undefined Size</h3>
          {render({ ...args }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Small Size</h3>
          {render({ ...args, size: 'sm' }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Medium Size</h3>
          {render({ ...args, size: 'md' }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Large Size</h3>
          {render({ ...args, size: 'lg' }, context, 360)}
        </div>
      </div>
    )
  }
}

export const SizeVariantsDefaultRangeId: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    label: 'Select Date Range',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    },
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES
  },
  render: (args, context) => {
    return (
      <div className="space-y-8">
        <div>
          <h3 className="text-sm font-medium mb-2">Undefined Size</h3>
          {render({ ...args }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Small Size</h3>
          {render({ ...args, size: 'sm' }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Medium Size</h3>
          {render({ ...args, size: 'md' }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Large Size</h3>
          {render({ ...args, size: 'lg' }, context, 360)}
        </div>
      </div>
    )
  }
}

export const SizeVariantsWithoutRanges: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    label: 'Select Date Range',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return (
      <div className="space-y-8">
        <div>
          <h3 className="text-sm font-medium mb-2">Undefined Size</h3>
          {render({ ...args }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Small Size</h3>
          {render({ ...args, size: 'sm' }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Medium Size</h3>
          {render({ ...args, size: 'md' }, context, 360)}
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Large Size</h3>
          {render({ ...args, size: 'lg' }, context, 360)}
        </div>
      </div>
    )
  }
}
export const SmallSize: StoryObj<typeof BasicDateRangePicker<StandardRangeId>> =
  {
    args: {
      label: 'Date Range',
      size: 'sm',
      ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
      defaultRangeId: 'custom',
      defaultValue: {
        start: parseDate('2025-04-10'),
        end: parseDate('2025-04-16')
      }
    },
    render: (args, context) => {
      return render(args, context, 320)
    },
    play: play
  }

export const LargeSize: StoryObj<typeof BasicDateRangePicker<StandardRangeId>> =
  {
    args: {
      label: 'Date Range',
      size: 'lg',
      ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
      defaultRangeId: 'custom',
      defaultValue: {
        start: parseDate('2025-04-10'),
        end: parseDate('2025-04-16')
      }
    },
    render: (args, context) => {
      return render(args, context, 400)
    },
    play: play
  }

export const SizesWithVariants: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    defaultRangeId: 'custom',
    defaultValue: {
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    }
  },
  render: (args, context) => {
    return (
      <div className="space-y-12">
        <div>
          <h3 className="text-md font-bold mb-2">Small Size</h3>
          <div className="space-y-8">
            <div>
              <h4 className="text-xs font-medium mb-2">Primary Variant</h4>
              {render(
                {
                  ...args,
                  size: 'sm',
                  subVariant: 'primary',
                  label: 'Small Primary'
                },
                context,
                320
              )}
            </div>
            <div>
              <h4 className="text-xs font-medium mb-2">Secondary Variant</h4>
              {render(
                {
                  ...args,
                  size: 'sm',
                  subVariant: 'secondary',
                  label: 'Small Secondary'
                },
                context,
                320
              )}
            </div>
            <div>
              <h4 className="text-xs font-medium mb-2">Destructive Variant</h4>
              {render(
                {
                  ...args,
                  size: 'sm',
                  subVariant: 'destructive',
                  label: 'Small Destructive'
                },
                context,
                320
              )}
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-md font-bold mb-2">Large Size</h3>
          <div className="space-y-8">
            <div>
              <h4 className="text-xs font-medium mb-2">Primary Variant</h4>
              {render(
                {
                  ...args,
                  size: 'lg',
                  subVariant: 'primary',
                  label: 'Large Primary'
                },
                context,
                400
              )}
            </div>
            <div>
              <h4 className="text-xs font-medium mb-2">Secondary Variant</h4>
              {render(
                {
                  ...args,
                  size: 'lg',
                  subVariant: 'secondary',
                  label: 'Large Secondary'
                },
                context,
                400
              )}
            </div>
            <div>
              <h4 className="text-xs font-medium mb-2">Destructive Variant</h4>
              {render(
                {
                  ...args,
                  size: 'lg',
                  subVariant: 'destructive',
                  label: 'Large Destructive'
                },
                context,
                400
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }
}

/**
 * Demonstrates the customRangeLabel prop which allows customizing the label
 * displayed for the "Custom Range" option in the dropdown and when no specific
 * date range is selected.
 *
 * This story shows three scenarios:
 * 1. Default behavior (no customRangeLabel) - shows "Custom Range"
 * 2. Custom label when no range is selected - shows custom text
 * 3. Custom label with selected range - shows the custom text when custom range is not selected, and formatted dates when selected
 */
export const CustomRangeLabel: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    label: 'Date Range Picker'
  },
  render: (args, context) => {
    const [selectionLog, setSelectionLog] = useState<string[]>([])

    const addToLog = (message: string) => {
      const timestamp = new Date().toLocaleTimeString()
      setSelectionLog(prev => [...prev, `${timestamp}: ${message}`])
    }

    return (
      <div className="space-y-6 p-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Default Custom Range Label
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                Uses the default "Custom Range" label in the dropdown.
              </p>
              <BasicDateRangePicker
                {...args}
                defaultRangeId="custom"
                onSelectedRangeChange={selectedRange => {
                  addToLog(
                    `Default - Selected: "${
                      typeof selectedRange.label === 'function'
                        ? selectedRange.label({
                            range: null,
                            isSelected: false,
                            customRangeLabel: undefined
                          })
                        : selectedRange.label || selectedRange.id
                    }"`
                  )
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-default-label'
                }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Custom Range Label - "Pick Your Dates"
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                Shows "Pick Your Dates" instead of "Custom Range" in the
                dropdown.
              </p>
              <BasicDateRangePicker
                {...args}
                defaultRangeId="custom"
                customRangeLabel="Pick Your Dates"
                onSelectedRangeChange={selectedRange => {
                  addToLog(
                    `Custom Label - Selected: "${
                      typeof selectedRange.label === 'function'
                        ? selectedRange.label({
                            range: null,
                            isSelected: false,
                            customRangeLabel: 'Pick Your Dates'
                          })
                        : selectedRange.label || selectedRange.id
                    }"`
                  )
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-custom-label'
                }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-2">
                Custom Label with Pre-selected Range
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                Shows custom label "Select Date Period" with a pre-selected
                range.
              </p>
              <BasicDateRangePicker
                {...args}
                defaultRangeId="custom"
                customRangeLabel="Select Date Period"
                defaultValue={{
                  start: parseDate('2025-04-10'),
                  end: parseDate('2025-04-16')
                }}
                onSelectedRangeChange={selectedRange => {
                  addToLog(
                    `Pre-selected - Selected: "${
                      typeof selectedRange.label === 'function'
                        ? selectedRange.label({
                            range: {
                              start: parseDate('2025-04-10'),
                              end: parseDate('2025-04-16')
                            },
                            isSelected: true,
                            customRangeLabel: 'Select Date Period'
                          })
                        : selectedRange.label || selectedRange.id
                    }"`
                  )
                }}
                wrapperProps={{
                  'data-testid': 'daterangepicker-preselected-custom-label'
                }}
              />
            </div>
          </div>
        </div>

        {selectionLog.length > 0 && (
          <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-medium text-gray-900 mb-2">
              Range Selection Event Log:
            </h4>
            <div className="space-y-1 text-xs text-gray-700 max-h-32 overflow-y-auto">
              {selectionLog.map(entry => (
                <div key={entry} className="font-mono">
                  {entry}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSelectionLog([])}
              className="mt-2 text-xs text-blue-600 hover:text-blue-800"
            >
              Clear Log
            </button>
          </div>
        )}

        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">How to test:</h4>
          <ol className="text-sm text-blue-800 space-y-1">
            <li>1. Click the dropdown arrow on each date picker above</li>
            <li>
              2. Observe the different labels for the "Custom Range" option:
            </li>
            <li className="ml-4">
              • Left picker: Shows "Custom Range" (default)
            </li>
            <li className="ml-4">
              • Middle picker: Shows "Pick Your Dates" (custom label)
            </li>
            <li className="ml-4">
              • Right picker: Shows "Select Date Period" (custom label with
              pre-selected range)
            </li>
            <li>
              3. Select different ranges to see how the custom labels work
            </li>
            <li>
              4. When a custom range is selected and has actual dates, it shows
              the formatted date range
            </li>
            <li>
              5. When switching back to custom range without dates, it shows the
              custom label
            </li>
            <li>6. Check the event log to see the label values being used</li>
            <li className="text-xs text-blue-600 mt-2">
              💡 Tip: The customRangeLabel prop only affects the display text
              when no specific date range is selected in custom mode.
            </li>
          </ol>
        </div>
      </div>
    )
  }
}

export const FullyControlled: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  args: {
    ranges: BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
    label: 'Fully Controlled Date Range Picker'
  },
  render: (args, context) => {
    const [value, setValue] = useState<RangeValue<DateValue> | null>({
      start: parseDate('2025-04-10'),
      end: parseDate('2025-04-16')
    })
    const [selectedRangeId, setSelectedRangeId] =
      useState<StandardRangeId>('custom')
    const [defaultRangeId, setDefaultRangeId] =
      useState<StandardRangeId>('last-7-days')
    const [resetRangeOnClear, setResetRangeOnClear] = useState<boolean>(true)
    const [defaultValue, setDefaultValue] =
      useState<RangeValue<DateValue> | null>({
        start: parseDate('2025-05-01'),
        end: parseDate('2025-05-31')
      })

    // Memoize defaultRangeId to prevent unnecessary re-renders
    const memoizedDefaultRangeId = useMemo(
      () => defaultRangeId,
      [defaultRangeId]
    )

    const [changeLog, setChangeLog] = useState<string[]>([])

    const addToLog = (message: string) => {
      const timestamp = new Date().toLocaleTimeString()
      setChangeLog(prev => [...prev, `${timestamp}: ${message}`])
    }

    // Handle value changes from the date picker
    const handleValueChange = (newValue: RangeValue<DateValue> | null) => {
      setValue(newValue)
      if (newValue) {
        addToLog(
          `✅ Date range changed to: ${newValue.start.toString()} - ${newValue.end.toString()}`
        )
      } else {
        addToLog('✅ Date range cleared')
      }
    }

    // Handle range selection changes from the date picker
    const handleSelectedRangeChange = (selectedRange: any) => {
      // In controlled mode, we update our external state
      setSelectedRangeId(selectedRange.id)
      addToLog(
        `✅ Range selection changed to: "${selectedRange.label || selectedRange.id}" (ID: ${selectedRange.id})`
      )
    }

    // Find the current range by ID
    const getCurrentRange = () => {
      return BASIC_DATE_RANGE_PICKER_STANDARD_RANGES.find(
        range => range.id === selectedRangeId
      )
    }

    // External control functions - these now work perfectly!
    const setTodayRange = () => {
      const today = parseDate(new Date().toISOString().split('T')[0])
      setValue({ start: today, end: today })
      addToLog('🎛️ External control: Set value to today (rangeId unchanged)')
    }

    const setLastWeekRange = () => {
      const lastWeekRange = BASIC_DATE_RANGE_PICKER_STANDARD_RANGES.find(
        r => r.id === 'last-7-days'
      )
      if (lastWeekRange?.range) {
        setValue(lastWeekRange.range)
        addToLog(
          '🎛️ External control: Set value to last 7 days range (rangeId unchanged)'
        )
      }
    }

    const setLastMonthRange = () => {
      const lastMonthRange = BASIC_DATE_RANGE_PICKER_STANDARD_RANGES.find(
        r => r.id === 'last-month'
      )
      if (lastMonthRange?.range) {
        setValue(lastMonthRange.range)
        addToLog(
          '🎛️ External control: Set value to last month range (rangeId unchanged)'
        )
      }
    }

    const setCustomRange = () => {
      setValue({
        start: parseDate('2025-06-01'),
        end: parseDate('2025-06-30')
      })
      addToLog(
        '🎛️ External control: Set value to custom June 2025 range (rangeId unchanged)'
      )
    }

    const clearRange = () => {
      setValue(null)
      addToLog('🎛️ External control: Cleared value (rangeId unchanged)')
    }

    return (
      <div className="space-y-6 p-4">
        {/* Success Banner */}
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
          <h4 className="font-medium text-green-900 mb-2">
            ✅ Fully Controlled Behavior
          </h4>
          <p className="text-sm text-green-800">
            The component now supports full external control via both{' '}
            <code className="bg-green-200 px-1 rounded">value</code> and
            <code className="bg-green-200 px-1 rounded">rangeId</code> props.
            The UI updates perfectly when external state changes!
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-3">
          {/* Fully Controlled Date Range Picker */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">
              Fully Controlled Date Range Picker
            </h3>
            <BasicDateRangePicker
              {...args}
              value={value}
              rangeId={selectedRangeId}
              defaultRangeId={memoizedDefaultRangeId}
              defaultValue={defaultValue}
              resetRangeOnClear={resetRangeOnClear}
              onChange={handleValueChange}
              onSelectedRangeChange={handleSelectedRangeChange}
              wrapperProps={{
                'data-testid': 'fully-controlled-daterangepicker'
              }}
            />

            {/* Current State Display */}
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
              <h4 className="text-sm font-medium text-gray-900 mb-2">
                Current State:
              </h4>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-medium">Controlled Range ID:</span>{' '}
                  <code className="bg-gray-200 px-2 py-1 rounded text-xs">
                    {selectedRangeId}
                  </code>
                </div>
                <div>
                  <span className="font-medium">Default Range ID:</span>{' '}
                  <code className="bg-blue-200 px-2 py-1 rounded text-xs">
                    {defaultRangeId}
                  </code>
                  <span className="text-xs text-gray-500 ml-2">
                    (affects clear button behavior)
                  </span>
                </div>
                <div>
                  <span className="font-medium">Default Value:</span>{' '}
                  {defaultValue ? (
                    <span className="text-xs">
                      {defaultValue.start.toString()} to{' '}
                      {defaultValue.end.toString()}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-500">
                      No default value
                    </span>
                  )}
                  <span className="text-xs text-gray-500 ml-2">
                    (initial value when switching to custom range)
                  </span>
                </div>
                <div>
                  <span className="font-medium">Reset Range On Clear:</span>{' '}
                  <code className="bg-purple-200 px-2 py-1 rounded text-xs">
                    {resetRangeOnClear.toString()}
                  </code>
                  <span className="text-xs text-gray-500 ml-2">
                    (whether to reset to default range when clearing)
                  </span>
                </div>
                <div>
                  <span className="font-medium">Date Range:</span>{' '}
                  {value ? (
                    <span>
                      {value.start.toString()} to {value.end.toString()}
                    </span>
                  ) : (
                    <span className="text-gray-500">No range selected</span>
                  )}
                </div>
                <div>
                  <span className="font-medium">Range Label:</span> {(() => {
                    const currentRange = getCurrentRange()
                    const label = currentRange?.label
                    if (typeof label === 'function') {
                      return label({
                        range: value,
                        isSelected: true,
                        locale: 'en-US',
                        dateFormatter: undefined,
                        dateRangeFormat: undefined,
                        groupByYear: false,
                        customRangeLabel: undefined
                      })
                    }
                    return label || 'Custom Range'
                  })()}
                </div>
              </div>
            </div>
          </div>

          {/* Default Values Only Date Range Picker */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">
              Default Values Only (Uncontrolled)
            </h3>
            <BasicDateRangePicker
              {...args}
              label="Default Values Only Date Range Picker"
              defaultRangeId={memoizedDefaultRangeId}
              defaultValue={defaultValue}
              resetRangeOnClear={resetRangeOnClear}
              onChange={(newValue: RangeValue<DateValue> | null) => {
                if (newValue) {
                  addToLog(
                    `🎯 Uncontrolled: Date range changed to: ${newValue.start.toString()} - ${newValue.end.toString()}`
                  )
                } else {
                  addToLog('🎯 Uncontrolled: Date range cleared')
                }
              }}
              onSelectedRangeChange={selectedRange => {
                addToLog(
                  `🎯 Uncontrolled: Range selection changed to: "${selectedRange.label || selectedRange.id}" (ID: ${selectedRange.id})`
                )
              }}
              wrapperProps={{
                'data-testid': 'uncontrolled-daterangepicker'
              }}
            />

            {/* Info Display */}
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <h4 className="text-sm font-medium text-green-900 mb-2">
                Uncontrolled Behavior:
              </h4>
              <div className="space-y-2 text-sm text-green-800">
                <div>
                  <span className="font-medium">Default Range ID:</span>{' '}
                  <code className="bg-green-200 px-2 py-1 rounded text-xs">
                    {defaultRangeId}
                  </code>
                </div>
                <div>
                  <span className="font-medium">Default Value:</span>{' '}
                  {defaultValue ? (
                    <span className="text-xs">
                      {defaultValue.start.toString()} to{' '}
                      {defaultValue.end.toString()}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-500">
                      No default value
                    </span>
                  )}
                </div>
                <div>
                  <span className="font-medium">Reset Range On Clear:</span>{' '}
                  <code className="bg-green-200 px-2 py-1 rounded text-xs">
                    {resetRangeOnClear.toString()}
                  </code>
                </div>
                <div className="text-xs">
                  ℹ️ This picker manages its own internal state and only uses the
                  default values. It will initialize with the defaultRangeId and
                  respect the resetRangeOnClear setting. When switching to
                  custom range, it will use the defaultValue if provided.
                </div>
                <div className="text-xs">
                  🎯 Changes to this picker will appear in the event log with
                  the "Uncontrolled" prefix.
                </div>
              </div>
            </div>
          </div>

          {/* External Controls - Quick Actions */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Quick Actions</h3>
            <p className="text-sm text-gray-600">
              Test external control with preset values:
            </p>

            <div className="space-y-3 space-x-1">
              <BasicMenu
                label="value"
                variant="default"
                size="sm"
                iconBefore={null}
                iconAfter={<ChevronDown size={16} />}
              >
                <MenuItem onAction={setTodayRange}>Set Today</MenuItem>
                <MenuItem onAction={setLastWeekRange}>Set Last 7 Days</MenuItem>
                <MenuItem onAction={setLastMonthRange}>Set Last Month</MenuItem>
                <MenuItem onAction={setCustomRange}>Set Custom June</MenuItem>
                <MenuItem onAction={clearRange}>Clear Range</MenuItem>
              </BasicMenu>
              <BasicMenu
                label="rangeId"
                variant="default"
                size="sm"
                iconBefore={null}
                iconAfter={<ChevronDown size={16} />}
              >
                <MenuItem
                  onAction={() => {
                    setSelectedRangeId('last-7-days')
                    addToLog('🎛️ Set rangeId to "last-7-days"')
                  }}
                >
                  last-7-days
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setSelectedRangeId('last-month')
                    addToLog('🎛️ Set rangeId to "last-month"')
                  }}
                >
                  last-month
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setSelectedRangeId('this-month')
                    addToLog('🎛️ Set rangeId to "this-month"')
                  }}
                >
                  this-month
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setSelectedRangeId('this-quarter')
                    addToLog('🎛️ Set rangeId to "this-quarter"')
                  }}
                >
                  this-quarter
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setSelectedRangeId('last-quarter')
                    addToLog('🎛️ Set rangeId to "last-quarter"')
                  }}
                >
                  last-quarter
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setSelectedRangeId('custom')
                    addToLog('🎛️ Set rangeId to "custom"')
                  }}
                >
                  custom
                </MenuItem>
              </BasicMenu>
            </div>
            <div className="space-y-3 space-x-1">
              <BasicMenu
                label="defaultValue"
                variant="outline"
                size="sm"
                iconBefore={null}
                iconAfter={<ChevronDown size={16} />}
              >
                <MenuItem
                  onAction={() => {
                    const newDefault = {
                      start: parseDate('2025-01-01'),
                      end: parseDate('2025-01-31')
                    }
                    setDefaultValue(newDefault)
                    addToLog('🎛️ Set defaultValue to January 2025')
                  }}
                >
                  January 2025
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    const newDefault = {
                      start: parseDate('2025-05-01'),
                      end: parseDate('2025-05-31')
                    }
                    setDefaultValue(newDefault)
                    addToLog('🎛️ Set defaultValue to May 2025')
                  }}
                >
                  May 2025
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setDefaultValue(null)
                    addToLog('🎛️ Cleared defaultValue')
                  }}
                >
                  Clear Default
                </MenuItem>
              </BasicMenu>

              <BasicMenu
                label="defaultRangeId"
                variant="outline"
                size="sm"
                icon={null}
                iconAfter={<ChevronDown size={16} />}
              >
                <MenuItem
                  onAction={() => {
                    setDefaultRangeId('last-7-days')
                    addToLog('🎛️ Changed defaultRangeId to "last-7-days"')
                  }}
                >
                  Last 7 Days
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setDefaultRangeId('last-month')
                    addToLog('🎛️ Changed defaultRangeId to "last-month"')
                  }}
                >
                  Last Month
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setDefaultRangeId('custom')
                    addToLog('🎛️ Changed defaultRangeId to "custom"')
                  }}
                >
                  Custom
                </MenuItem>
                <MenuItem
                  onAction={() => {
                    setDefaultRangeId('this-month')
                    addToLog('🎛️ Changed defaultRangeId to "this-month"')
                  }}
                >
                  This Month
                </MenuItem>
              </BasicMenu>
              {/* Reset Range On Clear Control */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-900">Options:</h4>
                <div className="flex items-center space-x-3">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={resetRangeOnClear}
                      onChange={e => {
                        setResetRangeOnClear(e.target.checked)
                        addToLog(
                          `🎛️ Changed resetRangeOnClear to ${e.target.checked}`
                        )
                      }}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="ml-2 text-xs text-gray-700">
                      Reset range on clear
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Manual Controls */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Manual Input</h3>
            <p className="text-sm text-gray-600">
              Directly edit dates and defaultValue:
            </p>

            <div className="space-y-3">
              {/* Form Controls for Manual Input */}
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-gray-900">value:</h4>
                <div className="flex items-center gap-2">
                  <TextField
                    value={value?.start?.toString() || ''}
                    onChange={newStart => {
                      try {
                        const startDate = parseDate(newStart)
                        setValue(prev => ({
                          start: startDate,
                          end: prev?.end || startDate
                        }))
                        setSelectedRangeId('custom')
                        addToLog(
                          `✅ Manual input: Start date set to ${newStart}`
                        )
                      } catch {
                        // Invalid date, ignore
                      }
                    }}
                    placeholder="YYYY-MM-DD"
                  />
                  <span className="text-gray-500">—</span>
                  <TextField
                    value={value?.end?.toString() || ''}
                    onChange={newEnd => {
                      try {
                        const endDate = parseDate(newEnd)
                        setValue(prev => ({
                          start: prev?.start || endDate,
                          end: endDate
                        }))
                        setSelectedRangeId('custom')
                        addToLog(`✅ Manual input: End date set to ${newEnd}`)
                      } catch {
                        // Invalid date, ignore
                      }
                    }}
                    placeholder="YYYY-MM-DD"
                  />
                </div>
              </div>

              {/* Default Value Controls */}
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-gray-900">
                  defaultValue:
                </h4>

                <div className="flex items-center gap-2">
                  <TextField
                    value={defaultValue?.start?.toString() || ''}
                    onChange={newStart => {
                      try {
                        const startDate = parseDate(newStart)
                        setDefaultValue(prev => ({
                          start: startDate,
                          end: prev?.end || startDate
                        }))
                        addToLog(`🎛️ Set defaultValue start date to ${newStart}`)
                      } catch {
                        // Invalid date, ignore
                      }
                    }}
                    placeholder="YYYY-MM-DD"
                  />
                  <span className="text-gray-500">—</span>
                  <TextField
                    value={defaultValue?.end?.toString() || ''}
                    onChange={newEnd => {
                      try {
                        const endDate = parseDate(newEnd)
                        setDefaultValue(prev => ({
                          start: prev?.start || endDate,
                          end: endDate
                        }))
                        addToLog(`🎛️ Set defaultValue end date to ${newEnd}`)
                      } catch {
                        // Invalid date, ignore
                      }
                    }}
                    placeholder="YYYY-MM-DD"
                  />
                </div>

                <p className="text-xs text-purple-600 font-medium">
                  💡 Switch from any range to "Custom Range" to see defaultValue
                  in action!
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Change Log */}
        {changeLog.length > 0 && (
          <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-medium text-gray-900 mb-2">
              Event Log:
            </h4>
            <div className="space-y-1 text-xs text-gray-700 max-h-32 overflow-y-auto">
              {changeLog.map(entry => (
                <div key={entry} className="font-mono">
                  {entry}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setChangeLog([])}
              className="mt-2 text-xs text-blue-600 hover:text-blue-800"
            >
              Clear Log
            </button>
          </div>
        )}

        {/* Instructions */}
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">
            Fully Controlled Behavior:
          </h4>
          <div className="text-sm text-blue-800 space-y-2">
            <div>
              <strong>✅ New rangeId prop capabilities:</strong>
              <ul className="list-disc list-inside ml-4 space-y-1">
                <li>
                  External control of which range is selected in the dropdown
                </li>
                <li>
                  Perfect synchronization between date values and range
                  selection
                </li>
                <li>
                  Bidirectional control - external changes update the UI
                  correctly
                </li>
                <li>
                  Works alongside existing value prop for complete control
                </li>
              </ul>
            </div>
            <div>
              <strong>🚀 How it works:</strong>
              <ul className="list-disc list-inside ml-4 space-y-1">
                <li>
                  <code>value</code> prop controls the selected date range
                </li>
                <li>
                  <code>rangeId</code> prop controls which range option is
                  selected
                </li>
                <li>
                  <code>defaultValue</code> prop sets the initial value when
                  switching to custom range
                </li>
                <li>
                  <code>onChange</code> reports date range changes
                </li>
                <li>
                  <code>onSelectedRangeChange</code> reports range selection
                  changes
                </li>
                <li>
                  <code>defaultRangeId</code> controls which range gets selected
                  when clearing or when component initializes
                </li>
              </ul>
            </div>
            <div>
              <strong>🎯 defaultRangeId vs rangeId:</strong>
              <ul className="list-disc list-inside ml-4 space-y-1">
                <li>
                  <code>rangeId</code> is for full external control - completely
                  overrides internal state
                </li>
                <li>
                  <code>defaultRangeId</code> sets the fallback/default when
                  clearing or initializing
                </li>
                <li>
                  When both are provided, <code>rangeId</code> takes precedence
                  for current selection
                </li>
                <li>
                  Try changing <code>defaultRangeId</code> above, then click
                  "Clear Range" to see the difference!
                </li>
              </ul>
            </div>
            <div>
              <strong>� Usage pattern:</strong>
              <p className="ml-4">
                Use both <code>value</code> and <code>rangeId</code> props
                together for full control, or use them independently as needed.
                The component automatically handles synchronization.
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }
}

// ── Two-calendar (multi-month) stories ───────────────────────────────────────
// react-aria only lets you select dates inside a calendar's visible range, so a
// single-month view disables the adjacent-month filler days (you must page to
// the next month first — the AI-14482 complaint). Rendering two months widens
// the visible range so early-next-month dates are directly selectable.

// Anchor the opened calendar to a fixed month so the tests are independent of
// the current date. With a January start the two-month view shows Jan | Feb.
const TWO_MONTH_ANCHOR = {
  start: parseDate('2025-01-10'),
  end: parseDate('2025-01-20')
}

const openCalendar = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  const body = within(document.body)
  const user = userEvent.setup()

  await user.click(
    canvas.getByTestId(DatePickerSelectors.calendarTriggerButton.button)
  )
  await body.findByTestId(
    DatePickerSelectors.simpleDateRangePicker.rangeCalendar,
    {},
    { timeout: 3000 }
  )

  return { canvas, body, user }
}

/**
 * Default two-month range calendar. Selecting an early-next-month date works
 * without paging because the next month is already visible on the right.
 */
export const TwoMonthCalendar: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(
      TWO_MONTH_ANCHOR
    )

    return (
      <div style={{ width: 680 }} data-testid="daterangepicker">
        <BasicDateRangePicker
          buttonAriaLabel="Open calendar"
          numberOfMonths={2}
          independentMonths={false}
          value={range}
          onChange={setRange}
        />
        <div data-testid="selected-range">
          {range
            ? `${range.start.toString()} to ${range.end.toString()}`
            : 'none'}
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { canvas, body, user } = await openCalendar(canvasElement)

    // ── Two month grids are rendered, labelled January and February ──────────
    const grids = body.getAllByTestId(CalendarSelectors.calendar.grid)
    expect(grids, 'Two month grids should render side by side').toHaveLength(2)
    expect(
      body.getByTestId(CalendarSelectors.calendar.monthSelect).textContent
    ).toContain('January')
    expect(
      body.getByTestId(`${CalendarSelectors.calendar.monthSelect}-1`)
        .textContent
    ).toContain('February')

    // ── Select a start date in the first month and an end date in the SECOND
    // month. The February date is only reachable without paging because of the
    // two-calendar view — this is the core AI-14482 fix. ─────────────────────
    await user.click(within(grids[0]).getByText('10'))
    await user.click(within(grids[1]).getByText('7'))

    await waitFor(() =>
      expect(
        canvas.getByTestId('selected-range').textContent,
        'Range should span from January into the directly-selected February date'
      ).toBe('2025-01-10 to 2025-02-07')
    )
  }
}

/**
 * Opting out of the two-calendar view with `numberOfMonths={1}` restores the
 * classic single-month calendar.
 */
export const SingleMonthCalendarOptOut: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(
      TWO_MONTH_ANCHOR
    )

    return (
      <div style={{ width: 360 }} data-testid="daterangepicker">
        <BasicDateRangePicker
          buttonAriaLabel="Open calendar"
          numberOfMonths={1}
          value={range}
          onChange={setRange}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { body } = await openCalendar(canvasElement)

    // ── Only one grid, and no second-month heading ───────────────────────────
    expect(
      body.getAllByTestId(CalendarSelectors.calendar.grid),
      'A single month grid should render when numberOfMonths=1'
    ).toHaveLength(1)
    expect(
      body.queryByTestId(`${CalendarSelectors.calendar.monthSelect}-1`),
      'There should be no second-month heading in single-month mode'
    ).toBeNull()
  }
}

/**
 * With `numberOfMonths` omitted the calendar is responsive: two months on
 * desktop widths and one on mobile (below 768px).
 */
export const ResponsiveCalendar: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(
      TWO_MONTH_ANCHOR
    )

    return (
      <div style={{ width: 680 }} data-testid="daterangepicker">
        <BasicDateRangePicker
          buttonAriaLabel="Open calendar"
          value={range}
          onChange={setRange}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { body } = await openCalendar(canvasElement)

    // The smart layout stacks below when there's vertical room and shows two
    // months when the viewport is wide enough (>= ~560px). The test runner's
    // viewport is tall and wide, so expect two months here; narrower viewports
    // would collapse to one.
    const expectedMonths = window.innerWidth >= 560 ? 2 : 1
    expect(
      body.getAllByTestId(CalendarSelectors.calendar.grid),
      `Responsive calendar should show ${expectedMonths} month(s) at width ${window.innerWidth}`
    ).toHaveLength(expectedMonths)
  }
}

/**
 * Verifies the shared navigation for the two-month view: a single Previous/Next
 * pair steps the whole window by exactly one month (`pageBehavior="single"`) and
 * each grid keeps its own offset month label.
 */
export const TwoMonthCalendarNavigation: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(
      TWO_MONTH_ANCHOR
    )

    return (
      <div style={{ width: 680 }} data-testid="daterangepicker">
        <BasicDateRangePicker
          buttonAriaLabel="Open calendar"
          numberOfMonths={2}
          independentMonths={false}
          value={range}
          onChange={setRange}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { body, user } = await openCalendar(canvasElement)

    const firstMonthLabel = () =>
      body.getByTestId(CalendarSelectors.calendar.monthSelect).textContent
    const secondMonthLabel = () =>
      body.getByTestId(`${CalendarSelectors.calendar.monthSelect}-1`)
        .textContent

    // Opens anchored on January | February.
    expect(firstMonthLabel()).toContain('January')
    expect(secondMonthLabel()).toContain('February')

    // Exactly one Previous and one Next button across the two headings.
    expect(
      body.getAllByTestId(CalendarSelectors.calendar.nextButton)
    ).toHaveLength(1)
    expect(
      body.getAllByTestId(CalendarSelectors.calendar.previousButton)
    ).toHaveLength(1)

    // Next advances the window by ONE month → February | March.
    await user.click(body.getByTestId(CalendarSelectors.calendar.nextButton))
    await waitFor(() => expect(firstMonthLabel()).toContain('February'))
    expect(secondMonthLabel()).toContain('March')

    // Previous steps back one month at a time → back to January | February.
    await user.click(
      body.getByTestId(CalendarSelectors.calendar.previousButton)
    )
    await waitFor(() => expect(firstMonthLabel()).toContain('January'))
    expect(secondMonthLabel()).toContain('February')
  }
}

/**
 * Picking a year from the SECOND month's dropdown (which is portaled out of the
 * calendar popover so it is never clipped) shifts the whole window so that
 * chosen month/year lands in the second grid.
 */
export const TwoMonthCalendarOffsetDropdown: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(
      TWO_MONTH_ANCHOR
    )

    return (
      <div style={{ width: 680 }} data-testid="daterangepicker">
        <BasicDateRangePicker
          buttonAriaLabel="Open calendar"
          numberOfMonths={2}
          independentMonths={false}
          value={range}
          onChange={setRange}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { body, user } = await openCalendar(canvasElement)

    // Open the SECOND month's year dropdown (February 2025) and choose 2027.
    await user.click(
      body.getByTestId(`${CalendarSelectors.calendar.yearSelect}-1`)
    )
    await user.click(await body.findByRole('option', { name: '2027' }))

    // The offset picker shifts the window so February lands in the second grid:
    // first grid → January 2027, second grid → February 2027.
    await waitFor(() =>
      expect(
        body.getByTestId(`${CalendarSelectors.calendar.yearSelect}-1`)
          .textContent
      ).toContain('2027')
    )
    expect(
      body.getByTestId(CalendarSelectors.calendar.monthSelect).textContent
    ).toContain('January')
    expect(
      body.getByTestId(CalendarSelectors.calendar.yearSelect).textContent
    ).toContain('2027')
    expect(
      body.getByTestId(`${CalendarSelectors.calendar.monthSelect}-1`)
        .textContent
    ).toContain('February')
  }
}

/**
 * The default two-month view navigates each calendar INDEPENDENTLY: every month
 * has its own Prev/Next and month/year dropdowns, so a long range can be picked
 * without paging month-by-month. The inward controls are blocked so the left
 * month can never reach or pass the right.
 */
export const IndependentTwoMonthCalendar: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(
      TWO_MONTH_ANCHOR
    )

    return (
      <div style={{ width: 680 }} data-testid="daterangepicker">
        <BasicDateRangePicker
          buttonAriaLabel="Open calendar"
          numberOfMonths={2}
          value={range}
          onChange={setRange}
        />
        <div data-testid="selected-range">
          {range
            ? `${range.start.toString()} to ${range.end.toString()}`
            : 'none'}
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { canvas, body, user } = await openCalendar(canvasElement)

    const firstMonthLabel = () =>
      body.getByTestId(CalendarSelectors.calendar.monthSelect).textContent
    const secondMonthLabel = () =>
      body.getByTestId(`${CalendarSelectors.calendar.monthSelect}-1`)
        .textContent
    const prevButtons = () =>
      body.getAllByTestId(CalendarSelectors.calendar.previousButton)
    const nextButtons = () =>
      body.getAllByTestId(CalendarSelectors.calendar.nextButton)

    // Opens anchored on January | February (derived from the selected range).
    expect(firstMonthLabel()).toContain('January')
    expect(secondMonthLabel()).toContain('February')

    // ── Each calendar has its OWN Prev/Next (independent navigation) ──────────
    expect(
      prevButtons(),
      'Each calendar has its own Previous button in independent mode'
    ).toHaveLength(2)
    expect(
      nextButtons(),
      'Each calendar has its own Next button in independent mode'
    ).toHaveLength(2)

    // ── Adjacent months: the inward controls are blocked so they can't meet ───
    expect(
      nextButtons()[0],
      "Left calendar's Next is blocked when the months are adjacent"
    ).toBeDisabled()
    expect(
      prevButtons()[1],
      "Right calendar's Previous is blocked when the months are adjacent"
    ).toBeDisabled()

    // ── Advance ONLY the right calendar; the left stays put ───────────────────
    await user.click(nextButtons()[1])
    await waitFor(() => expect(secondMonthLabel()).toContain('March'))
    await user.click(nextButtons()[1])
    await waitFor(() => expect(secondMonthLabel()).toContain('April'))
    expect(
      firstMonthLabel(),
      'Left calendar stays on January while the right navigates independently'
    ).toContain('January')

    // With the months apart, the inward controls unblock.
    expect(prevButtons()[1]).toBeEnabled()

    // ── Select a range spanning the two independent (non-adjacent) months ─────
    const grids = body.getAllByTestId(CalendarSelectors.calendar.grid)
    await user.click(within(grids[0]).getByText('15'))
    await user.click(within(grids[1]).getByText('10'))

    await waitFor(() =>
      expect(
        canvas.getByTestId('selected-range').textContent,
        'Range spans from January directly into the independently-navigated April'
      ).toBe('2025-01-15 to 2025-04-10')
    )
  }
}

/**
 * Each calendar's initial month can be configured independently via
 * `defaultVisibleMonths`. Here the left opens on June and the right on November,
 * regardless of the (empty) selected range or today's date.
 */
export const IndependentCalendarInitialMonths: StoryObj<
  typeof BasicDateRangePicker<StandardRangeId>
> = {
  render: function Render() {
    const [range, setRange] = useState<RangeValue<DateValue> | null>(null)

    return (
      <div style={{ width: 680 }} data-testid="daterangepicker">
        <BasicDateRangePicker
          buttonAriaLabel="Open calendar"
          numberOfMonths={2}
          defaultVisibleMonths={{
            start: parseDate('2025-06-01'),
            end: parseDate('2025-11-01')
          }}
          value={range}
          onChange={setRange}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { body } = await openCalendar(canvasElement)

    // Each calendar opens on its independently-configured initial month/year.
    expect(
      body.getByTestId(CalendarSelectors.calendar.monthSelect).textContent
    ).toContain('June')
    expect(
      body.getByTestId(CalendarSelectors.calendar.yearSelect).textContent
    ).toContain('2025')
    expect(
      body.getByTestId(`${CalendarSelectors.calendar.monthSelect}-1`)
        .textContent
    ).toContain('November')
    expect(
      body.getByTestId(`${CalendarSelectors.calendar.yearSelect}-1`).textContent
    ).toContain('2025')
  }
}
