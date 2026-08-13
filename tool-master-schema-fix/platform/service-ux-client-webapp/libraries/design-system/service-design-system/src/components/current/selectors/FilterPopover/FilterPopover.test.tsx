// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getPopoverOpenTriggerClasses } from '@/service-design-system/lib/popoverOpenControlStyles'
import { FilterPopoverSelectors } from '@/service-design-system/selectors/components'
import { FilterPopover } from './FilterPopover'

const getByTestId = (container: ParentNode, testId: string): HTMLElement => {
  const element = container.querySelector(
    `[data-testid="${testId}"]`
  ) as HTMLElement | null

  if (!element) {
    throw new Error(`Unable to find element with test id: ${testId}`)
  }

  return element
}

describe('FilterPopover', () => {
  let container: HTMLDivElement
  let root: Root

  const renderComponent = async () => {
    await act(async () => {
      root.render(
        <FilterPopover
          rows={[
            {
              key: 'status',
              label: 'Status',
              control: <button type="button">Status control</button>
            }
          ]}
        />
      )

      await Promise.resolve()
    })
  }

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })

    container.remove()
  })

  it('adds top padding inside the scroll body so the first filter focus ring has room', async () => {
    await renderComponent()

    const trigger = getByTestId(container, FilterPopoverSelectors.trigger)

    await act(async () => {
      trigger.click()
      await Promise.resolve()
    })

    const popover = getByTestId(document.body, FilterPopoverSelectors.popover)
    const scrollBody = popover.querySelector('.overflow-y-auto')

    if (!(scrollBody instanceof HTMLDivElement)) {
      throw new Error('Expected FilterPopover to render a scroll body')
    }

    expect(scrollBody.className).toContain('pt-1')
  })

  it('applies the shared popover-open trigger styling to the trigger button', async () => {
    await renderComponent()

    const trigger = getByTestId(container, FilterPopoverSelectors.trigger)
    const triggerOpenClasses = getPopoverOpenTriggerClasses()

    expect(trigger.className).toContain(triggerOpenClasses)
  })
})
