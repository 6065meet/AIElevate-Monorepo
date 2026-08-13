// @vitest-environment jsdom

import { parseDate } from '@internationalized/date'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import { CalendarSelectors } from '@/service-design-system/selectors/components/Calendar'
import { JollyCalendar, JollyRangeCalendar } from './calendar'
import { JollyDateRangePicker } from './date-picker'

const getByTestId = (container: ParentNode, testId: string): HTMLElement => {
  const element = container.querySelector(
    `[data-testid="${testId}"]`
  ) as HTMLElement | null

  if (!element) {
    throw new Error(`Unable to find element with test id: ${testId}`)
  }

  return element
}

const typeKeys = async (element: HTMLElement, keys: ReadonlyArray<string>) => {
  await act(async () => {
    element.focus()

    for (const key of keys) {
      element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key }))
    }

    await Promise.resolve()
  })
}

const openPicker = async (element: HTMLElement) => {
  await act(async () => {
    const mouseButtonEventInit = {
      bubbles: true,
      button: 0,
      cancelable: true
    } satisfies MouseEventInit

    if (typeof window.PointerEvent === 'function') {
      const pointerButtonEventInit = {
        ...mouseButtonEventInit,
        buttons: 1,
        isPrimary: true,
        pointerId: 1,
        pointerType: 'mouse'
      } satisfies PointerEventInit

      element.dispatchEvent(
        new window.PointerEvent('pointerdown', pointerButtonEventInit)
      )
      element.dispatchEvent(
        new window.PointerEvent('pointerup', {
          ...pointerButtonEventInit,
          buttons: 0
        })
      )
    }

    element.dispatchEvent(
      new MouseEvent('mousedown', {
        ...mouseButtonEventInit,
        buttons: 1
      })
    )
    element.dispatchEvent(
      new MouseEvent('mouseup', {
        ...mouseButtonEventInit,
        buttons: 0
      })
    )
    element.dispatchEvent(new MouseEvent('click', mouseButtonEventInit))
    await Promise.resolve()
  })
}

const getListboxOptionByLabel = (label: string) => {
  const matchingOption = Array.from(
    document.body.querySelectorAll('[role="option"]')
  ).find(option => option.textContent?.trim() === label) as HTMLElement | undefined

  if (!matchingOption) {
    throw new Error(`Unable to find listbox option with label: ${label}`)
  }

  return matchingOption
}

const getCalendarCellByLabel = (container: ParentNode, label: string) => {
  const matchingCell = Array.from(
    container.querySelectorAll(`[data-testid="${CalendarSelectors.calendar.cell}"]`)
  ).find(cell => cell.textContent?.trim() === label) as HTMLElement | undefined

  if (!matchingCell) {
    throw new Error(`Unable to find calendar cell with label: ${label}`)
  }

  return matchingCell
}

const mockListboxLayoutMetrics = () => {
  const clientHeightDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'clientHeight'
  )
  const scrollHeightDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'scrollHeight'
  )
  const offsetHeightDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'offsetHeight'
  )
  const offsetTopDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'offsetTop'
  )

  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get() {
      if (this.getAttribute('role') === 'listbox') {
        return 120
      }

      return clientHeightDescriptor?.get?.call(this) ?? 0
    }
  })

  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get() {
      if (this.getAttribute('role') === 'listbox') {
        return this.querySelectorAll('[role="option"]').length * 24
      }

      return scrollHeightDescriptor?.get?.call(this) ?? 0
    }
  })

  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() {
      if (this.getAttribute('role') === 'option') {
        return 24
      }

      return offsetHeightDescriptor?.get?.call(this) ?? 0
    }
  })

  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get() {
      if (this.getAttribute('role') === 'option') {
        const siblingOptions = Array.from(
          this.parentElement?.querySelectorAll('[role="option"]') ?? []
        )
        const optionIndex = siblingOptions.indexOf(this)

        return optionIndex >= 0 ? optionIndex * 24 : 0
      }

      return offsetTopDescriptor?.get?.call(this) ?? 0
    }
  })

  return () => {
    if (clientHeightDescriptor) {
      Object.defineProperty(
        HTMLElement.prototype,
        'clientHeight',
        clientHeightDescriptor
      )
    }

    if (scrollHeightDescriptor) {
      Object.defineProperty(
        HTMLElement.prototype,
        'scrollHeight',
        scrollHeightDescriptor
      )
    }

    if (offsetHeightDescriptor) {
      Object.defineProperty(
        HTMLElement.prototype,
        'offsetHeight',
        offsetHeightDescriptor
      )
    }

    if (offsetTopDescriptor) {
      Object.defineProperty(
        HTMLElement.prototype,
        'offsetTop',
        offsetTopDescriptor
      )
    }
  }
}

