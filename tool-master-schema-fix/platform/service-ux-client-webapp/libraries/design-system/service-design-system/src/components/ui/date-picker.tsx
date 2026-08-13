import { CalendarIcon } from 'lucide-react'
import {
  DatePicker as AriaDatePicker,
  type DatePickerProps as AriaDatePickerProps,
  DateRangePicker as AriaDateRangePicker,
  type DateRangePickerProps as AriaDateRangePickerProps,
  type DateValue as AriaDateValue,
  Dialog as AriaDialog,
  type DialogProps as AriaDialogProps,
  type PopoverProps as AriaPopoverProps,
  type ValidationResult as AriaValidationResult,
  composeRenderProps,
  Text
} from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import { Button } from './button'
import {
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading,
  RangeCalendar
} from './calendar'
import { DateInput } from './datefield'
import { FieldError, FieldGroup, Label } from './field'
import { Popover } from './popover'

const DatePicker = AriaDatePicker

const DateRangePicker = AriaDateRangePicker

const CALENDAR_HEADER_PICKER_POPOVER_SELECTOR =
  '[data-calendar-header-picker-popover]'

const shouldCloseDatePickerContentOnInteractOutside = (element: Element) =>
  !element.closest(CALENDAR_HEADER_PICKER_POPOVER_SELECTOR)

const DatePickerContent = ({
  className,
  popoverClassName,
  placement,
  ...props
}: AriaDialogProps & {
  popoverClassName?: AriaPopoverProps['className']
  /**
   * Preferred popover placement. Consumers pass a side ('left'/'right') computed
   * from the room around the trigger when there isn't space to stack vertically;
   * omit to keep RAC's default vertical (bottom/top) placement.
   */
  placement?: AriaPopoverProps['placement']
}) => {
  return (
  <Popover
    data-testid={DatePickerSelectors.datePickerContent.popover}
    placement={placement}
    className={composeRenderProps(popoverClassName, className =>
      // `flex flex-col` lets the dialog/calendar bound their height to the
      // popover's RAC-clamped max-height (so an overly tall calendar scrolls its
      // day grid instead of spilling out). Vertical padding also tightens as the
      // viewport shortens — see calendar.tsx for the matching header/cell density
      // steps — so scrolling stays a last resort.
      cn(
        // `group/cal-popover` + the popover's `data-placement` let the calendar
        // reserve a fixed height only when it opens ABOVE the trigger (see
        // RESERVE_SIX_WEEKS_WHEN_ABOVE) so navigating months doesn't shift the nav
        // buttons under the cursor.
        'group/cal-popover flex w-auto flex-col p-3 [@media(max-height:768px)]:p-2 [@media(max-height:600px)]:p-1.5 [@media(max-height:500px)]:p-1',
        // Ease the responsive padding steps so resizing the window is smooth
        // (motion-safe respects prefers-reduced-motion). Position is not animated.
        'motion-safe:transition-[padding] motion-safe:duration-200',
        className
      )
    )}
    shouldCloseOnInteractOutside={shouldCloseDatePickerContentOnInteractOutside}
  >
    <AriaDialog
      data-testid={DatePickerSelectors.datePickerContent.dialog}
      className={cn(
        'flex min-h-0 w-full flex-1 flex-col space-y-4 outline-none sm:flex-row sm:space-x-4 sm:space-y-0',
        className
      )}
      {...props}
    />
  </Popover>
  )
}

interface JollyDatePickerProps<T extends AriaDateValue>
  extends AriaDatePickerProps<T> {
  label?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
}

