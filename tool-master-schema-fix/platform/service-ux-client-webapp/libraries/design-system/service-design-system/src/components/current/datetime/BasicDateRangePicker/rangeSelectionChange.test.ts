import { parseDate } from '@internationalized/date'
import { describe, expect, it } from 'vitest'
import { resolveRangeSelectionChange } from './rangeSelectionChange'

describe('resolveRangeSelectionChange', () => {
  it('retains the current range without emitting a change when switching from a preset to custom', () => {
    const currentRange = {
      start: parseDate('2026-05-01'),
      end: parseDate('2026-05-31')
    }

    const result = resolveRangeSelectionChange({
      selectedRange: {
        id: 'custom'
      },
      currentRange,
      defaultValue: null
    })

    expect(result.nextRangeValue).toEqual(currentRange)
    expect(result.shouldEmitChange).toBe(false)
  })

  it('uses the default value and emits a change when switching to custom without a current range', () => {
    const defaultValue = {
      start: parseDate('2026-05-01'),
      end: parseDate('2026-05-31')
    }

    const result = resolveRangeSelectionChange({
      selectedRange: {
        id: 'custom'
      },
      currentRange: null,
      defaultValue
    })

    expect(result.nextRangeValue).toEqual(defaultValue)
    expect(result.shouldEmitChange).toBe(true)
  })

  it('emits a change when selecting a different preset range', () => {
    const currentRange = {
      start: parseDate('2026-05-01'),
      end: parseDate('2026-05-31')
    }
    const selectedPresetRange = {
      start: parseDate('2026-04-01'),
      end: parseDate('2026-04-30')
    }

    const result = resolveRangeSelectionChange({
      selectedRange: {
        id: 'last-month',
        range: selectedPresetRange
      },
      currentRange,
      defaultValue: null
    })

    expect(result.nextRangeValue).toEqual(selectedPresetRange)
    expect(result.shouldEmitChange).toBe(true)
  })
})