const ensureCssEscape = () => {
  const cssObject: { escape?: (value: string) => string } | undefined =
    globalThis.CSS

  if (typeof cssObject?.escape === 'function') {
    return
  }

  Object.defineProperty(globalThis, 'CSS', {
    configurable: true,
    value: {
      ...(cssObject ?? {}),
      escape: (value: string) => value
    }
  })
}

describe('Calendar heading controls', () => {
  let container: HTMLDivElement
  let root: Root
  let restoreLayoutMetrics: () => void

  const renderComponent = async (
    props: Partial<React.ComponentProps<typeof JollyCalendar>> = {}
  ) => {
    await act(async () => {
      root.render(
        <JollyCalendar
          aria-label="Service date"
          defaultValue={parseDate('2026-05-20')}
          {...props}
        />
      )

      await Promise.resolve()
    })
  }

  const renderRangeComponent = async (
    props: Partial<React.ComponentProps<typeof JollyRangeCalendar>> = {}
  ) => {
    await act(async () => {
      root.render(
        <JollyRangeCalendar
          aria-label="Service date range"
          defaultFocusedValue={parseDate('2026-05-20')}
          {...props}
        />
      )

      await Promise.resolve()
    })
  }

  const renderDateRangePickerComponent = async (
    props: Partial<React.ComponentProps<typeof JollyDateRangePicker>> = {}
  ) => {
    await act(async () => {
      root.render(
        <JollyDateRangePicker
          aria-label="Service date range"
          defaultOpen
          {...props}
        />
      )

      await Promise.resolve()
    })
  }

  beforeEach(() => {
    ensureCssEscape()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    restoreLayoutMetrics = () => {}
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })

    restoreLayoutMetrics()
    container.remove()
  })

  it('updates the visible month when the month dropdown changes', async () => {
    await renderComponent()

    const monthSelect = getByTestId(
      container,
      CalendarSelectors.calendar.monthSelect
    )
    const headingText = getByTestId(
      container,
      CalendarSelectors.calendar.headingText
    )

    expect(monthSelect.textContent).toContain('May')

    await openPicker(monthSelect)

    const targetMonthOption = Array.from(
      document.body.querySelectorAll('[role="option"]')
    ).find(option => option.textContent?.trim() === 'February') as HTMLElement | undefined

    if (!targetMonthOption) {
      throw new Error('Expected month dropdown to render February')
    }

    await act(async () => {
      targetMonthOption.click()
      await Promise.resolve()
    })

    expect(monthSelect.textContent).toContain('February')
    expect(headingText.textContent).toContain('February')
    expect(headingText.textContent).toContain('2026')
  })

  it('updates the visible month when typing into the focused month control', async () => {
    await renderComponent()

    const monthSelect = getByTestId(
      container,
      CalendarSelectors.calendar.monthSelect
    )
    const headingText = getByTestId(
      container,
      CalendarSelectors.calendar.headingText
    )

    await typeKeys(monthSelect, ['j', 'u', 'n', 'e'])

    expect(monthSelect.textContent).toContain('June')
    expect(headingText.textContent).toContain('June')
    expect(headingText.textContent).toContain('2026')
  })

  it('supports keyboard navigation and selection inside the month dropdown', async () => {
    await renderComponent()

    const monthSelect = getByTestId(
      container,
      CalendarSelectors.calendar.monthSelect
    )

    await openPicker(monthSelect)

    const mayOption = getListboxOptionByLabel('May')

    expect(document.activeElement).toBe(mayOption)

    await typeKeys(mayOption, ['ArrowDown'])

    const juneOption = getListboxOptionByLabel('June')

    expect(document.activeElement).toBe(juneOption)

    await typeKeys(juneOption, ['End'])

    const decemberOption = getListboxOptionByLabel('December')

    expect(document.activeElement).toBe(decemberOption)

    await typeKeys(decemberOption, ['Home'])

    const januaryOption = getListboxOptionByLabel('January')

    expect(document.activeElement).toBe(januaryOption)

    await typeKeys(januaryOption, ['Enter'])

    expect(monthSelect.textContent).toContain('January')
    expect(document.activeElement).toBe(monthSelect)
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
  })

  it('uses plain Gregorian year labels without AD prefixes or jump options', async () => {
    await renderComponent()

    const yearSelect = getByTestId(
      container,
      CalendarSelectors.calendar.yearSelect
    )

    await openPicker(yearSelect)

    const yearOptions = Array.from(
      document.body.querySelectorAll('[role="option"]')
    ).map(option => option.textContent ?? '')

    expect(yearSelect.textContent).toContain('2026')
    expect(yearSelect.textContent).not.toContain('AD')
    expect(yearOptions.some(option => option.includes('AD'))).toBe(false)
    expect(yearOptions.some(option => option.includes('years'))).toBe(false)
  })

  it('updates the visible year when the year dropdown changes', async () => {
    await renderComponent()

    const yearSelect = getByTestId(
      container,
      CalendarSelectors.calendar.yearSelect
    ) as HTMLSelectElement
    const headingText = getByTestId(
      container,
      CalendarSelectors.calendar.headingText
    )

    await openPicker(yearSelect)

    const targetYearOption = Array.from(
      document.body.querySelectorAll('[role="option"]')
    ).find(option => option.textContent?.trim() === '2036') as HTMLElement | undefined

    if (!targetYearOption) {
      throw new Error('Expected year dropdown to render 2036 in the initial range')
    }

    await act(async () => {
      targetYearOption.click()
      await Promise.resolve()
    })

    expect(yearSelect.textContent).toContain('2036')
    expect(headingText.textContent).toContain('2036')
  })

  it('updates the visible year when typing into the focused year control', async () => {
    await renderComponent({
      minValue: parseDate('2024-03-01'),
      maxValue: parseDate('2038-09-01')
    })

    const yearSelect = getByTestId(
      container,
      CalendarSelectors.calendar.yearSelect
    )
    const headingText = getByTestId(
      container,
      CalendarSelectors.calendar.headingText
    )

    await typeKeys(yearSelect, ['2', '0', '3', '6'])

    expect(yearSelect.textContent).toContain('2036')
    expect(headingText.textContent).toContain('2036')
  })

  it('returns focus to the year trigger when the year dropdown closes with Escape', async () => {
    await renderComponent()

    const yearSelect = getByTestId(
      container,
      CalendarSelectors.calendar.yearSelect
    )

    await openPicker(yearSelect)

    const selectedYearOption = getListboxOptionByLabel('2026')

    expect(document.activeElement).toBe(selectedYearOption)

    await typeKeys(selectedYearOption, ['Escape'])

    expect(document.activeElement).toBe(yearSelect)
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
  })

  it('scrolls the year dropdown so the selected year is centered when possible', async () => {
    restoreLayoutMetrics = mockListboxLayoutMetrics()

    await renderComponent()

    const yearSelect = getByTestId(
      container,
      CalendarSelectors.calendar.yearSelect
    )

    await openPicker(yearSelect)

    const yearListbox = document.body.querySelector(
      '[role="listbox"]'
    ) as HTMLElement | null

    if (!yearListbox) {
      throw new Error('Expected year dropdown listbox to be rendered')
    }

    expect(yearListbox.scrollTop).toBe(192)
  })

  it('keeps constrained months visible but disabled in the month dropdown', async () => {
    await renderComponent({
      minValue: parseDate('2026-05-20'),
      maxValue: parseDate('2026-09-01')
    })

    const monthSelect = getByTestId(
      container,
      CalendarSelectors.calendar.monthSelect
    )

    await openPicker(monthSelect)

    const monthOptions = Array.from(
      document.body.querySelectorAll('[role="option"]')
    ) as HTMLButtonElement[]

    expect(monthOptions.map(option => option.textContent?.trim())).toEqual([
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December'
    ])

    const aprilOption = monthOptions.find(
      option => option.textContent?.trim() === 'April'
    )
    const juneOption = monthOptions.find(
      option => option.textContent?.trim() === 'June'
    )
    const octoberOption = monthOptions.find(
      option => option.textContent?.trim() === 'October'
    )

    expect(aprilOption?.disabled).toBe(true)
    expect(juneOption?.disabled).toBe(false)
    expect(octoberOption?.disabled).toBe(true)
  })

  it('limits the year dropdown to the configured min and max years', async () => {
    await renderComponent({
      minValue: parseDate('2024-03-01'),
      maxValue: parseDate('2028-09-01')
    })

    const yearSelect = getByTestId(
      container,
      CalendarSelectors.calendar.yearSelect
    )

    await openPicker(yearSelect)

    expect(
      Array.from(document.body.querySelectorAll('[role="option"]')).map(
        option => option.textContent?.trim()
      )
    ).toEqual(['2024', '2025', '2026', '2027', '2028'])
  })

  it('does not complete a pending range when opening the month dropdown', async () => {
    const onChange = vi.fn()

    await renderRangeComponent({ onChange })

    const startCell = getCalendarCellByLabel(container, '20')

    await act(async () => {
      startCell.click()
      await Promise.resolve()
    })

    const callsAfterStartSelection = onChange.mock.calls.length
    const monthSelect = getByTestId(
      container,
      CalendarSelectors.calendar.monthSelect
    )

    await openPicker(monthSelect)

    expect(onChange).toHaveBeenCalledTimes(callsAfterStartSelection)
    expect(document.body.querySelector('[role="listbox"]')).not.toBeNull()
  })

  it('does not complete a pending range when opening the year dropdown', async () => {
    const onChange = vi.fn()

    await renderRangeComponent({ onChange })

    const startCell = getCalendarCellByLabel(container, '20')

    await act(async () => {
      startCell.click()
      await Promise.resolve()
    })

    const callsAfterStartSelection = onChange.mock.calls.length
    const yearSelect = getByTestId(
      container,
      CalendarSelectors.calendar.yearSelect
    )

    await openPicker(yearSelect)

    expect(onChange).toHaveBeenCalledTimes(callsAfterStartSelection)
    expect(document.body.querySelector('[role="listbox"]')).not.toBeNull()
  })

  it('keeps the date range picker open when opening the month dropdown after selecting a start date', async () => {
    const onChange = vi.fn()

    await renderDateRangePickerComponent({ onChange })

    const startCell = getCalendarCellByLabel(document.body, '20')

    await act(async () => {
      startCell.click()
      await Promise.resolve()
    })

    const callsAfterStartSelection = onChange.mock.calls.length
    const monthSelect = getByTestId(
      document.body,
      CalendarSelectors.calendar.monthSelect
    )

    await openPicker(monthSelect)

    const monthListbox = document.body.querySelector(
      '[role="listbox"]'
    ) as HTMLElement | null

    expect(onChange).toHaveBeenCalledTimes(callsAfterStartSelection)
    expect(
      document.body.querySelector(
        `[data-testid="${DatePickerSelectors.jollyDateRangePicker.pickerContent}"]`
      )
    ).not.toBeNull()
    expect(monthListbox).not.toBeNull()
    expect(
      monthListbox?.closest(
        `[data-testid="${DatePickerSelectors.jollyDateRangePicker.pickerContent}"]`
      )
    ).not.toBeNull()
  })

  it('keeps the date range picker open when opening the year dropdown after selecting a start date', async () => {
    const onChange = vi.fn()

    await renderDateRangePickerComponent({ onChange })

    const startCell = getCalendarCellByLabel(document.body, '20')

    await act(async () => {
      startCell.click()
      await Promise.resolve()
    })

    const callsAfterStartSelection = onChange.mock.calls.length
    const yearSelect = getByTestId(
      document.body,
      CalendarSelectors.calendar.yearSelect
    )

    await openPicker(yearSelect)

    const yearListbox = document.body.querySelector(
      '[role="listbox"]'
    ) as HTMLElement | null

    expect(onChange).toHaveBeenCalledTimes(callsAfterStartSelection)
    expect(
      document.body.querySelector(
        `[data-testid="${DatePickerSelectors.jollyDateRangePicker.pickerContent}"]`
      )
    ).not.toBeNull()
    expect(yearListbox).not.toBeNull()
    expect(
      yearListbox?.closest(
        `[data-testid="${DatePickerSelectors.jollyDateRangePicker.pickerContent}"]`
      )
    ).not.toBeNull()
  })

  it('keeps the date range picker open when selecting a month after choosing a start date', async () => {
    const onChange = vi.fn()

    await renderDateRangePickerComponent({ onChange })

    const startCell = getCalendarCellByLabel(document.body, '20')

    await act(async () => {
      startCell.click()
      await Promise.resolve()
    })

    const callsAfterStartSelection = onChange.mock.calls.length
    const monthSelect = getByTestId(
      document.body,
      CalendarSelectors.calendar.monthSelect
    )

    await openPicker(monthSelect)

    const juneOption = Array.from(
      document.body.querySelectorAll('[role="option"]')
    ).find(option => option.textContent?.trim() === 'June') as HTMLElement | undefined

    if (!juneOption) {
      throw new Error('Expected month dropdown to render June')
    }

    await act(async () => {
      juneOption.click()
      await Promise.resolve()
    })

    expect(onChange).toHaveBeenCalledTimes(callsAfterStartSelection)
    expect(monthSelect.textContent).toContain('June')
    expect(
      document.body.querySelector(
        `[data-testid="${DatePickerSelectors.jollyDateRangePicker.pickerContent}"]`
      )
    ).not.toBeNull()
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
  })

  it('keeps the date range picker open when selecting a year after choosing a start date', async () => {
    const onChange = vi.fn()

    await renderDateRangePickerComponent({ onChange })

    const startCell = getCalendarCellByLabel(document.body, '20')

    await act(async () => {
      startCell.click()
      await Promise.resolve()
    })

    const callsAfterStartSelection = onChange.mock.calls.length
    const yearSelect = getByTestId(
      document.body,
      CalendarSelectors.calendar.yearSelect
    )

    await openPicker(yearSelect)

    const targetYearOption = Array.from(
      document.body.querySelectorAll('[role="option"]')
    ).find(option => option.textContent?.trim() === '2036') as HTMLElement | undefined

    if (!targetYearOption) {
      throw new Error('Expected year dropdown to render 2036')
    }

    await act(async () => {
      targetYearOption.click()
      await Promise.resolve()
    })

    expect(onChange).toHaveBeenCalledTimes(callsAfterStartSelection)
    expect(yearSelect.textContent).toContain('2036')
    expect(
      document.body.querySelector(
        `[data-testid="${DatePickerSelectors.jollyDateRangePicker.pickerContent}"]`
      )
    ).not.toBeNull()
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
  })
})