function JollyDatePicker<T extends AriaDateValue>({
  label,
  description,
  errorMessage,
  className,
  ...props
}: JollyDatePickerProps<T>) {
  return (
    <DatePicker
      data-testid={DatePickerSelectors.jollyDatePicker.datePicker}
      className={composeRenderProps(className, className =>
        cn('group flex flex-col gap-2', className)
      )}
      {...props}
    >
      <Label data-testid={DatePickerSelectors.jollyDatePicker.label}>
        {label}
      </Label>
      <FieldGroup data-testid={DatePickerSelectors.jollyDatePicker.fieldGroup}>
        <DateInput
          data-testid={DatePickerSelectors.jollyDatePicker.dateInput}
          className="flex-1"
          variant="ghost"
        />
        <Button
          data-testid={DatePickerSelectors.jollyDatePicker.calendarButton}
          variant="ghost"
          size="icon"
          className="mr-1 size-6 data-[focus-visible]:ring-offset-0"
        >
          <CalendarIcon aria-hidden className="size-4" />
        </Button>
      </FieldGroup>
      {description && (
        <Text
          data-testid={DatePickerSelectors.jollyDatePicker.description}
          className="text-sm text-muted-foreground"
          slot="description"
        >
          {description}
        </Text>
      )}
      <FieldError
        data-testid={DatePickerSelectors.jollyDatePicker.errorMessage}
      >
        {errorMessage}
      </FieldError>
      <DatePickerContent
        data-testid={DatePickerSelectors.jollyDatePicker.pickerContent}
      >
        <Calendar data-testid={DatePickerSelectors.jollyDatePicker.calendar}>
          <CalendarHeading />
          <CalendarGrid>
            <CalendarGridHeader>
              {day => <CalendarHeaderCell>{day}</CalendarHeaderCell>}
            </CalendarGridHeader>
            <CalendarGridBody>
              {date => <CalendarCell date={date} />}
            </CalendarGridBody>
          </CalendarGrid>
        </Calendar>
      </DatePickerContent>
    </DatePicker>
  )
}

interface JollyDateRangePickerProps<T extends AriaDateValue>
  extends AriaDateRangePickerProps<T> {
  label?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
}

function JollyDateRangePicker<T extends AriaDateValue>({
  label,
  description,
  errorMessage,
  className,
  ...props
}: JollyDateRangePickerProps<T>) {
  return (
    <DateRangePicker
      data-testid={DatePickerSelectors.jollyDateRangePicker.dateRangePicker}
      className={composeRenderProps(className, className =>
        cn('group flex flex-col gap-2', className)
      )}
      {...props}
    >
      <Label data-testid={DatePickerSelectors.jollyDateRangePicker.label}>
        {label}
      </Label>
      <FieldGroup
        data-testid={DatePickerSelectors.jollyDateRangePicker.fieldGroup}
      >
        <DateInput
          data-testid={DatePickerSelectors.jollyDateRangePicker.dateInputStart}
          variant="ghost"
          slot={'start'}
        />
        <span
          data-testid={DatePickerSelectors.jollyDateRangePicker.separator}
          aria-hidden
          className="px-2 text-sm text-muted-foreground"
        >
          -
        </span>
        <DateInput
          data-testid={DatePickerSelectors.jollyDateRangePicker.dateInputEnd}
          className="flex-1"
          variant="ghost"
          slot={'end'}
        />

        <Button
          data-testid={DatePickerSelectors.jollyDateRangePicker.calendarButton}
          variant="ghost"
          size="icon"
          className="mr-1 size-6 data-[focus-visible]:ring-offset-0"
        >
          <CalendarIcon aria-hidden className="size-4" />
        </Button>
      </FieldGroup>
      {description && (
        <Text
          data-testid={DatePickerSelectors.jollyDateRangePicker.description}
          className="text-sm text-muted-foreground"
          slot="description"
        >
          {description}
        </Text>
      )}
      <FieldError
        data-testid={DatePickerSelectors.jollyDateRangePicker.errorMessage}
      >
        {errorMessage}
      </FieldError>
      <DatePickerContent
        data-testid={DatePickerSelectors.jollyDateRangePicker.pickerContent}
      >
        <RangeCalendar
          data-testid={DatePickerSelectors.jollyDateRangePicker.rangeCalendar}
        >
          <CalendarHeading />
          <CalendarGrid>
            <CalendarGridHeader>
              {day => <CalendarHeaderCell>{day}</CalendarHeaderCell>}
            </CalendarGridHeader>
            <CalendarGridBody>
              {date => <CalendarCell date={date} />}
            </CalendarGridBody>
          </CalendarGrid>
        </RangeCalendar>
      </DatePickerContent>
    </DateRangePicker>
  )
}

export {
  DatePicker,
  DatePickerContent,
  DateRangePicker,
  JollyDatePicker,
  JollyDateRangePicker
}
export type { JollyDatePickerProps, JollyDateRangePickerProps }
