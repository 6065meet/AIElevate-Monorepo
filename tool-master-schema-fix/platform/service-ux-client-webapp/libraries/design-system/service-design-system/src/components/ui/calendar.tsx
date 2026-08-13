import {
  getLocalTimeZone,
  getMinimumDayInMonth,
  getMinimumMonthInYear,
  toCalendar,
  toCalendarDate,
  today,
  type CalendarDate as InternationalizedCalendarDate
} from '@internationalized/date'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import * as React from 'react'
import {
  Button as AriaButton,
  Calendar as AriaCalendar,
  CalendarCell as AriaCalendarCell,
  type CalendarCellProps as AriaCalendarCellProps,
  CalendarGrid as AriaCalendarGrid,
  CalendarGridBody as AriaCalendarGridBody,
  type CalendarGridBodyProps as AriaCalendarGridBodyProps,
  CalendarGridHeader as AriaCalendarGridHeader,
  type CalendarGridHeaderProps as AriaCalendarGridHeaderProps,
  type CalendarGridProps as AriaCalendarGridProps,
  CalendarHeaderCell as AriaCalendarHeaderCell,
  type CalendarHeaderCellProps as AriaCalendarHeaderCellProps,
  type CalendarProps as AriaCalendarProps,
  CalendarStateContext as AriaCalendarStateContext,
  type DateValue as AriaDateValue,
  Heading as AriaHeading,
  RangeCalendar as AriaRangeCalendar,
  type RangeCalendarProps as AriaRangeCalendarProps,
  RangeCalendarStateContext as AriaRangeCalendarStateContext,
  composeRenderProps,
  Text,
  useLocale
} from 'react-aria-components'
import { buttonVariants } from '@/service-design-system/components/ui/button'
import { cn } from '@/service-design-system/lib/utils'
import { CalendarSelectors } from '@/service-design-system/selectors/components/Calendar'

const CALENDAR_ROOT_CLASS_NAME = 'w-fit'
// Plain-button styling for independent-month Prev/Next (mirrors the react-aria
// slot buttons' look, with a disabled state for the left<right constraint).
// A RAC <Button> inside a Calendar requires a "previous"/"next" slot (which pages
// the whole calendar), so the custom-navigation buttons are native <button>s.
// buttonVariants keys its focus ring off react-aria's data-[focus-visible], which
// a native button never emits, so we re-add the equivalent native focus-visible
// ring here to keep the same focus styling as the rest of the calendar.
const CALENDAR_NAV_BUTTON_CLASS = cn(
  buttonVariants({ variant: 'outline' }),
  'size-7 bg-transparent p-0 opacity-50 hover:opacity-100 disabled:pointer-events-none disabled:opacity-30',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'
)
const CALENDAR_YEAR_INITIAL_WINDOW = 10
const CALENDAR_YEAR_LOAD_STEP = 20
const CALENDAR_TYPED_PICKER_RESET_MS = 1000
const CALENDAR_HEADER_PICKER_TRIGGER_CLASS_NAME =
  'inline-flex h-7 w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-sm border-0 bg-transparent px-1 py-0 text-sm font-medium leading-none text-foreground shadow-none outline-none ring-offset-background transition hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1'
const CALENDAR_MONTH_PICKER_LIST_CLASS_NAME =
  'max-h-[calc(100dvh-2rem)] overflow-auto'
const CALENDAR_YEAR_PICKER_LIST_CLASS_NAME =
  'max-h-[min(400px,calc(100dvh-2rem))] overflow-auto'
const CALENDAR_HEADER_OPTION_CLASS_NAME =
  'flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm outline-none transition hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-foreground'

interface CalendarYearBounds {
  lowerBound: number
  upperBound: number
}

interface CalendarYearWindow {
  startYear: number
  endYear: number
}

interface CalendarHeadingState {
  visibleRange: {
    start: InternationalizedCalendarDate
    end: InternationalizedCalendarDate
  }
  minValue?: AriaDateValue | null
  maxValue?: AriaDateValue | null
  timeZone: string
  focusedDate: InternationalizedCalendarDate
  isDisabled: boolean
  isReadOnly: boolean
  setFocusedDate(value: InternationalizedCalendarDate): void
}

interface CalendarBounds {
  minDate: InternationalizedCalendarDate | null
  maxDate: InternationalizedCalendarDate | null
}

interface CalendarMonthOption {
  value: string
  label: string
  isDisabled: boolean
}

interface CalendarYearOption {
  value: string
  label: string
}

interface CalendarHeaderPickerOption {
  value: string
  label: string
  isDisabled?: boolean
}

interface CalendarHeaderPickerProps {
  ariaLabel: string
  isDisabled: boolean
  isOpen: boolean
  listClassName?: string
  onBlur?: React.FocusEventHandler<HTMLButtonElement>
  onKeyDown?: React.KeyboardEventHandler<HTMLButtonElement>
  onListScroll?: React.UIEventHandler<HTMLDivElement>
  onOpenChange(isOpen: boolean): void
  onOptionSelect(value: string): void
  options: ReadonlyArray<CalendarHeaderPickerOption>
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>
  selectedValue: string
  testId: string
  triggerLabel: string
}

const getCalendarBounds = (
  minValue: AriaDateValue | null | undefined,
  maxValue: AriaDateValue | null | undefined,
  visibleDate: InternationalizedCalendarDate
): CalendarBounds => ({
  minDate: minValue
    ? toCalendar(toCalendarDate(minValue), visibleDate.calendar)
    : null,
  maxDate: maxValue
    ? toCalendar(toCalendarDate(maxValue), visibleDate.calendar)
    : null
})

