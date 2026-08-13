// @vitest-environment jsdom

import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PickerSelectors } from '@/service-design-system/selectors/components'
import { PopoverSelectors } from '@/service-design-system/selectors/components/Popover'
import { TagSelectors } from '@/service-design-system/selectors/components/Tag'
import { BasicPicker } from './BasicPicker'

let resizeObserverCallbacks: ResizeObserverCallback[] = []

interface PickerOption {
  id: string
  name: string
}

const options: PickerOption[] = [
  { id: '1', name: 'Alpha' },
  { id: '2', name: 'Beta' }
]

class MockResizeObserver {
  private readonly _callback: ResizeObserverCallback

  constructor(callback: ResizeObserverCallback) {
    this._callback = callback
    resizeObserverCallbacks.push(callback)
  }

  observe() {}

  unobserve() {}

  disconnect() {
    resizeObserverCallbacks = resizeObserverCallbacks.filter(
      callback => callback !== this._callback
    )
  }
}

class MockIntersectionObserver {
  observe() {}

  unobserve() {}

  disconnect() {}

  takeRecords(): IntersectionObserverEntry[] {
    return []
  }

  root = null
  rootMargin = '0px'
  thresholds = []
}

const getTriggerButton = (container: ParentNode): HTMLButtonElement => {
  const button = container.querySelector(
    `[data-testid="${PickerSelectors.button}"]`
  )

  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('Expected BasicPicker to render a button trigger')
  }

  return button
}

const getPopoverContent = (): HTMLElement => {
  const popover = document.body.querySelector(
    `[data-testid="${PopoverSelectors.content}"]`
  )

  if (!(popover instanceof HTMLElement)) {
    throw new Error('Expected BasicPicker to render a popover container')
  }

  return popover
}

const getTriggerLabel = (container: ParentNode): HTMLElement => {
  const label = container.querySelector(
    `[data-testid="${PickerSelectors.label}"]`
  )

  if (!(label instanceof HTMLElement)) {
    throw new Error('Expected BasicPicker to render a clickable label')
  }

  return label
}

const getButtonNestingWarnings = (calls: unknown[][]): string[] =>
  calls
    .map(args => args.map(String).join(' '))
    .filter(
      message =>
        message.includes('button') &&
        (message.includes('descendant') ||
          message.includes('validateDOMNesting') ||
          message.includes('In HTML'))
    )

const setElementLayoutMetrics = (
  element: HTMLDivElement,
  {
    clientHeight,
    scrollHeight,
    clientWidth,
    offsetWidth,
    rectHeight,
    rectWidth
  }: {
    clientHeight: number
    scrollHeight: number
    clientWidth: number
    offsetWidth: number
    rectHeight: number
    rectWidth: number
  }
) => {
  Object.defineProperty(element, 'clientHeight', {
    configurable: true,
    value: clientHeight
  })
  Object.defineProperty(element, 'scrollHeight', {
    configurable: true,
    value: scrollHeight
  })
  Object.defineProperty(element, 'clientWidth', {
    configurable: true,
    value: clientWidth
  })
  Object.defineProperty(element, 'offsetWidth', {
    configurable: true,
    value: offsetWidth
  })
  element.getBoundingClientRect = vi.fn(
    () =>
      ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: rectWidth,
        bottom: rectHeight,
        width: rectWidth,
        height: rectHeight,
        toJSON: () => ({})
      }) as DOMRect
  )
}

const triggerResizeObservers = async (target: Element) => {
  await act(async () => {
    for (const callback of resizeObserverCallbacks) {
      callback(
        [
          {
            target,
            contentRect: target.getBoundingClientRect()
          } as ResizeObserverEntry
        ],
        {} as ResizeObserver
      )
    }

    await Promise.resolve()
  })
}

const clickElement = async (element: HTMLElement) => {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent('mousedown', {
        bubbles: true,
        button: 0
      })
    )
    element.dispatchEvent(
      new MouseEvent('mouseup', {
        bubbles: true,
        button: 0
      })
    )
    element.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        button: 0
      })
    )

    await Promise.resolve()
  })
}

