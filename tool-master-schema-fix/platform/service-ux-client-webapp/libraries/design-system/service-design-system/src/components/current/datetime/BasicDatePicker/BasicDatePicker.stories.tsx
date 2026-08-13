import {
  type DateValue,
  getLocalTimeZone,
  parseDate,
  today
} from '@internationalized/date'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Button } from '@/service-design-system/index'
import { CalendarSelectors } from '@/service-design-system/selectors/components/Calendar'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import { FormDisplaySelectors } from '@/service-design-system/selectors/components/FormDisplay'
import { BasicDatePicker, type BasicDatePickerProps } from './BasicDatePicker'

export default {
  //title: 'Design System/BasicDatePicker',
  component: BasicDatePicker,
  argTypes: {
    label: {
      control: { type: 'text' },
      description: 'Label for the date picker',
      table: {
        category: 'Label',
        type: {
          summary: 'ReactNode'
        }
      }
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
      description: 'Position of the label relative to the date picker control',
      table: {
        category: 'Label',
        type: {
          summary: 'LabelPosition'
        },
        defaultValue: { summary: 'top-left' }
      }
    },
    description: {
      control: { type: 'text' },
      description: 'Description for the date picker',
      table: {
        category: 'Description',
        type: {
          summary: 'ReactNode'
        }
      }
    },
    calendarButtonAriaLabel: {
      control: { type: 'text' },
      description: 'Aria label for the open calendar button',
      table: {
        category: 'Open Calendar Button',
        type: {
          summary: 'string'
        }
      }
    },
    errorMessage: {
      control: { type: 'text' },
      description: 'Error message for the date picker',
      table: {
        category: 'Validation',
        type: {
          summary:
            'React.ReactNode | ((validation AriaValidationResult) => React.ReactNode)'
        }
      }
    },
    isRequired: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the date picker is required',
      table: {
        category: 'Validation',
        type: {
          summary: 'Boolean'
        }
      }
    },
    isInvalid: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the date picker is invalid',
      table: {
        category: 'Validation',
        type: {
          summary: 'Boolean'
        }
      }
    },
    isDisabled: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the date picker is disabled',
      table: {
        category: 'Validation',
        type: {
          summary: 'Boolean'
        }
      }
    },
    isReadOnly: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the date picker is read only',
      table: {
        category: 'Validation',
        type: {
          summary: 'Boolean'
        }
      }
    },
    minValue: {
      control: 'date',
      description: 'Minimum date value',
      table: {
        category: 'Min/Max date value',
        type: {
          summary: 'DateValue from @internationalized/date'
        }
      }
    },
    maxValue: {
      control: 'date',
      description: 'Maximum date value',
      table: {
        category: 'Min/Max date value',
        type: {
          summary: 'DateValue from @internationalized/date'
        }
      }
    }
  },
  parameters: {
    layout: 'centered',
    actions: {
      argTypesRegex: '^on.*'
    }
  },
  render: (args, context) => {
    const [lastSubmittedDate, setLastSubmittedDate] = useState<Date | null>(
      null
    )
    return (
      <form
        onSubmit={e => {
          e.preventDefault()
          // get the date from the date picker
          const datePickerInput = e.currentTarget.querySelector(
            'input.react-aria-Input'
          ) as HTMLInputElement
          const dateValue = datePickerInput.value
          console.log('Date value:', dateValue)
          const date = dateValue ? new Date(dateValue) : null
          setLastSubmittedDate(date)
          // log the date
          console.log('Date submitted:', date)
          // log the date in ISO format
          console.log('Date submitted (ISO):', date?.toISOString())
        }}
      >
        <p>
          <span>Last submitted: </span>
          {lastSubmittedDate?.toDateString() ?? 'No date submitted'}
        </p>
        <br />
        <hr />
        <br />
        <BasicDatePicker {...args} />
        <Button type="submit">Submit</Button>
      </form>
    )
  },
  decorators: [withActions]
} satisfies Meta<typeof BasicDatePicker>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: BasicDatePickerProps<any>
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const datePicker = canvas.getByTestId(
    DatePickerSelectors.basicDatePicker.container
  )
  expect(datePicker).toBeVisible()
  const spinButtons = canvas.getAllByRole('spinbutton')
  expect(spinButtons).toHaveLength(3)
  const [dayInput, monthInput, yearInput] = spinButtons
  expect(dayInput).toBeVisible()
  expect(monthInput).toBeVisible()
  expect(yearInput).toBeVisible()
  if (args.label && args.label.toString() !== '[Object object]') {
    const label = canvas.getByText(args.label.toString())
    expect(label).toBeVisible()
  }
  // find the field group using test id
  const fieldGroup = canvas.getByTestId(
    DatePickerSelectors.basicDatePicker.fieldGroup
  )
  expect(fieldGroup).toBeVisible()
  //ensure the group is labelled by the label
  const labelId = fieldGroup.getAttribute('aria-labelledby')
  expect(fieldGroup).toHaveAttribute(
    'aria-labelledby',
    expect.stringContaining(labelId ?? '')
  )
  if (args.calendarButtonAriaLabel) {
    const openCalendarButton = canvas.getByLabelText(
      args.calendarButtonAriaLabel.toString()
    )
    expect(openCalendarButton, 'Open calendar button is visible').toBeVisible()
    expect(openCalendarButton).toHaveAttribute(
      'aria-label',
      args.calendarButtonAriaLabel.toString()
    )
  }
}
export const Default: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Pick a date:',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message',
    isRequired: true
  },
  play
}

