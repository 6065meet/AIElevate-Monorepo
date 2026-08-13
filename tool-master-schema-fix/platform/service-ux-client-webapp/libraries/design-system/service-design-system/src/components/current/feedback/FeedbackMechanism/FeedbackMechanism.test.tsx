// @vitest-environment jsdom

import { act, useEffect, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setComponentTranslations } from '@/service-design-system/lib/translations/global'
import { FeedbackButtonSelectors } from '@/service-design-system/selectors/components/FeedbackButton'
import { FeedbackMechanismSelectors } from '@/service-design-system/selectors/components/FeedbackMechanism'
import { FeedbackPromptSelectors } from '@/service-design-system/selectors/components/FeedbackPrompt'
import {
  FeedbackMechanism,
  type FeedbackMechanismProps,
  type FeedbackSubmissionState
} from './FeedbackMechanism'

const getByTestId = (container: HTMLElement, testId: string) => {
  const element = container.querySelector(
    `[data-testid="${testId}"]`
  ) as HTMLElement | null

  if (!element) {
    throw new Error(`Unable to find element with test id: ${testId}`)
  }

  return element
}

const queryByTestId = (container: HTMLElement, testId: string) =>
  container.querySelector(`[data-testid="${testId}"]`) as HTMLElement | null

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

const typeInFeedbackInput = (container: HTMLElement, text: string) => {
  const input = getFeedbackInput(container)

  const nativeValueSetter = Object.getOwnPropertyDescriptor(
    input instanceof window.HTMLInputElement
      ? window.HTMLInputElement.prototype
      : window.HTMLTextAreaElement.prototype,
    'value'
  )?.set

  act(() => {
    if (nativeValueSetter) {
      nativeValueSetter.call(input, text)
    } else {
      input.value = text
    }

    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

const submitThumbsUpFeedback = (container: HTMLElement, text?: string) => {
  const thumbsButtons = container.querySelectorAll(
    `[data-testid="${FeedbackButtonSelectors.container}"]`
  )

  if (thumbsButtons.length === 0) {
    throw new Error('Unable to find feedback thumbs buttons')
  }

  clickElement(thumbsButtons[0] as HTMLElement)
  typeInFeedbackInput(container, text ?? 'This helped a lot')
  clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))
}

interface ControlledSubmissionHarnessProps
  extends Partial<FeedbackMechanismProps> {
  finalState?: FeedbackSubmissionState
  delayMs?: number
}

const ControlledSubmissionHarness = ({
  finalState = 'success',
  delayMs = 0,
  onSubmit,
  onDismissResult,
  ...props
}: ControlledSubmissionHarnessProps) => {
  const [submissionState, setSubmissionState] =
    useState<FeedbackSubmissionState>('idle')
  const timeoutIdRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timeoutIdRef.current !== null) {
        window.clearTimeout(timeoutIdRef.current)
      }
    },
    []
  )

  return (
    <FeedbackMechanism
      {...props}
      submissionState={submissionState}
      onSubmit={feedback => {
        onSubmit?.(feedback)
        setSubmissionState('submitting')

        if (finalState === 'submitting') {
          return
        }

        if (delayMs <= 0) {
          setSubmissionState(finalState)
          return
        }

        timeoutIdRef.current = window.setTimeout(() => {
          setSubmissionState(finalState)
        }, delayMs)
      }}
      onDismissResult={() => {
        setSubmissionState('idle')
        onDismissResult?.()
      }}
    />
  )
}