const clampCalendarDateToBounds = (
  candidateDate: InternationalizedCalendarDate,
  bounds: CalendarBounds
) => {
  if (bounds.minDate && candidateDate.compare(bounds.minDate) < 0) {
    return bounds.minDate
  }

  if (bounds.maxDate && candidateDate.compare(bounds.maxDate) > 0) {
    return bounds.maxDate
  }

  return candidateDate
}

const getCenteredScrollTopForOption = (
  container: HTMLElement,
  option: HTMLElement
) => {
  const optionTop = option.offsetTop - container.offsetTop + container.scrollTop
  const centeredScrollTop =
    optionTop - (container.clientHeight - option.offsetHeight) / 2
  const maximumScrollTop = Math.max(
    0,
    container.scrollHeight - container.clientHeight
  )

  return Math.min(maximumScrollTop, Math.max(0, centeredScrollTop))
}

const normalizeCalendarTypeaheadText = (value: string, locale: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase(locale)

const isCalendarLetterKey = (key: string, locale: string) =>
  key.length === 1 &&
  key.trim() !== '' &&
  key.toLocaleLowerCase(locale) !== key.toLocaleUpperCase(locale)

const isCommonGregorianEra = (date: InternationalizedCalendarDate) =>
  (date.calendar.identifier === 'gregory' ||
    date.calendar.identifier === 'iso8601') &&
  date.era === 'AD'

const shouldIncludeEraInYearLabel = (date: InternationalizedCalendarDate) =>
  !isCommonGregorianEra(date) &&
  (date.calendar.getEras().length > 1 || date.era !== 'AD')

const getCalendarYearBounds = (
  visibleDate: InternationalizedCalendarDate,
  bounds: CalendarBounds
): CalendarYearBounds => ({
  lowerBound:
    bounds.minDate?.era === visibleDate.era ? bounds.minDate.year : 1,
  upperBound:
    bounds.maxDate?.era === visibleDate.era
      ? bounds.maxDate.year
      : visibleDate.calendar.getYearsInEra(visibleDate)
})

const getYearDigitLengthSearchBounds = (
  yearBounds: CalendarYearBounds,
  currentYear: number
): CalendarYearBounds => {
  const digitLength = String(currentYear).length
  const minimumYearForDigitLength = digitLength === 1 ? 0 : 10 ** (digitLength - 1)
  const maximumYearForDigitLength = 10 ** digitLength - 1

  const lowerBound = Math.max(yearBounds.lowerBound, minimumYearForDigitLength)
  const upperBound = Math.min(yearBounds.upperBound, maximumYearForDigitLength)

  return lowerBound <= upperBound
    ? { lowerBound, upperBound }
    : yearBounds
}

const findYearMatchingPrefix = (
  prefix: string,
  yearBounds: CalendarYearBounds,
  currentYear: number
) => {
  const searchBounds = getYearDigitLengthSearchBounds(yearBounds, currentYear)

  for (let year = searchBounds.lowerBound; year <= searchBounds.upperBound; year += 1) {
    if (String(year).startsWith(prefix)) {
      return year
    }
  }

  return null
}

const findMonthMatchingPrefix = (
  monthOptions: ReadonlyArray<CalendarMonthOption>,
  prefix: string,
  locale: string
) => {
  const normalizedPrefix = normalizeCalendarTypeaheadText(prefix, locale)

  if (normalizedPrefix === '') {
    return null
  }

  return (
    monthOptions.find(
      option =>
        !option.isDisabled &&
        normalizeCalendarTypeaheadText(option.label, locale).startsWith(
          normalizedPrefix
        )
    ) ?? null
  )
}

const getInitialCalendarYearWindow = (
  currentYear: number,
  bounds: CalendarYearBounds
): CalendarYearWindow => {
  const windowSize = CALENDAR_YEAR_INITIAL_WINDOW * 2 + 1
  let startYear = Math.max(bounds.lowerBound, currentYear - CALENDAR_YEAR_INITIAL_WINDOW)
  let endYear = Math.min(bounds.upperBound, currentYear + CALENDAR_YEAR_INITIAL_WINDOW)

  if (endYear - startYear + 1 < windowSize) {
    if (startYear === bounds.lowerBound) {
      endYear = Math.min(bounds.upperBound, startYear + windowSize - 1)
    } else if (endYear === bounds.upperBound) {
      startYear = Math.max(bounds.lowerBound, endYear - windowSize + 1)
    }
  }

  return { startYear, endYear }
}

const getExpandedCalendarYearWindow = (
  currentWindow: CalendarYearWindow,
  direction: 'backward' | 'forward',
  bounds: CalendarYearBounds
): CalendarYearWindow => {
  if (direction === 'backward') {
    return {
      startYear: Math.max(
        bounds.lowerBound,
        currentWindow.startYear - CALENDAR_YEAR_LOAD_STEP
      ),
      endYear: currentWindow.endYear
    }
  }

  return {
    startYear: currentWindow.startYear,
    endYear: Math.min(
      bounds.upperBound,
      currentWindow.endYear + CALENDAR_YEAR_LOAD_STEP
    )
  }
}

const getCalendarYearLabel = (
  visibleDate: InternationalizedCalendarDate,
  locale: string,
  timeZone: string,
  year: number
) => {
  if (!shouldIncludeEraInYearLabel(visibleDate)) {
    return String(year)
  }

  return new Intl.DateTimeFormat(locale, {
    calendar: visibleDate.calendar.identifier,
    era: 'short',
    timeZone,
    year: 'numeric'
  }).format(visibleDate.set({ year }).toDate(timeZone))
}

const getMonthOptions = (
  visibleDate: InternationalizedCalendarDate,
  locale: string,
  timeZone: string,
  bounds: CalendarBounds
): Array<CalendarMonthOption> => {
  const monthFormatter = new Intl.DateTimeFormat(locale, {
    month: 'long',
    calendar: visibleDate.calendar.identifier,
    timeZone
  })
  const minimumMonth = getMinimumMonthInYear(visibleDate)
  const monthsInYear = visibleDate.calendar.getMonthsInYear(visibleDate)

  return Array.from(
    { length: monthsInYear - minimumMonth + 1 },
    (_, index): CalendarMonthOption => {
      const month = minimumMonth + index
      const monthDate = visibleDate.set({ month, day: 1 })
      const firstDayOfMonth = monthDate.set({
        day: getMinimumDayInMonth(monthDate)
      })
      const lastDayOfMonth = monthDate.set({
        day: monthDate.calendar.getDaysInMonth(monthDate)
      })
      const isDisabled =
        (bounds.minDate && lastDayOfMonth.compare(bounds.minDate) < 0) ||
        (bounds.maxDate && firstDayOfMonth.compare(bounds.maxDate) > 0) ||
        false

      return {
        value: String(month),
        label: monthFormatter.format(firstDayOfMonth.toDate(timeZone)),
        isDisabled
      }
    }
  )
}

const getYearOptions = (
  visibleDate: InternationalizedCalendarDate,
  locale: string,
  timeZone: string,
  yearWindow: CalendarYearWindow
): Array<CalendarYearOption> => {
  const yearFormatter = shouldIncludeEraInYearLabel(visibleDate)
    ? new Intl.DateTimeFormat(locale, {
        calendar: visibleDate.calendar.identifier,
        era: 'short',
        timeZone,
        year: 'numeric'
      })
    : null

  return Array.from(
    { length: yearWindow.endYear - yearWindow.startYear + 1 },
    (_, index): CalendarYearOption => {
      const year = yearWindow.startYear + index

      return {
        value: String(year),
        label: yearFormatter
          ? yearFormatter.format(visibleDate.set({ year }).toDate(timeZone))
          : String(year)
      }
    }
  )
}

const CalendarHeaderPicker = ({
  ariaLabel,
  isDisabled,
  isOpen,
  listClassName,
  onBlur,
  onKeyDown,
  onListScroll,
  onOpenChange,
  onOptionSelect,
  options,
  scrollContainerRef,
  selectedValue,
  testId,
  triggerLabel
}: CalendarHeaderPickerProps) => {
  const listboxId = React.useId()
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const popoverRef = React.useRef<HTMLDivElement | null>(null)
  const optionRefs = React.useRef(new Map<string, HTMLButtonElement | null>())
  const enabledOptions = React.useMemo(
    () => options.filter(option => !option.isDisabled),
    [options]
  )
  const [activeOptionValue, setActiveOptionValue] = React.useState(selectedValue)
  const stopCalendarHeaderPickerInteraction = (
    event: React.SyntheticEvent<HTMLElement>
  ) => {
    event.stopPropagation()
  }
  const preventCalendarHeaderPickerOptionFocusShift = (
    event: React.MouseEvent<HTMLElement> | React.PointerEvent<HTMLElement>
  ) => {
    event.preventDefault()
    stopCalendarHeaderPickerInteraction(event)
  }

  const handleTriggerPress = (event: React.MouseEvent<HTMLButtonElement>) => {
    stopCalendarHeaderPickerInteraction(event)
    onOpenChange(!isOpen)
  }
  const focusCalendarHeaderPickerTrigger = () => {
    triggerRef.current?.focus()
  }
  const focusCalendarHeaderPickerOption = (optionValue: string) => {
    setActiveOptionValue(optionValue)
    optionRefs.current.get(optionValue)?.focus()
  }
  const getDefaultActiveOptionValue = () =>
    enabledOptions.find(option => option.value === selectedValue)?.value ??
    enabledOptions[0]?.value ??
    null
  const closeCalendarHeaderPicker = (shouldRestoreTriggerFocus = true) => {
    onOpenChange(false)

    if (shouldRestoreTriggerFocus) {
      focusCalendarHeaderPickerTrigger()
    }
  }
  const handleTriggerKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      event.stopPropagation()
      onOpenChange(true)
      return
    }

    onKeyDown?.(event)
  }
  const handleOptionKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    optionValue: string
  ) => {
    const currentIndex = enabledOptions.findIndex(
      option => option.value === optionValue
    )

    switch (event.key) {
      case 'ArrowDown': {
        event.preventDefault()
        event.stopPropagation()

        const nextOption = enabledOptions[currentIndex + 1]

        if (nextOption) {
          focusCalendarHeaderPickerOption(nextOption.value)
        }
        return
      }
      case 'ArrowUp': {
        event.preventDefault()
        event.stopPropagation()

        const previousOption = enabledOptions[currentIndex - 1]

        if (previousOption) {
          focusCalendarHeaderPickerOption(previousOption.value)
        }
        return
      }
      case 'Home': {
        event.preventDefault()
        event.stopPropagation()

        const firstOption = enabledOptions[0]

        if (firstOption) {
          focusCalendarHeaderPickerOption(firstOption.value)
        }
        return
      }
      case 'End': {
        event.preventDefault()
        event.stopPropagation()

        const lastOption = enabledOptions[enabledOptions.length - 1]

        if (lastOption) {
          focusCalendarHeaderPickerOption(lastOption.value)
        }
        return
      }
      case 'Enter':
      case ' ': {
        event.preventDefault()
        event.stopPropagation()
        onOpenChange(false)
        onOptionSelect(optionValue)
        focusCalendarHeaderPickerTrigger()
        return
      }
      case 'Escape': {
        event.preventDefault()
        event.stopPropagation()
        closeCalendarHeaderPicker()
        return
      }
      case 'Tab': {
        closeCalendarHeaderPicker(false)
        return
      }
      default:
        return
    }
  }
  const handlePopoverBlurCapture = (
    event: React.FocusEvent<HTMLDivElement>
  ) => {
    const nextFocusedElement = event.relatedTarget

    if (!(nextFocusedElement instanceof Node)) {
      onOpenChange(false)
      return
    }

    if (
      triggerRef.current?.contains(nextFocusedElement) ||
      popoverRef.current?.contains(nextFocusedElement)
    ) {
      return
    }

    onOpenChange(false)
  }
  const popoverWidth = triggerRef.current?.offsetWidth

  React.useEffect(() => {
    if (!isOpen) {
      setActiveOptionValue(selectedValue)
      return
    }

    const defaultActiveOptionValue = getDefaultActiveOptionValue()

    if (!defaultActiveOptionValue) {
      return
    }

    setActiveOptionValue(currentValue =>
      enabledOptions.some(option => option.value === currentValue)
        ? currentValue
        : defaultActiveOptionValue
    )
  }, [enabledOptions, isOpen, selectedValue])

  React.useLayoutEffect(() => {
    if (!isOpen) {
      return
    }

    const optionValueToFocus =
      enabledOptions.find(option => option.value === activeOptionValue)?.value ??
      getDefaultActiveOptionValue()

    if (!optionValueToFocus) {
      return
    }

    if (optionValueToFocus !== activeOptionValue) {
      setActiveOptionValue(optionValueToFocus)
      return
    }

    optionRefs.current.get(optionValueToFocus)?.focus()
  }, [activeOptionValue, enabledOptions, isOpen, selectedValue])

  React.useEffect(() => {
    if (!isOpen) {
      return
    }

    const handleDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target

      if (!(target instanceof Node)) {
        return
      }

      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return
      }

      onOpenChange(false)
    }

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }

      onOpenChange(false)
      focusCalendarHeaderPickerTrigger()
    }

    document.addEventListener('pointerdown', handleDocumentPointerDown, true)
    document.addEventListener('keydown', handleDocumentKeyDown, true)

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleDocumentPointerDown,
        true
      )
      document.removeEventListener('keydown', handleDocumentKeyDown, true)
    }
  }, [isOpen, onOpenChange])

  return (
    <div className="relative shrink-0">
      <button
        aria-controls={isOpen ? listboxId : undefined}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className={CALENDAR_HEADER_PICKER_TRIGGER_CLASS_NAME}
        data-testid={testId}
        disabled={isDisabled}
        onBlur={onBlur}
        onClick={handleTriggerPress}
        onKeyDown={handleTriggerKeyDown}
        onMouseDownCapture={stopCalendarHeaderPickerInteraction}
        onPointerDownCapture={stopCalendarHeaderPickerInteraction}
        ref={triggerRef}
        type="button"
      >
        <span className="whitespace-nowrap">{triggerLabel}</span>
        <ChevronDown
          aria-hidden
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </button>
      {isOpen && (
          <div
            className="absolute left-0 top-full z-10 mt-1 w-auto overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-none"
            onBlurCapture={handlePopoverBlurCapture}
            data-calendar-header-picker-popover=""
            onMouseDownCapture={stopCalendarHeaderPickerInteraction}
            onPointerDownCapture={stopCalendarHeaderPickerInteraction}
            ref={popoverRef}
            style={popoverWidth ? { minWidth: popoverWidth } : undefined}
          >
            <div
              aria-label={`${ariaLabel} options`}
              className={cn('overflow-auto', listClassName)}
              id={listboxId}
              onScroll={onListScroll}
              ref={scrollContainerRef}
              role="listbox"
            >
              {options.map(option => {
                const isSelected = option.value === selectedValue

                return (
                  <button
                    aria-disabled={option.isDisabled || undefined}
                    aria-selected={isSelected}
                    className={cn(
                      CALENDAR_HEADER_OPTION_CLASS_NAME,
                      isSelected &&
                        !option.isDisabled &&
                        'bg-accent text-accent-foreground'
                    )}
                    disabled={option.isDisabled}
                    key={option.value}
                    onClick={event => {
                      stopCalendarHeaderPickerInteraction(event)
                      onOpenChange(false)
                      onOptionSelect(option.value)
                      focusCalendarHeaderPickerTrigger()
                    }}
                    onFocus={() => {
                      setActiveOptionValue(option.value)
                    }}
                    onKeyDown={event => {
                      handleOptionKeyDown(event, option.value)
                    }}
                    onMouseDownCapture={preventCalendarHeaderPickerOptionFocusShift}
                    onPointerDownCapture={preventCalendarHeaderPickerOptionFocusShift}
                    ref={node => {
                      if (node) {
                        optionRefs.current.set(option.value, node)
                        return
                      }

                      optionRefs.current.delete(option.value)
                    }}
                    role="option"
                    tabIndex={option.value === activeOptionValue ? 0 : -1}
                    type="button"
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}
    </div>
  )
}

const Calendar = <T extends AriaDateValue>({
  className,
  ref,
  ...props
}: AriaCalendarProps<T> & {
  ref?: React.RefObject<HTMLDivElement> | ((instance: HTMLDivElement | null) => void) | null
}) => {
  return (
    <AriaCalendar
      ref={ref}
      className={composeRenderProps(className, className =>
        cn(CALENDAR_ROOT_CLASS_NAME, className)
      )}
      {...props}
    />
  )
}

const RangeCalendar = <T extends AriaDateValue>({
  className,
  ref,
  ...props
}: AriaRangeCalendarProps<T> & {
  ref?: React.RefObject<HTMLDivElement> | ((instance: HTMLDivElement | null) => void) | null
}) => {
  return (
    <AriaRangeCalendar
      ref={ref}
      className={composeRenderProps(className, className =>
        cn(CALENDAR_ROOT_CLASS_NAME, className)
      )}
      {...props}
    />
  )
}

interface CalendarHeadingProps extends React.HTMLAttributes<HTMLElement> {
  /**
   * Number of months from the start of the visible range that this heading
   * represents. Used for multi-month calendars where each grid gets its own
   * month/year label. Defaults to 0 (the first visible month).
   */
  offset?: number
  /** Whether to render the "previous" navigation button. Defaults to true. */
  showPrevious?: boolean
  /** Whether to render the "next" navigation button. Defaults to true. */
  showNext?: boolean
  /**
   * Overrides the per-heading test-id suffix. Defaults to `''` for offset 0 and
   * `-<offset>` otherwise. Independent-month mode passes a stable suffix so the
   * right heading's ids don't change as the visible-month gap changes.
   */
  testIdSuffix?: string
  /**
   * Independent-month mode: when provided, the Previous/Next buttons render as
   * plain buttons that call this instead of paging the shared calendar state,
   * so each grid of a two-month calendar can be navigated on its own.
   */
  onNavigate?: (direction: 'previous' | 'next') => void
  /** Disable the Previous button (independent-month constraints). */
  previousDisabled?: boolean
  /** Disable the Next button (independent-month constraints). */
  nextDisabled?: boolean
  /**
   * Independent-month mode: when provided, choosing a month/year (via the
   * dropdowns or typeahead) calls this with the first day of the target month
   * for THIS grid, instead of moving the shared focused date.
   */
  onSelectVisibleMonth?: (month: InternationalizedCalendarDate) => void
  /**
   * Overrides the min/max used to enable/disable month & year dropdown options
   * (independent-month mode uses this to keep the left month before the right).
   * Falls back to the calendar's own min/max.
   */
  visibleMonthBounds?: {
    minValue?: AriaDateValue | null
    maxValue?: AriaDateValue | null
  }
}

const CalendarHeading = ({
  offset = 0,
  showPrevious = true,
  showNext = true,
  testIdSuffix: testIdSuffixProp,
  onNavigate,
  previousDisabled = false,
  nextDisabled = false,
  onSelectVisibleMonth,
  visibleMonthBounds,
  ...props
}: CalendarHeadingProps) => {
  const { direction, locale } = useLocale()
  const state =
    React.useContext(AriaCalendarStateContext) ??
    React.useContext(AriaRangeCalendarStateContext)

  if (!state) {
    return null
  }

  // Suffix per-heading test ids in multi-month mode so the duplicated month/year
  // selects and heading element remain individually addressable.
  const testIdSuffix = testIdSuffixProp ?? (offset === 0 ? '' : `-${offset}`)
  const visibleDate = state.visibleRange.start.add({ months: offset })
  // Month/year picks and typeahead move the calendar's focused date. For the
  // primary (offset 0) heading, base them on the focused date to preserve the
  // exact single-calendar behavior. For offset headings, base them on this
  // grid's displayed month and shift back by the offset so the chosen month
  // lands in THIS grid rather than the first one.
  const pickerBaseDate = offset === 0 ? state.focusedDate : visibleDate
  // Independent-month mode narrows the dropdown bounds to keep the left month
  // before the right; otherwise use the calendar's own min/max.
  const effectiveMinValue = visibleMonthBounds
    ? (visibleMonthBounds.minValue ?? null)
    : state.minValue
  const effectiveMaxValue = visibleMonthBounds
    ? (visibleMonthBounds.maxValue ?? null)
    : state.maxValue
  const bounds = React.useMemo(
    () => getCalendarBounds(effectiveMinValue, effectiveMaxValue, visibleDate),
    [effectiveMaxValue, effectiveMinValue, visibleDate]
  )
  const yearBounds = React.useMemo(
    () => getCalendarYearBounds(visibleDate, bounds),
    [bounds, visibleDate]
  )
  const [isMonthSelectOpen, setIsMonthSelectOpen] = React.useState(false)
  const [isYearSelectOpen, setIsYearSelectOpen] = React.useState(false)
  const [yearWindow, setYearWindow] = React.useState<CalendarYearWindow>(() =>
    getInitialCalendarYearWindow(visibleDate.year, yearBounds)
  )
  const yearScrollContainerRef = React.useRef<HTMLDivElement | null>(null)
  const shouldCenterSelectedYearOnOpenRef = React.useRef(false)
  const pendingPrependedYearsRef = React.useRef(0)
  const typedMonthBufferRef = React.useRef('')
  const lastTypedMonthInputAtRef = React.useRef<number | null>(null)
  const typedYearBufferRef = React.useRef('')
  const lastTypedYearInputAtRef = React.useRef<number | null>(null)
  const monthOptions = React.useMemo(
    () => getMonthOptions(visibleDate, locale, state.timeZone, bounds),
    [bounds, locale, state.timeZone, visibleDate]
  )
  const yearOptions = React.useMemo(
    () => getYearOptions(visibleDate, locale, state.timeZone, yearWindow),
    [locale, state.timeZone, visibleDate, yearWindow]
  )
  const visibleMonthLabel = React.useMemo(
    () =>
      monthOptions.find(option => option.value === String(visibleDate.month))?.label ??
      '',
    [monthOptions, visibleDate.month]
  )
  const visibleYearLabel = React.useMemo(
    () =>
      getCalendarYearLabel(
        visibleDate,
        locale,
        state.timeZone,
        visibleDate.year
      ),
    [locale, state.timeZone, visibleDate]
  )
  const areHeaderControlsDisabled = state.isDisabled || state.isReadOnly

  React.useEffect(() => {
    if (!isYearSelectOpen) {
      const nextYearWindow = getInitialCalendarYearWindow(
        visibleDate.year,
        yearBounds
      )

      setYearWindow(currentYearWindow =>
        currentYearWindow.startYear === nextYearWindow.startYear &&
        currentYearWindow.endYear === nextYearWindow.endYear
          ? currentYearWindow
          : nextYearWindow
      )
    }
  }, [
    isYearSelectOpen,
    visibleDate.year,
    yearBounds.lowerBound,
    yearBounds.upperBound
  ])

  React.useLayoutEffect(() => {
    if (!pendingPrependedYearsRef.current || !yearScrollContainerRef.current) {
      return
    }

    const firstOption = yearScrollContainerRef.current.querySelector(
      '[role="option"]'
    ) as HTMLElement | null

    if (firstOption) {
      yearScrollContainerRef.current.scrollTop =
        firstOption.offsetHeight * pendingPrependedYearsRef.current
    }

    pendingPrependedYearsRef.current = 0
  }, [yearOptions])

  React.useLayoutEffect(() => {
    if (
      !isYearSelectOpen ||
      !shouldCenterSelectedYearOnOpenRef.current ||
      !yearScrollContainerRef.current
    ) {
      return
    }

    const selectedOption = yearScrollContainerRef.current.querySelector(
      '[role="option"][aria-selected="true"]'
    ) as HTMLElement | null

    if (!selectedOption) {
      return
    }

    yearScrollContainerRef.current.scrollTop = getCenteredScrollTopForOption(
      yearScrollContainerRef.current,
      selectedOption
    )
    shouldCenterSelectedYearOnOpenRef.current = false
  }, [isYearSelectOpen, yearOptions, visibleDate.year])

  const focusCalendarDate = (candidateDate: InternationalizedCalendarDate) => {
    state.setFocusedDate(clampCalendarDateToBounds(candidateDate, bounds))
  }

  const handleMonthOpenChange = (isOpen: boolean) => {
    setIsMonthSelectOpen(isOpen)

    if (isOpen) {
      setIsYearSelectOpen(false)
    }
  }

  const handleMonthOptionClick = (value: string) => {
    typedMonthBufferRef.current = ''
    lastTypedMonthInputAtRef.current = null

    if (onSelectVisibleMonth) {
      onSelectVisibleMonth(
        visibleDate.set({ month: Number.parseInt(value, 10), day: 1 })
      )
      return
    }

    focusCalendarDate(
      pickerBaseDate
        .set({ month: Number.parseInt(value, 10) })
        .subtract({ months: offset })
    )
  }

  const handleYearOpenChange = (isOpen: boolean) => {
    setIsYearSelectOpen(isOpen)

    if (!isOpen) {
      shouldCenterSelectedYearOnOpenRef.current = false
    }

    if (isOpen) {
      setIsMonthSelectOpen(false)
      shouldCenterSelectedYearOnOpenRef.current = true
      setYearWindow(getInitialCalendarYearWindow(visibleDate.year, yearBounds))
    }
  }

  const handleYearListScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const target = event.currentTarget
    const distanceToBottom =
      target.scrollHeight - target.scrollTop - target.clientHeight

    if (target.scrollTop <= 24 && yearWindow.startYear > yearBounds.lowerBound) {
      setYearWindow(currentWindow => {
        const nextWindow = getExpandedCalendarYearWindow(
          currentWindow,
          'backward',
          yearBounds
        )

        pendingPrependedYearsRef.current =
          currentWindow.startYear - nextWindow.startYear

        return nextWindow
      })

      return
    }

    if (distanceToBottom <= 24 && yearWindow.endYear < yearBounds.upperBound) {
      setYearWindow(currentWindow =>
        getExpandedCalendarYearWindow(currentWindow, 'forward', yearBounds)
      )
    }
  }

  const handleYearOptionClick = (year: number) => {
    if (onSelectVisibleMonth) {
      onSelectVisibleMonth(visibleDate.set({ year, day: 1 }))
      return
    }

    focusCalendarDate(pickerBaseDate.set({ year }).subtract({ months: offset }))
  }

  const resetTypedMonthBuffer = () => {
    typedMonthBufferRef.current = ''
    lastTypedMonthInputAtRef.current = null
  }

  const resetTypedYearBuffer = () => {
    typedYearBufferRef.current = ''
    lastTypedYearInputAtRef.current = null
  }

  const handleMonthTriggerKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !isCalendarLetterKey(event.key, locale)
    ) {
      return
    }

    event.preventDefault()

    const now = Date.now()
    const nextBuffer =
      lastTypedMonthInputAtRef.current == null ||
      now - lastTypedMonthInputAtRef.current > CALENDAR_TYPED_PICKER_RESET_MS
        ? event.key
        : `${typedMonthBufferRef.current}${event.key}`

    const matchingMonthForNextBuffer = findMonthMatchingPrefix(
      monthOptions,
      nextBuffer,
      locale
    )
    const nextMatchingMonth =
      matchingMonthForNextBuffer ??
      findMonthMatchingPrefix(monthOptions, event.key, locale)

    if (nextMatchingMonth == null) {
      resetTypedMonthBuffer()
      return
    }

    typedMonthBufferRef.current = matchingMonthForNextBuffer
      ? nextBuffer
      : event.key
    lastTypedMonthInputAtRef.current = now

    if (onSelectVisibleMonth) {
      onSelectVisibleMonth(
        visibleDate.set({
          month: Number.parseInt(nextMatchingMonth.value, 10),
          day: 1
        })
      )
      return
    }

    focusCalendarDate(
      pickerBaseDate
        .set({ month: Number.parseInt(nextMatchingMonth.value, 10) })
        .subtract({ months: offset })
    )
  }

  const handleYearTriggerKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !/^\d$/.test(event.key)
    ) {
      return
    }

    event.preventDefault()

    const now = Date.now()
    const nextBuffer =
      lastTypedYearInputAtRef.current == null ||
      now - lastTypedYearInputAtRef.current > CALENDAR_TYPED_PICKER_RESET_MS
        ? event.key
        : `${typedYearBufferRef.current}${event.key}`

    const nextMatchingYear =
      findYearMatchingPrefix(nextBuffer, yearBounds, visibleDate.year) ??
      findYearMatchingPrefix(event.key, yearBounds, visibleDate.year)

    if (nextMatchingYear == null) {
      resetTypedYearBuffer()
      return
    }

    typedYearBufferRef.current =
      nextMatchingYear === findYearMatchingPrefix(nextBuffer, yearBounds, visibleDate.year)
        ? nextBuffer
        : event.key
    lastTypedYearInputAtRef.current = now

    if (onSelectVisibleMonth) {
      onSelectVisibleMonth(visibleDate.set({ year: nextMatchingYear, day: 1 }))
      return
    }

    focusCalendarDate(
      pickerBaseDate.set({ year: nextMatchingYear }).subtract({ months: offset })
    )
  }

  return (
    <header
      data-testid={`${CalendarSelectors.calendar.heading}${testIdSuffix}`}
      className="flex w-full items-center gap-1 px-1 pb-4 [@media(max-height:768px)]:pb-2 [@media(max-height:600px)]:pb-1 motion-safe:transition-[padding] motion-safe:duration-200"
      {...props}
    >
      {!showPrevious ? (
        // Placeholder keeps the month/year pickers centered when the previous
        // button is omitted (e.g. the second month of a multi-month calendar).
        <span aria-hidden className="size-7 shrink-0" />
      ) : onNavigate ? (
        <button
          type="button"
          data-testid={CalendarSelectors.calendar.previousButton}
          aria-label="Previous month"
          disabled={previousDisabled || areHeaderControlsDisabled}
          onClick={() => onNavigate('previous')}
          className={CALENDAR_NAV_BUTTON_CLASS}
        >
          {direction === 'rtl' ? (
            <ChevronRight aria-hidden className="size-4" />
          ) : (
            <ChevronLeft aria-hidden className="size-4" />
          )}
        </button>
      ) : (
        <AriaButton
          data-testid={CalendarSelectors.calendar.previousButton}
          slot="previous"
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'size-7 bg-transparent p-0 opacity-50',
            /* Hover */
            'data-[hovered]:opacity-100'
          )}
        >
          {direction === 'rtl' ? (
            <ChevronRight aria-hidden className="size-4" />
          ) : (
            <ChevronLeft aria-hidden className="size-4" />
          )}
        </AriaButton>
      )}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-0 px-1">
        {offset === 0 && (
          <AriaHeading
            data-testid={CalendarSelectors.calendar.headingText}
            className="sr-only"
          />
        )}
        <CalendarHeaderPicker
          ariaLabel="Month"
          isDisabled={areHeaderControlsDisabled}
          isOpen={isMonthSelectOpen}
          listClassName={CALENDAR_MONTH_PICKER_LIST_CLASS_NAME}
          onBlur={resetTypedMonthBuffer}
          onKeyDown={handleMonthTriggerKeyDown}
          onOpenChange={handleMonthOpenChange}
          onOptionSelect={handleMonthOptionClick}
          options={monthOptions}
          selectedValue={String(visibleDate.month)}
          testId={`${CalendarSelectors.calendar.monthSelect}${testIdSuffix}`}
          triggerLabel={visibleMonthLabel}
        />
        <CalendarHeaderPicker
          ariaLabel="Year"
          isDisabled={areHeaderControlsDisabled}
          isOpen={isYearSelectOpen}
          listClassName={CALENDAR_YEAR_PICKER_LIST_CLASS_NAME}
          onBlur={resetTypedYearBuffer}
          onKeyDown={handleYearTriggerKeyDown}
          onListScroll={handleYearListScroll}
          onOpenChange={handleYearOpenChange}
          onOptionSelect={value => handleYearOptionClick(Number.parseInt(value, 10))}
          options={yearOptions}
          scrollContainerRef={yearScrollContainerRef}
          selectedValue={String(visibleDate.year)}
          testId={`${CalendarSelectors.calendar.yearSelect}${testIdSuffix}`}
          triggerLabel={visibleYearLabel}
        />
      </div>
      {!showNext ? (
        <span aria-hidden className="size-7 shrink-0" />
      ) : onNavigate ? (
        <button
          type="button"
          data-testid={CalendarSelectors.calendar.nextButton}
          aria-label="Next month"
          disabled={nextDisabled || areHeaderControlsDisabled}
          onClick={() => onNavigate('next')}
          className={CALENDAR_NAV_BUTTON_CLASS}
        >
          {direction === 'rtl' ? (
            <ChevronLeft aria-hidden className="size-4" />
          ) : (
            <ChevronRight aria-hidden className="size-4" />
          )}
        </button>
      ) : (
        <AriaButton
          data-testid={CalendarSelectors.calendar.nextButton}
          slot="next"
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'size-7 bg-transparent p-0 opacity-50',
            /* Hover */
            'data-[hovered]:opacity-100'
          )}
        >
          {direction === 'rtl' ? (
            <ChevronLeft aria-hidden className="size-4" />
          ) : (
            <ChevronRight aria-hidden className="size-4" />
          )}
        </AriaButton>
      )}
    </header>
  )
}