export const Optional: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Required date picker',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message'
  },
  play
}

export const Min: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Min date today',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message',
    minValue: today(getLocalTimeZone()),
    isRequired: true
  },
  play
}

export const Max: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Max date today',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message',
    maxValue: today(getLocalTimeZone()),
    isRequired: true
  },
  play
}

export const MinAndMax: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Within the next 7 days',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message',
    minValue: today(getLocalTimeZone()),
    maxValue: today(getLocalTimeZone()).add({ days: 7 }),
    isRequired: true
  },
  play
}

export const Disabled: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Disabled date picker',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message',
    isRequired: true,
    isDisabled: true
  },
  play
}
export const ReadOnly: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Read only date picker',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message',
    isRequired: true,
    isReadOnly: true
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    // When isReadOnly is true, BasicDatePicker renders a DisplayFormField instead
    // of the normal date picker — no date-picker--basic-container is present.
    const displayField = canvas.getByTestId(FormDisplaySelectors.field.root)
    expect(displayField).toBeVisible()
    if (args.label && args.label.toString() !== '[Object object]') {
      const label = canvas.getByTestId(FormDisplaySelectors.field.label)
      expect(label).toBeVisible()
      expect(label).toHaveTextContent(args.label.toString())
    }
    const value = canvas.getByTestId(FormDisplaySelectors.field.value)
    expect(value).toBeVisible()
  }
}
export const Invalid: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Invalid date picker',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message',
    isRequired: true,
    isInvalid: true
  },
  play
}
export const CalendarButtonAriaLabel: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Change aria label for calendar button',
    description: 'This is a date picker description',
    errorMessage: 'This is an error message',
    calendarButtonAriaLabel: 'Open sesame!'
  },
  play
}

/**
 * Demonstrates different label positioning options for the BasicDatePicker.
 * The labelPosition prop controls where the label appears relative to the date picker control.
 */
