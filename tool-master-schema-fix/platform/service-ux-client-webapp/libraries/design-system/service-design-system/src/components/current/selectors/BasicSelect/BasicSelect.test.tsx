// @vitest-environment jsdom

import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SelectSelectors } from '@/service-design-system/selectors/components'
import { BasicSelect, SelectItem } from './BasicSelect'

interface SelectOption {
  id: string
  name: string
}

const options: SelectOption[] = [
  { id: '1', name: 'Alpha' },
  { id: '2', name: 'Beta' }
]

const getTriggerLabel = (container: ParentNode): HTMLElement => {
  const label = container.querySelector(
    `[data-testid="${SelectSelectors.label}"]`
  )

  if (!(label instanceof HTMLElement)) {
    throw new Error('Expected BasicSelect to render a clickable label')
  }

  return label
}

const getTriggerButton = (container: ParentNode): HTMLButtonElement => {
  const button = container.querySelector(
    `[data-testid="${SelectSelectors.trigger}"]`
  )

  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('Expected BasicSelect to render a button trigger')
  }

  return button
}

describe('BasicSelect', () => {
  let container: HTMLDivElement
  let root: Root

  const renderComponent = async (component: ReactNode) => {
    await act(async () => {
      root.render(component)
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

  it('focuses the trigger without opening the popover when its label is clicked', async () => {
    await renderComponent(
      <BasicSelect label="Status" items={options}>
        {item => <SelectItem id={item.id}>{item.name}</SelectItem>}
      </BasicSelect>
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
    expect(button.className).toContain('data-[focused]:outline-2')
    expect(button.getAttribute('data-focused')).toBe('true')
  })
})