describe('FeedbackMechanism', () => {
  let container: HTMLDivElement
  let root: Root

  const renderComponent = (props: Partial<FeedbackMechanismProps> = {}) => {
    act(() => {
      root.render(<FeedbackMechanism {...props} />)
    })
  }

  const renderControlledHarness = (props: ControlledSubmissionHarnessProps) => {
    act(() => {
      root.render(<ControlledSubmissionHarness {...props} />)
    })
  }

  beforeEach(() => {
    vi.useRealTimers()
    setComponentTranslations('feedbackPrompt', {}, false)
    setComponentTranslations('feedbackMechanism', {}, false)

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })

    container.remove()
    vi.useRealTimers()
    setComponentTranslations('feedbackPrompt', {}, false)
    setComponentTranslations('feedbackMechanism', {}, false)
  })

  it('renders initial prompt state', () => {
    renderComponent()

    const prompt = getByTestId(container, FeedbackMechanismSelectors.prompt)

    expect(
      getByTestId(container, FeedbackMechanismSelectors.container)
    ).toBeTruthy()
    expect(prompt).toBeTruthy()
    expect(prompt.classList.contains('w-full')).toBe(true)
    expect(
      getByTestId(container, FeedbackPromptSelectors.question)
    ).toBeTruthy()
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
  })

  it('calls onSubmit with payload and does not auto-show a result while state is idle', () => {
    const onSubmit = vi.fn()
    renderComponent({ onSubmit })

    submitThumbsUpFeedback(container, 'Very helpful')

    expect(onSubmit).toHaveBeenCalledWith({
      thumbs: 'up',
      text: 'Very helpful'
    })
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
  })

  it('disables send action when onSubmit is not provided', () => {
    renderComponent()

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[0] as HTMLElement)

    const sendButton = getByTestId(
      container,
      FeedbackPromptSelectors.sendButton
    )

    expect(sendButton.hasAttribute('disabled')).toBe(true)
  })

  it('renders success result variant and default message when submissionState is success', () => {
    renderComponent({ submissionState: 'success' })

    const successAlert = getByTestId(
      container,
      FeedbackMechanismSelectors.successAlert
    )

    expect(successAlert.getAttribute('data-variant')).toBe('success')
    expect(successAlert.textContent).toContain('Thank you for your feedback.')
  })

  it('renders error result variant and default message when submissionState is error', () => {
    renderComponent({ submissionState: 'error' })

    const errorAlert = getByTestId(
      container,
      FeedbackMechanismSelectors.successAlert
    )

    expect(errorAlert.getAttribute('data-variant')).toBe('error')
    expect(errorAlert.textContent).toContain(
      'We could not send your feedback. Please try again.'
    )
  })

  it('dismisses rendered result and calls onDismissResult', () => {
    const onDismissResult = vi.fn()
    renderComponent({ submissionState: 'success', onDismissResult })

    clickElement(
      getByTestId(container, FeedbackMechanismSelectors.dismissButton)
    )

    expect(onDismissResult).toHaveBeenCalledTimes(1)
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
  })

  it('auto-dismisses success results after the default timeout', () => {
    vi.useFakeTimers()

    const onDismissResult = vi.fn()

    renderControlledHarness({
      finalState: 'success',
      delayMs: 0,
      onDismissResult
    })

    submitThumbsUpFeedback(container, 'Timed success')

    expect(
      getByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(4999)
    })

    expect(
      getByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeTruthy()
    expect(onDismissResult).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(onDismissResult).toHaveBeenCalledTimes(1)
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
  })

  it('auto-dismisses error results after the default timeout', () => {
    vi.useFakeTimers()

    const onDismissResult = vi.fn()

    renderControlledHarness({
      finalState: 'error',
      delayMs: 0,
      onDismissResult
    })

    submitThumbsUpFeedback(container, 'Timed error')

    const errorAlert = getByTestId(
      container,
      FeedbackMechanismSelectors.successAlert
    )

    expect(errorAlert.getAttribute('data-variant')).toBe('error')

    act(() => {
      vi.advanceTimersByTime(9999)
    })

    expect(
      getByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeTruthy()
    expect(onDismissResult).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(onDismissResult).toHaveBeenCalledTimes(1)
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
  })

  it('supports custom auto-dismiss timing for result alerts', () => {
    vi.useFakeTimers()

    const onDismissResult = vi.fn()

    renderControlledHarness({
      finalState: 'error',
      delayMs: 0,
      onDismissResult,
      resultAutoDismiss: {
        error: 120
      }
    })

    submitThumbsUpFeedback(container, 'Custom timeout')

    act(() => {
      vi.advanceTimersByTime(119)
    })

    expect(
      getByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(onDismissResult).toHaveBeenCalledTimes(1)
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
  })

  it('keeps result alerts visible when auto-dismiss is disabled', () => {
    vi.useFakeTimers()

    const onDismissResult = vi.fn()

    renderControlledHarness({
      finalState: 'success',
      delayMs: 0,
      onDismissResult,
      resultAutoDismiss: false
    })

    submitThumbsUpFeedback(container, 'Persistent result')

    act(() => {
      vi.advanceTimersByTime(15000)
    })

    expect(onDismissResult).not.toHaveBeenCalled()
    expect(
      getByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeTruthy()
  })

  it.each([
    'success',
    'error'
  ] as const)('clears the %s result when the user clicks a thumb to start over', finalState => {
    const onDismissResult = vi.fn()

    renderControlledHarness({ finalState, onDismissResult })
    submitThumbsUpFeedback(container, 'Try again flow')

    expect(
      getByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeTruthy()

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[1] as HTMLElement)

    expect(onDismissResult).toHaveBeenCalledTimes(1)
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
  })

  it('requires non-whitespace thumbs-down feedback text before submit and clears validation when user types valid text', () => {
    const onSubmit = vi.fn()
    renderComponent({ onSubmit })

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[1] as HTMLElement)

    const feedbackInput = getFeedbackInput(container)
    expect(feedbackInput).toBeTruthy()
    expect(feedbackInput.tagName).toBe('TEXTAREA')

    typeInFeedbackInput(container, '   ')
    clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
    expect(document.activeElement).toBe(feedbackInput)
    expect(feedbackInput.getAttribute('aria-invalid')).toBe('true')
    expect(container.textContent).toContain(
      'Please enter feedback before sending.'
    )

    typeInFeedbackInput(container, 'Useful detail')

    expect(feedbackInput.getAttribute('aria-invalid')).not.toBe('true')
    expect(container.textContent).not.toContain(
      'Please enter feedback before sending.'
    )

    clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))

    expect(onSubmit).toHaveBeenCalledWith({
      thumbs: 'down',
      text: 'Useful detail'
    })
  })

  it('allows empty thumbs-up feedback by default', () => {
    const onSubmit = vi.fn()
    renderComponent({ onSubmit })

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[0] as HTMLElement)
    clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))

    expect(onSubmit).toHaveBeenCalledWith({
      thumbs: 'up',
      text: ''
    })
    expect(getFeedbackInput(container).getAttribute('aria-invalid')).not.toBe(
      'true'
    )
  })

  it('requires non-whitespace thumbs-up feedback when commentRequirement is always', () => {
    const onSubmit = vi.fn()
    renderComponent({ onSubmit, commentRequirement: 'always' })

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[0] as HTMLElement)

    const feedbackInput = getFeedbackInput(container)
    clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(feedbackInput)
    expect(feedbackInput.getAttribute('aria-invalid')).toBe('true')
    expect(container.textContent).toContain(
      'Please enter feedback before sending.'
    )
  })

  it('allows empty thumbs-down feedback when commentRequirement is never', () => {
    const onSubmit = vi.fn()
    renderComponent({ onSubmit, commentRequirement: 'never' })

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[1] as HTMLElement)
    clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))

    expect(onSubmit).toHaveBeenCalledWith({
      thumbs: 'down',
      text: ''
    })
    expect(getFeedbackInput(container).getAttribute('aria-invalid')).not.toBe(
      'true'
    )
  })

  it('renders a single-line input and applies maxLength when multiline is false', () => {
    renderComponent({ multiline: false, maxLength: 120 })

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[0] as HTMLElement)

    const feedbackInput = getFeedbackInput(container)
    expect(feedbackInput.tagName).toBe('INPUT')
    expect(feedbackInput.getAttribute('maxlength')).toBe('120')
  })

  it('applies multilineRows to textarea when multiline is true', () => {
    renderComponent({ multiline: true, multilineRows: 6 })

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[0] as HTMLElement)

    const feedbackInput = getFeedbackInput(container)
    expect(feedbackInput.tagName).toBe('TEXTAREA')
    expect(feedbackInput.getAttribute('rows')).toBe('6')
  })

  it('passes stacked layout to prompt so input and actions render in stacked order', () => {
    renderComponent({ layout: 'stacked' })

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[0] as HTMLElement)

    const expandedContent = getByTestId(
      container,
      FeedbackPromptSelectors.expandedContent
    )
    const inputRow = getByTestId(container, FeedbackPromptSelectors.inputRow)
    const actionsRow = getByTestId(
      container,
      FeedbackPromptSelectors.actionsRow
    )

    expect(inputRow.parentElement).toBe(expandedContent)
    expect(actionsRow.parentElement).toBe(expandedContent)
    expect(expandedContent.firstElementChild).toBe(inputRow)
    expect(expandedContent.lastElementChild).toBe(actionsRow)
    expect(actionsRow.classList.contains('justify-end')).toBe(true)
  })

  it('uses a vertical container and renders result alert on a separate full row in stacked layout', () => {
    renderComponent({ layout: 'stacked', submissionState: 'success' })

    const mechanismContainer = getByTestId(
      container,
      FeedbackMechanismSelectors.container
    )
    const prompt = getByTestId(container, FeedbackMechanismSelectors.prompt)
    const resultAlert = getByTestId(
      container,
      FeedbackMechanismSelectors.successAlert
    )
    const resultRow = resultAlert.parentElement as HTMLElement | null

    expect(mechanismContainer.classList.contains('flex-col')).toBe(true)
    expect(mechanismContainer.classList.contains('flex-wrap')).toBe(false)
    expect(mechanismContainer.classList.contains('items-stretch')).toBe(true)
    expect(resultRow).toBeTruthy()
    expect(resultRow?.classList.contains('w-full')).toBe(true)
    expect(resultRow?.classList.contains('basis-full')).toBe(true)
    expect(prompt.classList.contains('w-full')).toBe(true)
    expect(prompt.classList.contains('w-fit')).toBe(false)
    expect(prompt.classList.contains('min-w-[16rem]')).toBe(false)
    expect(prompt.parentElement).toBe(mechanismContainer)
    expect(resultRow?.parentElement).toBe(mechanismContainer)
    expect(resultRow?.previousElementSibling).toBe(prompt)
  })

  it('keeps inline container wrapping behavior unchanged', () => {
    renderComponent({ layout: 'inline', submissionState: 'success' })

    const mechanismContainer = getByTestId(
      container,
      FeedbackMechanismSelectors.container
    )
    const successAlert = getByTestId(
      container,
      FeedbackMechanismSelectors.successAlert
    )
    const successRow = successAlert.parentElement as HTMLElement | null

    expect(mechanismContainer.classList.contains('flex-wrap')).toBe(true)
    expect(mechanismContainer.classList.contains('flex-col')).toBe(false)
    expect(successRow).toBeTruthy()
    expect(successRow?.classList.contains('min-w-[16rem]')).toBe(true)
    expect(successRow?.classList.contains('grow')).toBe(true)
    expect(successRow?.classList.contains('basis-[20rem]')).toBe(true)
  })

  it('disables prompt controls and shows sending state while submitting', () => {
    const onSubmit = vi.fn()

    renderControlledHarness({ onSubmit, finalState: 'submitting' })

    submitThumbsUpFeedback(container, 'Submitting state check')

    const sendButton = getByTestId(
      container,
      FeedbackPromptSelectors.sendButton
    )
    const cancelButton = getByTestId(
      container,
      FeedbackPromptSelectors.cancelButton
    )
    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )

    expect(onSubmit).toHaveBeenCalledWith({
      thumbs: 'up',
      text: 'Submitting state check'
    })
    expect(sendButton.hasAttribute('disabled')).toBe(true)
    expect(cancelButton.hasAttribute('disabled')).toBe(true)
    expect(sendButton.textContent).toContain('Sending')
    expect(
      getByTestId(container, FeedbackPromptSelectors.sendLoadingIndicator)
    ).toBeTruthy()
    expect((thumbsButtons[0] as HTMLElement).hasAttribute('disabled')).toBe(
      true
    )
    expect((thumbsButtons[1] as HTMLElement).hasAttribute('disabled')).toBe(
      true
    )
    expect(
      queryByTestId(container, FeedbackMechanismSelectors.successAlert)
    ).toBeNull()
  })

  it('supports translation overrides from props and global translation context', () => {
    vi.useFakeTimers()

    setComponentTranslations(
      'feedbackMechanism',
      {
        question: 'Was this from context?',
        successMessage: 'Context success message',
        errorMessage: 'Context error message',
        sendingLabel: 'Context sending label'
      },
      false
    )

    renderControlledHarness({
      finalState: 'error',
      delayMs: 20,
      commentRequirement: 'always',
      translations: {
        question: 'Was this from props?',
        feedbackPlaceholder: 'Share your thoughts',
        feedbackRequiredMessage: 'Please add details before sending',
        sendLabel: 'Send now',
        sendingLabel: 'Sending now...',
        cancelLabel: 'Skip',
        successMessage: 'Success from props',
        errorMessage: 'Error from props',
        dismissAriaLabel: 'Dismiss this result message'
      }
    })

    expect(
      getByTestId(container, FeedbackPromptSelectors.question).textContent
    ).toContain('Was this from props?')

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )
    clickElement(thumbsButtons[0] as HTMLElement)

    const feedbackInput = getFeedbackInput(container)
    expect(feedbackInput.tagName).toBe('TEXTAREA')
    expect(feedbackInput.getAttribute('placeholder')).toBe(
      'Share your thoughts'
    )

    expect(
      getByTestId(container, FeedbackPromptSelectors.sendButton).textContent
    ).toContain('Send now')
    expect(
      getByTestId(container, FeedbackPromptSelectors.cancelButton).textContent
    ).toContain('Skip')

    clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))
    expect(container.textContent).toContain('Please add details before sending')

    typeInFeedbackInput(container, 'Translation test')
    clickElement(getByTestId(container, FeedbackPromptSelectors.sendButton))

    expect(container.textContent).toContain('Sending now...')
    expect(
      getByTestId(container, FeedbackPromptSelectors.sendLoadingIndicator)
    ).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(20)
    })

    const resultAlert = getByTestId(
      container,
      FeedbackMechanismSelectors.successAlert
    )
    expect(resultAlert.getAttribute('data-variant')).toBe('error')
    expect(resultAlert.textContent).toContain('Error from props')

    expect(
      getByTestId(
        container,
        FeedbackMechanismSelectors.dismissButton
      ).getAttribute('aria-label')
    ).toBe('Dismiss this result message')
  })

  it('respects selector defaults and testId/testIdKey contract', () => {
    renderControlledHarness({
      finalState: 'success',
      delayMs: 0,
      testId: 'custom-feedback-mechanism',
      testIdKey: 'feedback-instance-a'
    })

    const rootElement = getByTestId(container, 'custom-feedback-mechanism')
    expect(rootElement.getAttribute('data-testid-key')).toBe(
      'feedback-instance-a'
    )

    const promptElement = getByTestId(
      container,
      FeedbackMechanismSelectors.prompt
    )
    expect(promptElement.getAttribute('data-testid-key')).toBe(
      FeedbackMechanismSelectors.promptKey
    )

    submitThumbsUpFeedback(container, 'Selectors test')

    const resultAlert = getByTestId(
      container,
      FeedbackMechanismSelectors.successAlert
    )
    expect(resultAlert.getAttribute('data-testid-key')).toBe(
      `${FeedbackMechanismSelectors.successAlertKey}-success-up`
    )

    const dismissButton = getByTestId(
      container,
      FeedbackMechanismSelectors.dismissButton
    )
    expect(dismissButton.getAttribute('data-testid-key')).toBe(
      `${FeedbackMechanismSelectors.dismissButtonKey}-success-up`
    )

    const keyedElements =
      container.querySelectorAll<HTMLElement>('[data-testid-key]')
    keyedElements.forEach(element => {
      expect(element.getAttribute('data-testid')).toBeTruthy()
    })
  })

  it('falls back to the placeholder for the text field aria-label when question is whitespace', () => {
    renderComponent({
      question: '   ',
      translations: {
        feedbackPlaceholder: 'Share your thoughts'
      }
    })

    const thumbsButtons = container.querySelectorAll(
      `[data-testid="${FeedbackButtonSelectors.container}"]`
    )

    clickElement(thumbsButtons[0] as HTMLElement)

    expect(getFeedbackInput(container).getAttribute('aria-label')).toBe(
      'Share your thoughts'
    )
  })
})