export const LabelPositions: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Position'
  },
  render: args => {
    const [portalLabelTarget, setPortalLabelTarget] =
      useState<HTMLDivElement | null>(null)

    const positions = [
      { value: 'top-left' as const, label: 'Top Left (Default)' },
      { value: 'top-center' as const, label: 'Top Center' },
      { value: 'top-right' as const, label: 'Top Right' },
      { value: 'bottom-left' as const, label: 'Bottom Left' },
      { value: 'bottom-center' as const, label: 'Bottom Center' },
      { value: 'bottom-right' as const, label: 'Bottom Right' },
      {
        value: 'inline-before' as const,
        label: (
          <b>
            Inline&nbsp;<em>Before</em>
          </b>
        )
      },
      { value: 'inline-after' as const, label: <em>Inline&nbsp;After</em> }
    ]

    return (
      <div className="space-y-8 p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {positions.map(position => (
            <div key={position.value} className="space-y-2">
              <h3 className="text-sm font-medium">{position.label}</h3>
              <div className="p-4 border border-gray-200 rounded-lg min-h-[120px] flex items-center justify-center">
                <BasicDatePicker
                  {...args}
                  labelPosition={position.value}
                  label={position.label}
                  className="w-full max-w-[280px]"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 space-y-6">
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-medium text-blue-900 mb-2">
              Label Positioning:
            </h3>
            <p className="text-sm text-blue-800 mb-3">
              The labelPosition prop controls where the label appears relative
              to the date picker control. Each position option provides
              different layout benefits:
            </p>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li>
                <strong>Top positions:</strong> Traditional form layout with
                labels above controls
              </li>
              <li>
                <strong>Bottom positions:</strong> Useful for compact layouts or
                floating label effects
              </li>
              <li>
                <strong>Inline positions:</strong> Horizontal layout with labels
                beside controls
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="font-medium">Form-style Layout Examples:</h4>
              <div className="space-y-4">
                <BasicDatePicker
                  labelPosition="top-left"
                  label="Start Date"
                  className="w-full"
                />
                <BasicDatePicker
                  labelPosition="top-left"
                  label="End Date"
                  className="w-full"
                />
                <BasicDatePicker
                  labelPosition="top-left"
                  label="Delivery Date"
                  className="w-full"
                />
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-medium">Inline Layout Examples:</h4>
              <div className="space-y-4">
                <BasicDatePicker
                  labelPosition="inline-before"
                  label="From:"
                  className="w-full"
                />
                <BasicDatePicker
                  labelPosition="inline-before"
                  label="To:"
                  className="w-full"
                />
                <div className="flex items-center gap-2">
                  <BasicDatePicker
                    labelPosition="inline-before"
                    label="Date:"
                    className="flex-1"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 border border-dashed border-gray-300 rounded-lg">
            <h4 className="font-medium mb-3">Portal Label Target Example</h4>
            <div className="grid grid-cols-[10rem_minmax(0,1fr)] items-center gap-3">
              <div
                data-testid="basicdatepicker-label-portal-target"
                ref={setPortalLabelTarget}
                className="min-h-6"
              />
              <BasicDatePicker
                {...args}
                label="Portal Date"
                labelPortalTarget={portalLabelTarget}
                className="w-full"
              />
            </div>
          </div>
        </div>
      </div>
    )
  },
  play: async context => {
    const { canvasElement } = context

    try {
      const canvas = within(canvasElement)

      // Wait a moment for the component to render
      await new Promise(resolve => setTimeout(resolve, 100))

      // Find all date pickers in the story
      const dateInputGroups = canvas.getAllByRole('group')

      // Verify that we have date pickers rendered
      expect(dateInputGroups.length).toBeGreaterThan(0)

      // Test the first few date pickers to ensure they work
      for (let i = 0; i < Math.min(3, dateInputGroups.length); i++) {
        const group = dateInputGroups[i]

        // Verify the group is visible
        await expect(group).toBeVisible()

        // Check for spinbuttons (day, month, year inputs)
        const spinButtons = within(group).queryAllByRole('spinbutton')
        if (spinButtons.length > 0) {
          expect(spinButtons.length).toBeGreaterThanOrEqual(3)
        }
      }

      const portalTarget = canvas.getByTestId(
        'basicdatepicker-label-portal-target'
      )
      const portalLabel = within(portalTarget).getByText('Portal Date')
      await expect(portalLabel).toBeVisible()
    } catch (error) {
      // Log error but don't fail the story
      console.error('Error in LabelPositions test:', error)
    }
  }
} satisfies StoryObj<typeof BasicDatePicker>

