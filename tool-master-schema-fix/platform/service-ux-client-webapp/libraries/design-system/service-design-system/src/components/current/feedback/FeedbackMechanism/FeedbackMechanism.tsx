import { type ReactNode, useEffect, useState } from 'react'
import {
  Alert,
  AlertContent,
  AlertDescription
} from '@/service-design-system/components/current/alerts/Alert'
import {
  type FeedbackCommentRequirement,
  FeedbackPrompt,
  type FeedbackPromptTranslations,
  type FeedbackPromptValue
} from '@/service-design-system/components/current/feedback/FeedbackPrompt/FeedbackPrompt'
import { useFeedbackMechanismTranslations } from '@/service-design-system/lib/translations/DesignSystemTranslationsContext'
import { cn } from '@/service-design-system/lib/utils'
import { FeedbackMechanismSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export interface FeedbackMechanismTranslations {
  question?: ReactNode
  feedbackPlaceholder?: string
  feedbackRequiredMessage?: string
  sendLabel?: ReactNode
  sendingLabel?: ReactNode
  cancelLabel?: ReactNode
  successMessage?: ReactNode
  errorMessage?: ReactNode
  dismissAriaLabel?: string
}

export type FeedbackSubmissionState =
  | 'idle'
  | 'submitting'
  | 'success'
  | 'error'

type FeedbackResultState = Extract<FeedbackSubmissionState, 'success' | 'error'>

export interface FeedbackMechanismResultAutoDismiss {
  success?: number | false
  error?: number | false
}

export interface FeedbackMechanismProps {
  /** Called when feedback is submitted */
  onSubmit?: (feedback: { thumbs: 'up' | 'down'; text: string }) => void

  /** Question text displayed to the user */
  question?: ReactNode

  /** Success message shown after submit */
  successMessage?: ReactNode

  /** Error message shown when submit fails */
  errorMessage?: ReactNode

  /** Current external submission state */
  submissionState?: FeedbackSubmissionState

  /** Called when result alert is dismissed or cleared by starting a new selection */
  onDismissResult?: () => void

  /** Controls auto-dismiss timing for success/error result alerts. Set to false to disable auto-dismiss entirely. */
  resultAutoDismiss?: boolean | FeedbackMechanismResultAutoDismiss

  /** Translation overrides */
  translations?: FeedbackMechanismTranslations

  /** Controls when a feedback comment is required before submit. Defaults to requiring comments only for thumbs down. */
  commentRequirement?: FeedbackCommentRequirement

  /** Whether feedback input should render as textarea when prompt is expanded */
  multiline?: boolean

  /** Layout for expanded prompt content. Defaults to stacked. */
  layout?: 'inline' | 'stacked'

  /** Number of visible rows when multiline is enabled */
  multilineRows?: number

  /** Maximum number of characters allowed in the feedback input */
  maxLength?: number

  /** Override the default data-testid selector */
  testId?: string

  /** Set the data-testid-key attribute */
  testIdKey?: string

  /** Additional CSS classes */
  className?: string
}

const DEFAULT_SUCCESS_MESSAGE = 'Thank you for your feedback.'
const DEFAULT_ERROR_MESSAGE =
  'We could not send your feedback. Please try again.'
const DEFAULT_DISMISS_ARIA_LABEL = 'Dismiss feedback status message'
const DEFAULT_RESULT_AUTO_DISMISS: Record<FeedbackResultState, number> = {
  success: 5000,
  error: 10000
}

const getResultAutoDismissDelay = (
  resultAutoDismiss: boolean | FeedbackMechanismResultAutoDismiss | undefined,
  submissionState: FeedbackSubmissionState
): number | null => {
  if (submissionState !== 'success' && submissionState !== 'error') {
    return null
  }

  if (resultAutoDismiss === false) {
    return null
  }

  const resolvedConfig =
    resultAutoDismiss === undefined || resultAutoDismiss === true
      ? DEFAULT_RESULT_AUTO_DISMISS
      : resultAutoDismiss

  const resultDelay = resolvedConfig[submissionState]

  if (resultDelay === false) {
    return null
  }

  return resultDelay ?? DEFAULT_RESULT_AUTO_DISMISS[submissionState]
}

export const FeedbackMechanism = ({
  onSubmit,
  question,
  successMessage,
  errorMessage,
  submissionState = 'idle',
  onDismissResult,
  resultAutoDismiss,
  translations: translationOverrides,
  commentRequirement = 'negative-only',
  multiline,
  layout = 'stacked',
  multilineRows,
  maxLength,
  testId = FeedbackMechanismSelectors.container,
  testIdKey,
  className
}: FeedbackMechanismProps) => {
  const { translations: contextTranslations } =
    useFeedbackMechanismTranslations()

  const [promptValue, setPromptValue] = useState<FeedbackPromptValue>({
    thumbs: null,
    text: ''
  })
  const [isResultDismissed, setIsResultDismissed] = useState(false)
  const [lastSubmittedFeedback, setLastSubmittedFeedback] = useState<{
    thumbs: 'up' | 'down'
    text: string
  } | null>(null)

  useEffect(() => {
    setIsResultDismissed(false)

    if (submissionState === 'success') {
      setPromptValue({ thumbs: null, text: '' })
    }
  }, [submissionState])

  const resolvedQuestion =
    question ?? translationOverrides?.question ?? contextTranslations.question

  const promptTranslations: FeedbackPromptTranslations = {}

  const feedbackPlaceholder =
    translationOverrides?.feedbackPlaceholder ??
    contextTranslations.feedbackPlaceholder
  if (feedbackPlaceholder !== undefined) {
    promptTranslations.feedbackPlaceholder = feedbackPlaceholder
  }

  const feedbackRequiredMessage =
    translationOverrides?.feedbackRequiredMessage ??
    contextTranslations.feedbackRequiredMessage
  if (feedbackRequiredMessage !== undefined) {
    promptTranslations.feedbackRequiredMessage = feedbackRequiredMessage
  }

  const sendLabel =
    translationOverrides?.sendLabel ?? contextTranslations.sendLabel
  if (sendLabel !== undefined) {
    promptTranslations.sendLabel = sendLabel
  }

  const sendingLabel =
    translationOverrides?.sendingLabel ?? contextTranslations.sendingLabel
  if (sendingLabel !== undefined) {
    promptTranslations.sendingLabel = sendingLabel
  }

  const cancelLabel =
    translationOverrides?.cancelLabel ?? contextTranslations.cancelLabel
  if (cancelLabel !== undefined) {
    promptTranslations.cancelLabel = cancelLabel
  }

  const resolvedPromptTranslations =
    Object.keys(promptTranslations).length > 0 ? promptTranslations : undefined

  const resolvedSuccessMessage =
    successMessage ??
    translationOverrides?.successMessage ??
    contextTranslations.successMessage ??
    DEFAULT_SUCCESS_MESSAGE

  const resolvedErrorMessage =
    errorMessage ??
    translationOverrides?.errorMessage ??
    contextTranslations.errorMessage ??
    DEFAULT_ERROR_MESSAGE

  const dismissAriaLabel =
    translationOverrides?.dismissAriaLabel ??
    contextTranslations.dismissAriaLabel ??
    DEFAULT_DISMISS_ARIA_LABEL

  const submissionVariantKey = getTestIdKey({
    value: lastSubmittedFeedback?.thumbs
  })

  const resultStatusKey = submissionState === 'error' ? 'error' : 'success'

  const successAlertTestIdKey = submissionVariantKey
    ? `${FeedbackMechanismSelectors.successAlertKey}-${resultStatusKey}-${submissionVariantKey}`
    : `${FeedbackMechanismSelectors.successAlertKey}-${resultStatusKey}`

  const dismissButtonTestIdKey = submissionVariantKey
    ? `${FeedbackMechanismSelectors.dismissButtonKey}-${resultStatusKey}-${submissionVariantKey}`
    : `${FeedbackMechanismSelectors.dismissButtonKey}-${resultStatusKey}`

  const effectiveMultiline = multiline ?? true
  const isStackedLayout = layout === 'stacked'
  const isSubmitting = submissionState === 'submitting'
  const isSubmissionError = submissionState === 'error'
  const isSubmissionResult =
    submissionState === 'success' || submissionState === 'error'
  const shouldShowResultAlert = isSubmissionResult && !isResultDismissed
  const shouldCenterInlineLayout = layout === 'inline' && !effectiveMultiline
  const resultAutoDismissDelay = getResultAutoDismissDelay(
    resultAutoDismiss,
    submissionState
  )

  const handleSubmit = (feedback: { thumbs: 'up' | 'down'; text: string }) => {
    if (isSubmitting) {
      return
    }

    onSubmit?.(feedback)
    setLastSubmittedFeedback(feedback)
  }

  const handlePromptChange = (nextValue: FeedbackPromptValue) => {
    const isThumbInteraction = nextValue.thumbs !== promptValue.thumbs

    if (shouldShowResultAlert && isThumbInteraction) {
      setIsResultDismissed(true)
      onDismissResult?.()
    }

    setPromptValue(nextValue)
  }

  const handleDismissResult = () => {
    setIsResultDismissed(true)
    onDismissResult?.()
  }

  useEffect(() => {
    if (!shouldShowResultAlert || resultAutoDismissDelay === null) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      setIsResultDismissed(true)
      onDismissResult?.()
    }, resultAutoDismissDelay)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [onDismissResult, resultAutoDismissDelay, shouldShowResultAlert])

  return (
    <div
      className={cn(
        'flex gap-3',
        isStackedLayout ? 'flex-col' : 'flex-wrap',
        isStackedLayout
          ? 'items-stretch'
          : shouldCenterInlineLayout
            ? 'items-center'
            : 'items-start',
        className
      )}
      data-testid={testId}
      data-testid-key={testIdKey}
    >
      <div
        className={cn(
          isStackedLayout
            ? 'w-full'
            : promptValue.thumbs
              ? 'min-w-[16rem] flex-1 basis-[24rem]'
              : 'w-fit shrink-0'
        )}
        data-testid={FeedbackMechanismSelectors.prompt}
        data-testid-key={FeedbackMechanismSelectors.promptKey}
      >
        <FeedbackPrompt
          question={resolvedQuestion}
          value={promptValue}
          onChange={handlePromptChange}
          onSubmit={onSubmit ? handleSubmit : undefined}
          translations={resolvedPromptTranslations}
          isSubmitting={isSubmitting}
          commentRequirement={commentRequirement}
          multiline={multiline}
          layout={layout}
          multilineRows={multilineRows}
          maxLength={maxLength}
        />
      </div>

      {shouldShowResultAlert && (
        <div
          className={cn(
            isStackedLayout
              ? 'w-full basis-full'
              : 'min-w-[16rem] grow basis-[20rem]'
          )}
        >
          <Alert
            variant={isSubmissionError ? 'error' : 'success'}
            testId={FeedbackMechanismSelectors.successAlert}
            testIdKey={successAlertTestIdKey}
            isDismissable
            onDismiss={handleDismissResult}
            dismissAriaLabel={dismissAriaLabel}
            dismissButtonTestId={FeedbackMechanismSelectors.dismissButton}
            dismissButtonTestIdKey={dismissButtonTestIdKey}
            className="w-full"
          >
            <AlertContent>
              <AlertDescription>
                {isSubmissionError
                  ? resolvedErrorMessage
                  : resolvedSuccessMessage}
              </AlertDescription>
            </AlertContent>
          </Alert>
        </div>
      )}
    </div>
  )
}
