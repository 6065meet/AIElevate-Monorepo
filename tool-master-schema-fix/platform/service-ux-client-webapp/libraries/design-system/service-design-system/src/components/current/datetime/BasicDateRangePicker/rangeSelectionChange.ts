import type { RangeValue } from '@react-types/shared'
import type { DateValue, Key } from 'react-aria-components'

type RangeLike<TRangeId extends Key> = {
  id: TRangeId
  range?: RangeValue<DateValue>
}

export function areDateRangesEqual(
  left: RangeValue<DateValue> | null | undefined,
  right: RangeValue<DateValue> | null | undefined
): boolean {
  if (!left || !right) {
    return left == null && right == null
  }

  return (
    left.start.toString() === right.start.toString() &&
    left.end.toString() === right.end.toString()
  )
}

export function resolveRangeSelectionChange<TRangeId extends Key>({
  selectedRange,
  currentRange,
  defaultValue
}: {
  selectedRange?: RangeLike<TRangeId>
  currentRange: RangeValue<DateValue> | null
  defaultValue?: RangeValue<DateValue> | null
}): {
  nextRangeValue: RangeValue<DateValue> | null
  shouldEmitChange: boolean
} {
  const nextRangeValue =
    selectedRange?.range || currentRange || defaultValue || null

  return {
    nextRangeValue,
    shouldEmitChange: !areDateRangesEqual(nextRangeValue, currentRange)
  }
}