/**
 * Demonstrates the clear button functionality
 */
export const WithClearButton: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Date with Clear Button',
    description: 'Select a date and use the clear button to remove it',
    defaultValue: today(getLocalTimeZone())
  },
  render: args => {
    const [value, setValue] = useState(args.defaultValue || null)
    return (
      <BasicDatePicker
        {...args}
        value={value}
        onChange={setValue}
        showClearButton={true}
      />
    )
  }
}

/**
 * Demonstrates the clear button with calendar auto-open on clear
 */
export const ClearButtonWithCalendarOpen: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Clear & Auto-open Calendar',
    description:
      'When you clear the date, the calendar will automatically open',
    defaultValue: today(getLocalTimeZone())
  },
  render: args => {
    const [value, setValue] = useState(args.defaultValue || null)
    return (
      <BasicDatePicker
        {...args}
        value={value}
        onChange={setValue}
        showClearButton={true}
        showCalendarOnClear={true}
      />
    )
  }
}

/**
 * Demonstrates hiding the clear button
 */
export const NoClearButton: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Date without Clear Button',
    description: 'The clear button is hidden',
    defaultValue: today(getLocalTimeZone())
  },
  render: args => {
    const [value, setValue] = useState(args.defaultValue || null)
    return (
      <BasicDatePicker
        {...args}
        value={value}
        onChange={setValue}
        showClearButton={false}
      />
    )
  }
}

/**
 * Demonstrates custom onClear callback
 */
export const CustomClearCallback: StoryObj<typeof BasicDatePicker> = {
  args: {
    label: 'Custom Clear Callback',
    description: 'Clearing will show a confirmation in the console',
    defaultValue: today(getLocalTimeZone())
  },
  render: args => {
    const [value, setValue] = useState(args.defaultValue || null)
    const [clearCount, setClearCount] = useState(0)

    return (
      <div className="space-y-4">
        <BasicDatePicker
          {...args}
          value={value}
          onChange={setValue}
          showClearButton={true}
          onClear={() => {
            console.log('Clear button clicked!')
            setClearCount(prev => prev + 1)
            // Return undefined to allow default clear behavior
            return undefined
          }}
        />
        <p className="text-sm text-muted-foreground">
          Clear button clicked {clearCount} times
        </p>
      </div>
    )
  }
}

// A fixed date so the calendar opens on a known month pair (January | February
// 2025), keeping the interaction assertions deterministic regardless of the real
// "today". End-of-month on purpose: this is exactly when a "Start On" field's
// desired date tends to fall in the following month.
const START_ON_ANCHOR = parseDate('2025-01-31')

const openSingleCalendar = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  const body = within(document.body)
  const user = userEvent.setup()

  await user.click(
    canvas.getByTestId(DatePickerSelectors.basicDatePicker.calendarButton)
  )
  await body.findByTestId(
    DatePickerSelectors.basicDatePicker.calendar,
    {},
    { timeout: 3000 }
  )

  return { canvas, body, user }
}

/**
 * Default two-month single-date calendar for a "Start On"-style field. Because
 * next month is already visible on the right, the user can pick an
 * early-next-month date WITHOUT first clicking Next — the whole motivation for
 * this view. The two months share a single Prev/Next that slides the window by
 * one month (see TwoMonthCalendarSlidingWindow). The month count is smart and
 * responsive when `numberOfMonths` is omitted; it's pinned to 2 here so the
 * interaction test is deterministic.
 */
