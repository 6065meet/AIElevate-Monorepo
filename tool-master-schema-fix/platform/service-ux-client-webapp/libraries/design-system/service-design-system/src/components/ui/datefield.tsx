import type { VariantProps } from 'class-variance-authority'
import {
  DateField as AriaDateField,
  type DateFieldProps as AriaDateFieldProps,
  DateInput as AriaDateInput,
  type DateInputProps as AriaDateInputProps,
  DateSegment as AriaDateSegment,
  type DateSegmentProps as AriaDateSegmentProps,
  type DateValue as AriaDateValue,
  TimeField as AriaTimeField,
  type TimeFieldProps as AriaTimeFieldProps,
  type TimeValue as AriaTimeValue,
  type ValidationResult as AriaValidationResult,
  composeRenderProps,
  Text
} from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { DateFieldSelectors } from '@/service-design-system/selectors/components/DateField'
import { FieldError, fieldGroupVariants, Label } from './field'

const DateField = AriaDateField

const TimeField = AriaTimeField

interface DateSegmentProps extends AriaDateSegmentProps {
  testIdKey?: string
}

function buildDateSegmentTestIdKey(
  baseTestIdKey: string | undefined,
  segment: AriaDateSegmentProps['segment'],
  segmentIndex: number
): string | undefined {
  if (!baseTestIdKey) {
    return undefined
  }

  return `${baseTestIdKey}--segment-${segment.type}-${segmentIndex}`
}

function DateSegment({ className, testIdKey, ...props }: DateSegmentProps) {
  return (
    <AriaDateSegment
      data-testid={DateFieldSelectors.dateSegment.segment}
      data-testid-key={testIdKey}
      className={composeRenderProps(className, className =>
        cn(
          // Use `outline-none`, NOT `outline outline-0`: cn()/tailwind-merge
          // collapses the latter and drops the bare `outline`, leaving
          // outline-style at the UA `:focus-visible` value (`auto`), which makes
          // the browser paint its native (blue) focus ring and ignore the 0
          // width. `outline-none` is one class (solid + transparent) that
          // reliably suppresses it; the focused segment is indicated by the
          // bg-primary fill below.
          'type-literal:px-0 inline rounded p-0.5 caret-transparent outline-none',
          /* Placeholder */
          'data-[placeholder]:text-muted-foreground',
          /* Disabled */
          'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
          /* Focused — bright brand accent fill (primary) + contrasting white
             foreground so the active segment is clearly visible (`bg-accent`
             was too subtle: near-white in light, ~background in dark). The
             focused+placeholder compound variant beats data-[placeholder]'s
             muted text (equal specificity otherwise), so an unfilled focused
             segment (e.g. "mm") keeps white text instead of staying grey. */
          'data-[focused]:bg-primary data-[focused]:text-primary-foreground data-[focused]:data-[placeholder]:text-primary-foreground',
          /* Invalid */
          'data-[invalid]:data-[focused]:bg-destructive',
          className
        )
      )}
      {...props}
    />
  )
}

interface DateInputProps
  extends AriaDateInputProps,
    VariantProps<typeof fieldGroupVariants> {
  testIdKey?: string
}

function DateInput({
  className,
  testIdKey,
  variant,
  ...props
}: Omit<DateInputProps, 'children'>) {
  const segmentTestIdKeyBase = testIdKey
  let segmentIndex = 0

  return (
    <AriaDateInput
      data-testid={DateFieldSelectors.dateInput.input}
      data-testid-key={testIdKey}
      className={composeRenderProps(className, className =>
        cn(fieldGroupVariants({ variant }), 'text-sm', className)
      )}
      {...props}
    >
      {segment => {
        const currentSegmentIndex = segmentIndex
        segmentIndex += 1

        return (
          <DateSegment
            segment={segment}
            testIdKey={buildDateSegmentTestIdKey(
              segmentTestIdKeyBase,
              segment,
              currentSegmentIndex
            )}
          />
        )
      }}
    </AriaDateInput>
  )
}

interface JollyDateFieldProps<T extends AriaDateValue>
  extends AriaDateFieldProps<T> {
  label?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
}

function JollyDateField<T extends AriaDateValue>({
  label,
  description,
  className,
  errorMessage,
  ...props
}: JollyDateFieldProps<T>) {
  return (
    <DateField
      data-testid={DateFieldSelectors.jollyDateField.field}
      className={composeRenderProps(className, className =>
        cn('group flex flex-col gap-2', className)
      )}
      {...props}
    >
      <Label data-testid={DateFieldSelectors.jollyDateField.label}>
        {label}
      </Label>
      <DateInput data-testid={DateFieldSelectors.jollyDateField.dateInput} />
      {description && (
        <Text
          data-testid={DateFieldSelectors.jollyDateField.description}
          className="text-sm text-muted-foreground"
          slot="description"
        >
          {description}
        </Text>
      )}
      <FieldError data-testid={DateFieldSelectors.jollyDateField.errorMessage}>
        {errorMessage}
      </FieldError>
    </DateField>
  )
}

interface JollyTimeFieldProps<T extends AriaTimeValue>
  extends AriaTimeFieldProps<T> {
  label?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
}

function JollyTimeField<T extends AriaTimeValue>({
  label,
  description,
  errorMessage,
  className,
  ...props
}: JollyTimeFieldProps<T>) {
  return (
    <TimeField
      data-testid={DateFieldSelectors.jollyTimeField.field}
      className={composeRenderProps(className, className =>
        cn('group flex flex-col gap-2', className)
      )}
      {...props}
    >
      <Label data-testid={DateFieldSelectors.jollyTimeField.label}>
        {label}
      </Label>
      <DateInput data-testid={DateFieldSelectors.jollyTimeField.dateInput} />
      {description && (
        <Text
          data-testid={DateFieldSelectors.jollyTimeField.description}
          slot="description"
        >
          {description}
        </Text>
      )}
      <FieldError data-testid={DateFieldSelectors.jollyTimeField.errorMessage}>
        {errorMessage}
      </FieldError>
    </TimeField>
  )
}

export {
  DateField,
  DateSegment,
  DateInput,
  TimeField,
  JollyDateField,
  JollyTimeField
}
export type { DateInputProps, JollyDateFieldProps, JollyTimeFieldProps }
