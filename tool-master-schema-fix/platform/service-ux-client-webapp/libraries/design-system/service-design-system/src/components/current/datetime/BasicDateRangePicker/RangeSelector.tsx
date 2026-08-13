import type { RangeValue } from '@react-types/shared'
import type { DateValue, Key } from 'react-aria-components'
import {
  SelectValue as AriaSelectValue,
  type ValidationResult as AriaValidationResult,
  Text,
  useLocale
} from 'react-aria-components'
import {
  FieldError,
  ListBoxItem,
  Select,
  SelectListBox,
  SelectPopover,
  SelectTrigger
} from '@/service-design-system/index'
import { cn } from '@/service-design-system/lib/utils'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import type {
  CustomDatePickerRange,
  DATE_RANGE_PICKER_SIZES
} from './BasicDateRangePicker'
import { ClearButton } from './ClearButton'
import {
  StyledFieldGroup,
  useEffectiveTriggerTextClasses,
  usePlaceholderTriggerTextClasses,
  useTextColorClasses
} from './StyledFieldGroup'

interface RangeSelectorProps<TRangeId extends Key> {
  ranges: CustomDatePickerRange<TRangeId>[]
  selectedRangeItem?: CustomDatePickerRange<TRangeId>
  range: RangeValue<DateValue> | null
  onSelectedRangeChange?: (
    selectedRange: CustomDatePickerRange<TRangeId>
  ) => void
  onSelectionChange: (key: TRangeId | null) => void
  onClearRange: () => void
  ariaLabel?: string
  className?: string
  labelId?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
  dateFormatter?: (date: DateValue | null, locale?: string) => string
  dateRangeFormat?: string
  groupByYear?: boolean
  customRangeLabel?: string
  subVariant?: 'primary' | 'secondary' | 'destructive'
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text'
  triggerTextClassName?: string
  size?: (typeof DATE_RANGE_PICKER_SIZES)[number]
  showClearButton?: boolean
  clearButtonAriaLabel?: string
  clearButtonIcon?: React.ReactNode
  isHighlighted?: boolean
  isInvalid?: boolean
  isDisabled?: boolean
  testIdKey?: string
}