describe('BasicPicker', () => {
  let container: HTMLDivElement
  let root: Root
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>
  let originalResizeObserver: typeof globalThis.ResizeObserver
  let originalIntersectionObserver: typeof globalThis.IntersectionObserver
  let originalRequestAnimationFrame: typeof globalThis.requestAnimationFrame
  let originalCancelAnimationFrame: typeof globalThis.cancelAnimationFrame

  const renderComponent = async (component: ReactNode) => {
    await act(async () => {
      root.render(component)
      await Promise.resolve()
    })
  }

  beforeEach(() => {
    resizeObserverCallbacks = []
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    originalResizeObserver = globalThis.ResizeObserver
    originalIntersectionObserver = globalThis.IntersectionObserver
    originalRequestAnimationFrame = globalThis.requestAnimationFrame
    originalCancelAnimationFrame = globalThis.cancelAnimationFrame

    globalThis.ResizeObserver =
      MockResizeObserver as unknown as typeof ResizeObserver
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver
    globalThis.requestAnimationFrame = ((callback: FrameRequestCallback) => {
      callback(0)
      return 0
    }) as typeof requestAnimationFrame
    globalThis.cancelAnimationFrame = (() => {}) as typeof cancelAnimationFrame

    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })

    consoleErrorSpy.mockRestore()

    globalThis.ResizeObserver = originalResizeObserver
    globalThis.IntersectionObserver = originalIntersectionObserver
    globalThis.requestAnimationFrame = originalRequestAnimationFrame
    globalThis.cancelAnimationFrame = originalCancelAnimationFrame

    container.remove()
  })

  it('keeps custom trigger text inside phrasing content within the trigger button', async () => {
    await renderComponent(
      <BasicPicker
        options={options}
        selectedIds={['1']}
        renderTriggerLabel={({ selectedItems }) => selectedItems[0]?.name ?? ''}
      />
    )

    const button = getTriggerButton(container)

    expect(button.firstElementChild?.tagName).toBe('SPAN')
    expect(button.querySelector('div')).toBeNull()
    expect(getButtonNestingWarnings(consoleErrorSpy.mock.calls)).toHaveLength(0)
  })

  it('keeps tags mode spacer content inside phrasing content within the trigger button', async () => {
    await renderComponent(
      <BasicPicker
        options={options}
        selectedIds={['1', '2']}
        triggerLabelMode="tags"
      />
    )

    const button = getTriggerButton(container)

    expect(button.firstElementChild?.tagName).toBe('SPAN')
    expect(button.querySelector('div')).toBeNull()
    expect(getButtonNestingWarnings(consoleErrorSpy.mock.calls)).toHaveLength(0)
  })

  it('does not invoke a custom trigger label when tags own the visible content', async () => {
    const renderTriggerLabel = vi.fn(
      ({ selectedItems }: { selectedItems: PickerOption[] }) =>
        selectedItems.map(item => item.name).join(', ')
    )

    await renderComponent(
      <BasicPicker
        options={options}
        selectedIds={['1', '2']}
        triggerLabelMode="tags"
        renderTriggerLabel={renderTriggerLabel}
      />
    )

    expect(renderTriggerLabel).not.toHaveBeenCalled()
  })

  it('defaults the popover above the control in tags mode', async () => {
    await renderComponent(
      <BasicPicker
        options={options}
        selectedIds={['1', '2']}
        triggerLabelMode="tags"
      />
    )

    await clickElement(getTriggerButton(container))

    expect(getPopoverContent().getAttribute('data-placement')).toMatch(/^top/)
  })

  it('preserves an explicit popover placement override in tags mode', async () => {
    await renderComponent(
      <BasicPicker
        options={options}
        selectedIds={['1', '2']}
        triggerLabelMode="tags"
        popoverProps={{ placement: 'bottom start' }}
      />
    )

    await clickElement(getTriggerButton(container))

    expect(getPopoverContent().getAttribute('data-placement')).toMatch(
      /^bottom/
    )
  })

  it('focuses the trigger without opening the popover when its label is clicked', async () => {
    await renderComponent(
      <BasicPicker label="Status" options={options} selectedIds={[]} />
    )

    const label = getTriggerLabel(container)
    const button = getTriggerButton(container)

    await act(async () => {
      label.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true
        })
      )

      await Promise.resolve()
    })

    expect(document.activeElement).toBe(button)
    expect(button.getAttribute('aria-expanded')).not.toBe('true')
  })

  it('only makes the tags scroll surface interactive when tags overflow', async () => {
    await renderComponent(
      <BasicPicker
        options={options}
        selectedIds={['1', '2']}
        triggerLabelMode="tags"
      />
    )

    const selectedItemsGroup = container.querySelector(
      `[data-testid="${TagSelectors.group.container}"]`
    )
    const tagsScrollContainer = selectedItemsGroup?.parentElement
    const tagsOverlayContainer = tagsScrollContainer?.parentElement

    if (!(tagsScrollContainer instanceof HTMLDivElement)) {
      throw new Error(
        'Expected BasicPicker to render a scrollable tags container'
      )
    }

    if (!(tagsOverlayContainer instanceof HTMLDivElement)) {
      throw new Error(
        'Expected BasicPicker to render a positioned tags overlay container'
      )
    }

    expect(tagsScrollContainer.className).toContain('pointer-events-none')
    expect(tagsOverlayContainer.style.right).toBe('31px')

    setElementLayoutMetrics(tagsScrollContainer, {
      clientHeight: 360,
      scrollHeight: 520,
      clientWidth: 85,
      offsetWidth: 100,
      rectHeight: 360,
      rectWidth: 100
    })

    await triggerResizeObservers(tagsScrollContainer)

    expect(tagsScrollContainer.className).toContain('pointer-events-auto')

    await act(async () => {
      tagsScrollContainer.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          clientX: 0,
          clientY: 0
        })
      )

      await Promise.resolve()
    })

    if (!(document.activeElement instanceof HTMLInputElement)) {
      throw new Error(
        'Expected BasicPicker to focus the search input when the popover opens'
      )
    }

    expect(document.activeElement.type).toBe('search')
    expect(document.activeElement.placeholder).toBe('Search...')
  })

  it('debounces immediate onChange so rapid selections collapse into one update', async () => {
    vi.useFakeTimers()

    try {
      const handleChange = vi.fn()

      await renderComponent(
        <BasicPicker
          options={options}
          optionKey="id"
          optionLabel="name"
          onChange={handleChange}
          immediateChangeDebounceMs={100}
        />
      )

      const button = getTriggerButton(container)

      await clickElement(button)

      const pickerOptions = Array.from(
        document.body.querySelectorAll(
          `[data-testid="${PickerSelectors.gridlistitem}"]`
        )
      )
      const alphaOption = pickerOptions.find(
        option => option.textContent?.trim() === 'Alpha'
      )
      const betaOption = pickerOptions.find(
        option => option.textContent?.trim() === 'Beta'
      )

      if (!(alphaOption instanceof HTMLElement)) {
        throw new Error('Expected BasicPicker to render Alpha as an option')
      }

      if (!(betaOption instanceof HTMLElement)) {
        throw new Error('Expected BasicPicker to render Beta as an option')
      }

      await clickElement(alphaOption)
      await clickElement(betaOption)

      expect(handleChange).not.toHaveBeenCalled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(99)
      })

      expect(handleChange).not.toHaveBeenCalled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1)
      })

      expect(handleChange).toHaveBeenCalledTimes(1)
      expect(handleChange.mock.calls[0]?.[0]).toEqual(options)
    } finally {
      vi.useRealTimers()
    }
  })

  it('defers onChange until the popover closes when configured', async () => {
    const handleChange = vi.fn()

    await renderComponent(
      <BasicPicker
        options={options}
        optionKey="id"
        optionLabel="name"
        onChange={handleChange}
        onChangeBehavior="on-close"
      />
    )

    const button = getTriggerButton(container)

    await clickElement(button)

    const alphaOption = Array.from(
      document.body.querySelectorAll(
        `[data-testid="${PickerSelectors.gridlistitem}"]`
      )
    ).find(option => option.textContent?.trim() === 'Alpha')

    if (!(alphaOption instanceof HTMLElement)) {
      throw new Error('Expected BasicPicker to render Alpha as an option')
    }

    await clickElement(alphaOption)

    expect(handleChange).not.toHaveBeenCalled()

    await clickElement(button)

    expect(handleChange).toHaveBeenCalledTimes(1)
    expect(handleChange.mock.calls[0]?.[0]).toEqual([options[0]])
  })

  it('does not emit onChange on close when deferred selections return to the original value', async () => {
    const handleChange = vi.fn()

    await renderComponent(
      <BasicPicker
        options={options}
        optionKey="id"
        optionLabel="name"
        selectedIds={['1']}
        onChange={handleChange}
        onChangeBehavior="on-close"
      />
    )

    const button = getTriggerButton(container)

    await clickElement(button)

    const alphaOption = Array.from(
      document.body.querySelectorAll(
        `[data-testid="${PickerSelectors.gridlistitem}"]`
      )
    ).find(option => option.textContent?.trim() === 'Alpha')

    if (!(alphaOption instanceof HTMLElement)) {
      throw new Error('Expected BasicPicker to render Alpha as an option')
    }

    await clickElement(alphaOption)
    await clickElement(alphaOption)
    await clickElement(button)

    expect(handleChange).not.toHaveBeenCalled()
  })

  describe('Select all threshold', () => {
    const buildOptions = (count: number): PickerOption[] =>
      Array.from({ length: count }, (_, index) => ({
        id: String(index + 1),
        name: `Option ${index + 1}`
      }))

    const getSelectAllButton = (): HTMLButtonElement | null => {
      const element = document.body.querySelector(
        `[data-testid="${PickerSelectors.selectAllButton}"]`
      )

      return element instanceof HTMLButtonElement ? element : null
    }

    const getSelectAllInfo = (): HTMLButtonElement | null => {
      const element = document.body.querySelector(
        `[data-testid="${PickerSelectors.selectAllDisabledInfo}"]`
      )

      return element instanceof HTMLButtonElement ? element : null
    }

    it('disables the "Select all" button when the option count exceeds the default threshold', async () => {
      await renderComponent(<BasicPicker options={buildOptions(25)} />)

      await clickElement(getTriggerButton(container))

      const selectAllButton = getSelectAllButton()
      expect(selectAllButton).not.toBeNull()
      expect(selectAllButton?.disabled).toBe(true)
    })

    it('keeps the "Select all" button enabled when the option count is within the default threshold', async () => {
      await renderComponent(<BasicPicker options={buildOptions(20)} />)

      await clickElement(getTriggerButton(container))

      const selectAllButton = getSelectAllButton()
      expect(selectAllButton).not.toBeNull()
      expect(selectAllButton?.disabled).toBe(false)
    })

    it('respects a custom selectAllThreshold', async () => {
      await renderComponent(
        <BasicPicker options={buildOptions(6)} selectAllThreshold={5} />
      )

      await clickElement(getTriggerButton(container))

      expect(getSelectAllButton()?.disabled).toBe(true)
    })

    it('does not disable the "Select all" button when selectAllThreshold is null', async () => {
      await renderComponent(
        <BasicPicker options={buildOptions(50)} selectAllThreshold={null} />
      )

      await clickElement(getTriggerButton(container))

      const selectAllButton = getSelectAllButton()
      expect(selectAllButton).not.toBeNull()
      expect(selectAllButton?.disabled).toBe(false)
    })

    it('disables "Select all" when no options are showing, regardless of the threshold', async () => {
      // Threshold disabled, so this can only be the "nothing to select" rule.
      await renderComponent(
        <BasicPicker options={buildOptions(0)} selectAllThreshold={null} />
      )

      await clickElement(getTriggerButton(container))

      expect(getSelectAllButton()?.disabled).toBe(true)
    })

    it('exposes a focusable info affordance explaining "Select all" while disabled', async () => {
      await renderComponent(
        <BasicPicker
          options={buildOptions(25)}
          selectAllDisabledLabel="Filter first"
        />
      )

      await clickElement(getTriggerButton(container))

      // The explanation lives on the always-accessible info trigger (a disabled
      // button cannot hold a focus tooltip). It names itself with the reason.
      const info = getSelectAllInfo()
      expect(info).not.toBeNull()
      expect(info?.getAttribute('aria-label')).toBe('Filter first')
      expect(info?.getAttribute('tabindex')).not.toBe('-1')
    })

    it('keeps the "Select all" name and describes the disabled reason via aria-describedby', async () => {
      await renderComponent(
        <BasicPicker
          options={buildOptions(25)}
          selectAllDisabledLabel="Filter first"
        />
      )

      await clickElement(getTriggerButton(container))

      const selectAllButton = getSelectAllButton()
      // The accessible name stays "Select all" (not replaced by the reason)...
      expect(selectAllButton?.textContent).toContain('Select all')
      expect(selectAllButton?.getAttribute('aria-label')).toBeNull()
      // ...and the reason is exposed as a description on the disabled button.
      const describedBy = selectAllButton?.getAttribute('aria-describedby')
      expect(describedBy).toBeTruthy()
      const description = describedBy
        ? document.getElementById(describedBy)
        : null
      expect(description?.textContent).toBe('Filter first')
    })

    it('shows the info affordance even when "Select all" is enabled', async () => {
      await renderComponent(<BasicPicker options={buildOptions(20)} />)

      await clickElement(getTriggerButton(container))

      // Shown whenever a threshold applies (not toggled with the disabled
      // state), so the row never shifts and the hint is always reachable.
      const info = getSelectAllInfo()
      expect(info).not.toBeNull()
      expect(info?.className).not.toContain('invisible')
      expect(info?.getAttribute('tabindex')).not.toBe('-1')
    })

    it('omits the info affordance when the threshold is disabled', async () => {
      await renderComponent(
        <BasicPicker options={buildOptions(50)} selectAllThreshold={null} />
      )

      await clickElement(getTriggerButton(container))

      expect(getSelectAllInfo()).toBeNull()
    })

    it('includes the active threshold in the default info text', async () => {
      await renderComponent(
        <BasicPicker options={buildOptions(25)} selectAllThreshold={7} />
      )

      await clickElement(getTriggerButton(container))

      // Default label is a callback that references the threshold.
      expect(getSelectAllInfo()?.getAttribute('aria-label')).toContain('7')
    })

    it('supports a callback selectAllDisabledLabel receiving the threshold', async () => {
      await renderComponent(
        <BasicPicker
          options={buildOptions(25)}
          selectAllThreshold={9}
          selectAllDisabledLabel={threshold => `Max is ${threshold}`}
        />
      )

      await clickElement(getTriggerButton(container))

      expect(getSelectAllInfo()?.getAttribute('aria-label')).toBe('Max is 9')
    })
  })

  describe('Clear all disabled state', () => {
    const getClearAllButton = (): HTMLButtonElement | null => {
      const element = document.body.querySelector(
        `[data-testid="${PickerSelectors.clearAllButton}"]`
      )

      return element instanceof HTMLButtonElement ? element : null
    }

    it('disables "Clear all" when there is no selection to clear', async () => {
      await renderComponent(<BasicPicker options={options} />)

      await clickElement(getTriggerButton(container))

      expect(getClearAllButton()?.disabled).toBe(true)
    })

    it('enables "Clear all" once something is selected', async () => {
      await renderComponent(
        <BasicPicker options={options} selectedIds={['1']} />
      )

      await clickElement(getTriggerButton(container))

      expect(getClearAllButton()?.disabled).toBe(false)
    })
  })
})
