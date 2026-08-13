// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setComponentTranslations } from '@/service-design-system/lib/translations/global'
import { FeedbackPromptSelectors } from '@/service-design-system/selectors/components/FeedbackPrompt'
import {
  FeedbackPrompt,
  type FeedbackPromptProps,
  type FeedbackPromptValue
} from './FeedbackPrompt'

const getByTestId = (container: HTMLElement, testId: string) => {
  const element = container.querySelector(
    `[data-testid="${testId}"]`
  ) as HTMLElement | null

  if (!element) {
    throw new Error(`Unable to find element with test id: ${testId}`)
  }

  return element
}

const clickElement = (element: HTMLElement) => {
  act(() => {
    element.click()
  })
}

const getFeedbackInput = (
  container: HTMLElement
): HTMLInputElement | HTMLTextAreaElement => {
  const textField = getByTestId(container, FeedbackPromptSelectors.textField)
  const input = textField.querySelector('input, textarea') as
    | HTMLInputElement
    | HTMLTextAreaElement
    | null

  if (!input) {
    throw new Error('Unable to find feedback input')
  }

  return input
}

describe('FeedbackPrompt', () => {
  let container: HTMLDivElement
  let root: Root

  const renderComponent = (props: Partial<FeedbackPromptProps> = {}) => {
    act(() => {
      root.render(<FeedbackPrompt {...props} />)
    })
  }

  beforeEach(() => {
    setComponentTranslations('feedbackPrompt', {}, false)

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })

    container.remove()
    setComponentTranslations('feedbackPrompt', {}, false)
  })

  it('clears validation when commentRequirement changes from required to optional for the current selection', () => {
    const onSubmit = vi.fn()
    const value: FeedbackPromptValue = { thumbs: 'up', text: '' }

    renderComponent({
      value,
      onChange: vi.fn(),
      onSubmit,
      commentRequirement: 'always'
    })

    clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))

    expect(getFeedbackInput(container).getAttribute('aria-invalid')).toBe(
      'true'
    )
    expect(container.textContent).toContain(
      'Please enter feedback before sending.'
    )

    renderComponent({
      value,
      onChange: vi.fn(),
      onSubmit,
      commentRequirement: 'negative-only'
    })

    expect(getFeedbackInput(container).getAttribute('aria-invalid')).not.toBe(
      'true'
    )
    expect(container.textContent).not.toContain(
      'Please enter feedback before sending.'
    )
  })
})