const CalendarGrid = ({ className, ...props }: AriaCalendarGridProps) => (
  <AriaCalendarGrid
    data-testid={CalendarSelectors.calendar.grid}
    className={cn(
      ' border-separate border-spacing-x-0 border-spacing-y-1 [@media(max-height:600px)]:border-spacing-y-0.5 motion-safe:transition-[border-spacing] motion-safe:duration-200 ',
      className
    )}
    {...props}
  />
)

const CalendarGridHeader = ({ ...props }: AriaCalendarGridHeaderProps) => (
  <AriaCalendarGridHeader
    data-testid={CalendarSelectors.calendar.gridHeader}
    {...props}
  />
)

const CalendarHeaderCell = ({
  className,
  ...props
}: AriaCalendarHeaderCellProps) => (
  <AriaCalendarHeaderCell
    data-testid={CalendarSelectors.calendar.headerCell}
    className={cn(
      // Width steps must mirror CalendarCell's size steps (same breakpoints) so
      // the weekday headers stay aligned with the day columns.
      'w-9 rounded-md text-[0.8rem] font-normal text-muted-foreground [@media(min-height:481px)_and_(max-height:640px)]:w-8 [@media(max-height:480px)]:w-7 motion-safe:transition-[width] motion-safe:duration-200',
      className
    )}
    {...props}
  />
)