export function RangeSelector<TRangeId extends Key>({
  ranges,
  selectedRangeItem,
  range,
  onSelectedRangeChange,
  onSelectionChange,
  onClearRange,
  ariaLabel,
  className,
  labelId,
  description,
  errorMessage,
  dateFormatter,
  dateRangeFormat,
  groupByYear,
  customRangeLabel,
  subVariant,
  textVariant,
  triggerTextClassName,
  size = 'sm',
  testIdKey,
  showClearButton = true,
  clearButtonAriaLabel,
  clearButtonIcon,
  isHighlighted = false,
  isInvalid = false,
  isDisabled = false
}: RangeSelectorProps<TRangeId>) {
  const { locale } = useLocale()
  const textColorClasses = useTextColorClasses()
  const effectiveTriggerTextClasses = useEffectiveTriggerTextClasses(
    size,
    textVariant,
    triggerTextClassName
  )
  const placeholderTriggerTextClasses = usePlaceholderTriggerTextClasses(
    size,
    triggerTextClassName,
    isDisabled
  )
  const shouldStyleTriggerAsPlaceholder = !range && !selectedRangeItem?.range

  const triggerLabelContent = selectedRangeItem?.triggerLabel ? (
    typeof selectedRangeItem.triggerLabel === 'function' ? (
      selectedRangeItem.triggerLabel({
        range: range || null,
        isSelected: true,
        locale,
        dateFormatter,
        dateRangeFormat,
        groupByYear,
        customRangeLabel
      })
    ) : (
      selectedRangeItem.triggerLabel
    )
  ) : (
    <AriaSelectValue className="line-clamp-1 data-[placeholder]:text-muted-foreground" />
  )

  return (
    <StyledFieldGroup
      data-testid={DatePickerSelectors.rangeSelector.container}
      labelId={labelId}
      subVariant={subVariant}
      textVariant={textVariant}
      size={size}
      isHighlighted={isHighlighted}
      isInvalid={isInvalid}
      isDisabled={isDisabled}
    >
      <Select
        data-testid={DatePickerSelectors.rangeSelector.select}
        aria-label={ariaLabel || 'Date Range'}
        onSelectionChange={key => onSelectionChange(key as TRangeId | null)}
        selectedKey={selectedRangeItem?.id}
        className={cn('flex-1 flex py-0', textColorClasses, className)}
        isDisabled={isDisabled}
        isInvalid={isInvalid}
      >
        <SelectTrigger
          data-testid={DatePickerSelectors.rangeSelector.selectTrigger}
          size={size}
          className={cn(
            // Ring AND outline suppression: the trigger is the composite's
            // primary field — the wrapping StyledFieldGroup draws the one
            // focus indicator. BasicSelect's trigger focus uses outline-*
            // (not ring), so both families must be neutralized or a second
            // rectangle renders inside the group's.
            'relative select-trigger border-none bg-transparent pl-2 py-0 data-[focused]:ring-0 data-[focused]:ring-offset-0 data-[focused]:ring-transparent data-[focus-visible]:ring-0 data-[focus-visible]:ring-offset-0 data-[focus-visible]:ring-transparent',
            'data-[focused]:outline-transparent data-[focus-visible]:outline-transparent',
            'data-[disabled]:text-control-disabled-text',
            {
              'rounded-r-none': !!range,
              'text-primary': subVariant === 'primary',
              'text-secondary': subVariant === 'secondary',
              'text-destructive': subVariant === 'destructive',
              // When showClearButton is true, chevron is hidden (iconAfter=null)
              // Use minimal right padding since calendar button follows
              'pr-1': showClearButton,
              // When showClearButton is false, chevron renders (iconAfter=undefined)
              // Add trailing padding for absolutely positioned chevron: right-1.5 (6px) + w-6 (24px) + 1px buffer = 31px
              'pr-[31px]': !showClearButton
            },
            effectiveTriggerTextClasses
          )}
          iconAfter={showClearButton ? null : undefined}
        >
          {shouldStyleTriggerAsPlaceholder ? (
            <span className={placeholderTriggerTextClasses}>
              {triggerLabelContent}
            </span>
          ) : (
            triggerLabelContent
          )}
        </SelectTrigger>

        {description && (
          <Text
            data-testid={DatePickerSelectors.rangeSelector.description}
            className="text-sm text-muted-foreground"
            slot="description"
          >
            {description}
          </Text>
        )}
        <FieldError
          data-testid={DatePickerSelectors.rangeSelector.errorMessage}
        >
          {errorMessage}
        </FieldError>
        <SelectPopover
          data-testid={DatePickerSelectors.rangeSelector.selectPopover}
        >
          <SelectListBox
            data-testid={DatePickerSelectors.rangeSelector.selectListBox}
          >
            {ranges.map(rangeOption => (
              <ListBoxItem
                key={rangeOption.id}
                id={rangeOption.id}
                className="text-nowrap"
              >
                {typeof rangeOption.label === 'function'
                  ? rangeOption.label({
                      range: range || null,
                      isSelected: rangeOption.id === selectedRangeItem?.id,
                      locale,
                      dateFormatter,
                      dateRangeFormat,
                      groupByYear,
                      customRangeLabel
                    })
                  : rangeOption.label}
              </ListBoxItem>
            ))}
          </SelectListBox>
        </SelectPopover>
      </Select>
      <ClearButton
        show={showClearButton}
        onClear={onClearRange}
        subVariant={subVariant}
        textVariant={textVariant}
        triggerTextClassName={triggerTextClassName}
        size={size}
        clearButtonAriaLabel={clearButtonAriaLabel}
        clearButtonIcon={clearButtonIcon}
        addOn="right"
        isDisabled={isDisabled}
        data-testid-key={testIdKey}
      />
    </StyledFieldGroup>
  )
}