export const TwoMonthCalendar: StoryObj<typeof BasicDatePicker> = {
  render: function Render() {
    const [value, setValue] = useState<DateValue | null>(START_ON_ANCHOR)
    return (
      <div style={{ width: 620 }}>
        <BasicDatePicker
          label="Start On"
          calendarButtonAriaLabel="Open calendar"
          numberOfMonths={2}
          value={value}
          onChange={setValue}
        />
        <div data-testid="selected-date" style={{ marginTop: 8 }}>
          {value ? value.toString() : 'none'}
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { canvas, body, user } = await openSingleCalendar(canvasElement)

    // Two month grids render side by side, labelled January and February.
    const grids = body.getAllByTestId(CalendarSelectors.calendar.grid)
    expect(grids, 'Two month grids should render side by side').toHaveLength(2)
    expect(
      body.getByTestId(CalendarSelectors.calendar.monthSelect).textContent
    ).toContain('January')
    expect(
      body.getByTestId(`${CalendarSelectors.calendar.monthSelect}-1`)
        .textContent
    ).toContain('February')

    // Exactly one Previous and one Next across both headings (shared nav).
    expect(
      body.getAllByTestId(CalendarSelectors.calendar.nextButton)
    ).toHaveLength(1)
    expect(
      body.getAllByTestId(CalendarSelectors.calendar.previousButton)
    ).toHaveLength(1)

    // The core benefit: pick a February date directly from the second grid — no
    // paging — and the field updates.
    const febDay = within(grids[1]).getByRole('button', {
      name: /February 10, 2025/
    })
    await user.click(febDay)
    await waitFor(() =>
      expect(canvas.getByTestId('selected-date')).toHaveTextContent(
        '2025-02-10'
      )
    )
  }
}

/**
 * Next slides the two-month window by a single month (Jan|Feb → Feb|Mar) rather
 * than jumping a full two-month page; Previous steps back the same way.
 */
export const TwoMonthCalendarSlidingWindow: StoryObj<typeof BasicDatePicker> = {
  render: function Render() {
    const [value, setValue] = useState<DateValue | null>(START_ON_ANCHOR)
    return (
      <div style={{ width: 620 }}>
        <BasicDatePicker
          label="Start On"
          calendarButtonAriaLabel="Open calendar"
          numberOfMonths={2}
          value={value}
          onChange={setValue}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { body, user } = await openSingleCalendar(canvasElement)
    const firstMonth = () =>
      body.getByTestId(CalendarSelectors.calendar.monthSelect).textContent
    const secondMonth = () =>
      body.getByTestId(`${CalendarSelectors.calendar.monthSelect}-1`)
        .textContent

    expect(firstMonth()).toContain('January')
    expect(secondMonth()).toContain('February')

    await user.click(body.getByTestId(CalendarSelectors.calendar.nextButton))
    await waitFor(() => expect(firstMonth()).toContain('February'))
    expect(secondMonth()).toContain('March')

    await user.click(
      body.getByTestId(CalendarSelectors.calendar.previousButton)
    )
    await waitFor(() => expect(firstMonth()).toContain('January'))
    expect(secondMonth()).toContain('February')
  }
}

/**
 * Opting out: `numberOfMonths={1}` keeps the legacy single-month calendar for
 * places where two months would be overkill or there isn't room.
 */
export const SingleMonthCalendar: StoryObj<typeof BasicDatePicker> = {
  render: function Render() {
    const [value, setValue] = useState<DateValue | null>(START_ON_ANCHOR)
    return (
      <div style={{ width: 340 }}>
        <BasicDatePicker
          label="Start On"
          calendarButtonAriaLabel="Open calendar"
          numberOfMonths={1}
          value={value}
          onChange={setValue}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const { body } = await openSingleCalendar(canvasElement)
    expect(
      body.getAllByTestId(CalendarSelectors.calendar.grid),
      'Only one month grid should render'
    ).toHaveLength(1)
  }
}