const CalendarGridBody = ({
  className,
  ...props
}: AriaCalendarGridBodyProps) => (
  <AriaCalendarGridBody
    data-testid={CalendarSelectors.calendar.gridBody}
    className={cn('[&>tr>td]:p-0', className)}
    {...props}
  />
)

const CalendarCell = ({ className, ...props }: AriaCalendarCellProps) => {
  const isRange = Boolean(React.useContext(AriaRangeCalendarStateContext))
  return (
    <AriaCalendarCell
      data-testid={CalendarSelectors.calendar.cell}
      className={composeRenderProps(className, (className, renderProps) =>
        cn(
          buttonVariants({ variant: 'ghost' }),
          'relative flex size-9 items-center justify-center p-0 text-sm font-normal [@media(min-height:481px)_and_(max-height:640px)]:size-8 [@media(max-height:480px)]:size-7',
          // Ease the responsive size steps on resize. Includes color/background so
          // the ghost button's hover transition is preserved under motion-safe.
          'motion-safe:transition-[width,height,color,background-color] motion-safe:duration-200',
          /* Disabled */
          renderProps.isDisabled && 'text-muted-foreground opacity-50',
          /* Selected */
          renderProps.isSelected &&
            'bg-primary text-primary-foreground data-[focused]:bg-primary  data-[focused]:text-primary-foreground',
          /* Hover */
          renderProps.isHovered &&
            renderProps.isSelected &&
            (renderProps.isSelectionStart ||
              renderProps.isSelectionEnd ||
              !isRange) &&
            'data-[hovered]:bg-primary data-[hovered]:text-primary-foreground',
          /* Selection Start/End */
          renderProps.isSelected &&
            isRange &&
            !renderProps.isSelectionStart &&
            !renderProps.isSelectionEnd &&
            'rounded-none bg-accent text-accent-foreground',
          /* Outside Month */
          renderProps.isOutsideMonth &&
            'text-muted-foreground opacity-50 data-[selected]:bg-accent/50 data-[selected]:text-muted-foreground data-[selected]:opacity-30',
          /* Current Date */
          renderProps.date.compare(today(getLocalTimeZone())) === 0 &&
            !renderProps.isSelected &&
            'bg-accent text-accent-foreground',
          /* Unavailable Date */
          renderProps.isUnavailable && 'cursor-default text-destructive ',
          renderProps.isInvalid &&
            'bg-destructive text-destructive-foreground data-[focused]:bg-destructive data-[hovered]:bg-destructive data-[focused]:text-destructive-foreground data-[hovered]:text-destructive-foreground',
          className
        )
      )}
      {...props}
    />
  )
}

interface JollyCalendarProps<T extends AriaDateValue>
  extends AriaCalendarProps<T> {
  errorMessage?: string
}

function JollyCalendar<T extends AriaDateValue>({
  errorMessage,
  className,
  ...props
}: JollyCalendarProps<T>) {
  return (
    <Calendar
      data-testid={CalendarSelectors.jollyCalendar.calendar}
      className={composeRenderProps(className, className =>
        cn('w-fit', className)
      )}
      {...props}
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
      {errorMessage && (
        <Text
          data-testid={CalendarSelectors.jollyCalendar.errorMessage}
          className="text-sm text-destructive"
          slot="errorMessage"
        >
          {errorMessage}
        </Text>
      )}
    </Calendar>
  )
}

interface JollyRangeCalendarProps<T extends AriaDateValue>
  extends AriaRangeCalendarProps<T> {
  errorMessage?: string
}

function JollyRangeCalendar<T extends AriaDateValue>({
  errorMessage,
  className,
  ...props
}: JollyRangeCalendarProps<T>) {
  return (
    <RangeCalendar
      data-testid={CalendarSelectors.jollyRangeCalendar.calendar}
      className={composeRenderProps(className, className =>
        cn('w-fit', className)
      )}
      {...props}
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
      {errorMessage && (
        <Text
          data-testid={CalendarSelectors.jollyRangeCalendar.errorMessage}
          slot="errorMessage"
          className="text-sm text-destructive"
        >
          {errorMessage}
        </Text>
      )}
    </RangeCalendar>
  )
}

export {
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading,
  RangeCalendar,
  JollyCalendar,
  JollyRangeCalendar
}
export type { JollyCalendarProps, JollyRangeCalendarProps }
