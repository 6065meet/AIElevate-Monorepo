import { type ReactNode, useEffect, useRef, useState } from 'react'
import { LoadingSpinner } from '@/service-design-system/components/current/animations/LoadingSpinner/LoadingSpinner'
import { Button } from '@/service-design-system/components/current/buttons/Button/Button'
import { FeedbackButton } from '@/service-design-system/components/current/feedback/FeedbackButton/FeedbackButton'
import { TextField } from '@/service-design-system/components/current/form/inputs/TextField/TextField'
import { useFeedbackPromptTranslations } from '@/service-design-system/lib/translations/DesignSystemTranslationsContext'
import { cn } from '@/service-design-system/lib/utils'
import { FeedbackPromptSelectors } from '@/service-design-system/selectors/components/FeedbackPrompt'

export interface FeedbackPromptValue {
  thumbs: 'up' | 'down' | null
  text: string
}

export type FeedbackCommentRequirement = 'negative-only' | 'always' | 'never'

export interface FeedbackPromptTranslations {
  question?: ReactNode
  feedbackPlaceholder?: string
  feedbackRequiredMessage?: string
  sendLabel?: ReactNode
  sendingLabel?: ReactNode
  cancelLabel?: ReactNode
}

export interface FeedbackPromptProps {
  /** Question text displayed to the user */
  question?: ReactNode

  /** Controlled value for feedback state */
  value?: FeedbackPromptValue

  /** Called when feedback state changes */
  onChange?: (value: FeedbackPromptValue) => void

  /** Called when user clicks Send button */
  onSubmit?: (feedback: { thumbs: 'up' | 'down'; text: string }) => void

  /** Called when user clicks Cancel button */
  onCancel?: () => void

  /** Translation overrides */
  translations?: FeedbackPromptTranslations

  /** Whether feedback submission is currently in progress. Disables interactions and shows sending state. */
  isSubmitting?: boolean

  /** Controls when a feedback comment is required before submit. Defaults to requiring comments only for thumbs down. */
  commentRequirement?: FeedbackCommentRequirement

  /** Whether the feedback control should render as a textarea. Defaults to true. */
  multiline?: boolean

  /** Maximum number of characters allowed in the feedback control. Defaults to 500. */
  maxLength?: number

  /** Layout for expanded content. Defaults to stacked. */
  layout?: 'inline' | 'stacked'

  /** Number of visible rows when multiline is enabled. Defaults to 3. */
  multilineRows?: number

  testId?: string
  testIdKey?: string
  className?: string
}

const DEFAULT_FEEDBACK_REQUIRED_MESSAGE =
  'Please enter feedback before sending.'

function isCommentRequired(
  thumbs: FeedbackPromptValue['thumbs'],
  commentRequirement: FeedbackCommentRequirement
): boolean {
  if (!thumbs) {
    return false
  }

  if (commentRequirement === 'always') {
    return true
  }

  if (commentRequirement === 'never') {
    return false
  }

  return thumbs === 'down'
}

const DEFAULT_TRANSLATIONS: Required<FeedbackPromptTranslations> = {
  question: 'Was this helpful?',
  feedbackPlaceholder: 'Your feedback',
  feedbackRequiredMessage: DEFAULT_FEEDBACK_REQUIRED_MESSAGE,
  sendLabel: 'Send',
  sendingLabel: 'Sending',
  cancelLabel: 'Cancel'
}

/**
 * FeedbackPrompt - A composition component for collecting user feedback with thumbs up/down and optional text
 *
 * @example
 * ```tsx
 * // Uncontrolled mode
 * <FeedbackPrompt onSubmit={(feedback) => console.log(feedback)} />
 *
 * // Controlled mode
 * const [value, setValue] = useState({ thumbs: null, text: '' })
 * <FeedbackPrompt value={value} onChange={setValue} onSubmit={handleSubmit} />
 * ```
 */
export const FeedbackPrompt = ({
  question,
  value: controlledValue,
  onChange,
  onSubmit,
  onCancel,
  translations: translationOverrides,
  isSubmitting = false,
  commentRequirement = 'negative-only',
  multiline = true,
  maxLength = 500,
  layout = 'stacked',
  multilineRows = 3,
  testId = FeedbackPromptSelectors.container,
  testIdKey,
  className
}: FeedbackPromptProps) => {
  // Get translations from context
  const { translations: contextTranslations } = useFeedbackPromptTranslations()

  // Merge translations: defaults < context < component prop overrides
  const translations = {
    ...DEFAULT_TRANSLATIONS,
    ...contextTranslations,
    ...translationOverrides
  }

  // Internal state for uncontrolled mode
  const [internalValue, setInternalValue] = useState<FeedbackPromptValue>({
    thumbs: null,
    text: ''
  })

  // Determine if component is controlled
  const isControlled = controlledValue !== undefined
  const currentValue = isControlled ? controlledValue : internalValue

  // Update internal state handler
  const updateValue = (newValue: FeedbackPromptValue) => {
    if (!isControlled) {
      setInternalValue(newValue)
    }
    onChange?.(newValue)
  }

  // Determine if expanded (a thumb has been selected)
  const isExpanded = currentValue.thumbs !== null

  // Ref for finding and focusing the text control
  const containerRef = useRef<HTMLDivElement>(null)

  const focusTextControl = () => {
    const textControl = containerRef.current?.querySelector('textarea, input')
    if (textControl instanceof HTMLElement) {
      textControl.focus()
    }
  }

  const [isTextInvalid, setIsTextInvalid] = useState(false)

  // Auto-focus TextField when expanded
  useEffect(() => {
    if (isExpanded) {
      // Small delay to ensure DOM is updated
      const focusTimeoutId = window.setTimeout(() => {
        focusTextControl()
      }, 100)

      return () => {
        window.clearTimeout(focusTimeoutId)
      }
    }

    setIsTextInvalid(false)

    return undefined
  }, [isExpanded])

  // Handle thumbs button click
  const handleThumbsClick = (thumbs: 'up' | 'down') => {
    if (isSubmitting) {
      return
    }

    setIsTextInvalid(false)

    if (currentValue.thumbs === thumbs) {
      // Clicking the same thumb collapses (resets to null)
      updateValue({ thumbs: null, text: '' })
    } else {
      // Select new thumb
      updateValue({ ...currentValue, thumbs })
    }
  }

  // Handle text change
  const handleTextChange = (text: string) => {
    if (isSubmitting) {
      return
    }

    updateValue({ ...currentValue, text })

    if (isTextInvalid && text.length > 0) {
      setIsTextInvalid(false)
    }
  }

  const feedbackPlaceholder =
    translations.feedbackPlaceholder ?? DEFAULT_TRANSLATIONS.feedbackPlaceholder
  const feedbackRequiredMessage =
    translations.feedbackRequiredMessage ?? DEFAULT_FEEDBACK_REQUIRED_MESSAGE
  const resolvedQuestion = question ?? translations.question
  const isCommentRequiredForSelection = isCommentRequired(
    currentValue.thumbs,
    commentRequirement
  )
  const feedbackFieldAriaLabel =
    typeof resolvedQuestion === 'string' && resolvedQuestion.trim().length > 0
      ? resolvedQuestion
      : feedbackPlaceholder

  useEffect(() => {
    if (isTextInvalid && !isCommentRequiredForSelection) {
      setIsTextInvalid(false)
    }
  }, [isCommentRequiredForSelection, isTextInvalid])

  // Handle Send button click
  const handleSend = () => {
    if (isSubmitting) {
      return
    }

    if (!currentValue.thumbs || !onSubmit) {
      return
    }

    if (
      isCommentRequiredForSelection &&
      currentValue.text.trim().length === 0
    ) {
      setIsTextInvalid(true)
      focusTextControl()
      return
    }

    setIsTextInvalid(false)

    onSubmit({
      thumbs: currentValue.thumbs,
      text: currentValue.text
    })
  }

  // Handle Cancel button click
  const handleCancel = () => {
    if (isSubmitting) {
      return
    }

    setIsTextInvalid(false)

    if (onCancel) {
      onCancel()
    } else {
      // Default behavior: reset to collapsed state
      updateValue({ thumbs: null, text: '' })
    }
  }

  const isInlineLayout = layout === 'inline'
  const inlineAlignmentClass = multiline ? 'items-start' : 'items-center'

  const controlProps = multiline
    ? { maxLength, rows: multilineRows }
    : { maxLength }

  const sendButtonLabel = isSubmitting
    ? translations.sendingLabel
    : translations.sendLabel

  const sendingAriaLabel =
    typeof translations.sendingLabel === 'string'
      ? translations.sendingLabel
      : 'Sending'

  return (
    <div
      ref={containerRef}
      className={cn(
        'gap-3',
        isInlineLayout ? 'flex flex-wrap' : 'flex w-full flex-col',
        isInlineLayout ? inlineAlignmentClass : 'items-start',
        className
      )}
      data-testid={testId}
      data-testid-key={testIdKey}
    >
      {/* Question and thumbs buttons row */}
      <div
        className={cn(
          'flex items-center gap-3',
          isInlineLayout ? 'shrink-0' : 'w-full'
        )}
        data-testid={FeedbackPromptSelectors.promptRow}
      >
        {/* Question text */}
        <div
          className="text-[0.75rem] leading-[1.25rem] text-[var(--tokens-nav-head,#505050)] font-normal"
          data-testid={FeedbackPromptSelectors.question}
        >
          {resolvedQuestion}
        </div>

        {/* Thumbs buttons */}
        <div
          className="flex gap-1"
          data-testid={FeedbackPromptSelectors.buttonGroup}
        >
          <FeedbackButton
            variant="thumbs-up"
            active={currentValue.thumbs === 'up'}
            isDisabled={isSubmitting}
            onPress={() => handleThumbsClick('up')}
          />
          <FeedbackButton
            variant="thumbs-down"
            active={currentValue.thumbs === 'down'}
            isDisabled={isSubmitting}
            onPress={() => handleThumbsClick('down')}
          />
        </div>
      </div>

      {/* Expanded state: TextField and action buttons */}
      {isExpanded &&
        (isInlineLayout ? (
          <>
            <div
              className="min-w-[16rem] flex-1 basis-[20rem]"
              data-testid={FeedbackPromptSelectors.inputRow}
            >
              <TextField
                aria-label={feedbackFieldAriaLabel}
                placeholder={feedbackPlaceholder}
                textArea={multiline}
                value={currentValue.text}
                onChange={handleTextChange}
                controlProps={controlProps}
                isDisabled={isSubmitting}
                isInvalid={isTextInvalid}
                errorMessage={
                  isTextInvalid ? feedbackRequiredMessage : undefined
                }
                testId={FeedbackPromptSelectors.textField}
                className="w-full"
              />
            </div>

            <div
              className="flex shrink-0 items-center gap-2"
              data-testid={FeedbackPromptSelectors.actionsRow}
            >
              <Button
                variant="default"
                onPress={handleSend}
                isDisabled={!onSubmit || !currentValue.thumbs || isSubmitting}
                testId={FeedbackPromptSelectors.sendButton}
                iconAfter={
                  isSubmitting ? (
                    <LoadingSpinner
                      ariaLabel={sendingAriaLabel}
                      ariaLive="polite"
                      width="14px"
                      className="pointer-events-none"
                      testId={FeedbackPromptSelectors.sendLoadingIndicator}
                    />
                  ) : undefined
                }
              >
                {sendButtonLabel}
              </Button>
              <Button
                variant="outline"
                onPress={handleCancel}
                isDisabled={isSubmitting}
                testId={FeedbackPromptSelectors.cancelButton}
              >
                {translations.cancelLabel}
              </Button>
            </div>
          </>
        ) : (
          <div
            className="flex w-full flex-col items-start gap-3"
            data-testid={FeedbackPromptSelectors.expandedContent}
          >
            <div
              className="w-full"
              data-testid={FeedbackPromptSelectors.inputRow}
            >
              <TextField
                aria-label={feedbackFieldAriaLabel}
                placeholder={feedbackPlaceholder}
                textArea={multiline}
                value={currentValue.text}
                onChange={handleTextChange}
                controlProps={controlProps}
                isDisabled={isSubmitting}
                isInvalid={isTextInvalid}
                errorMessage={
                  isTextInvalid ? feedbackRequiredMessage : undefined
                }
                testId={FeedbackPromptSelectors.textField}
                className="w-full"
              />
            </div>

            <div
              className="flex w-full shrink-0 items-center justify-end gap-2"
              data-testid={FeedbackPromptSelectors.actionsRow}
            >
              <Button
                variant="default"
                onPress={handleSend}
                isDisabled={!onSubmit || !currentValue.thumbs || isSubmitting}
                testId={FeedbackPromptSelectors.sendButton}
                iconAfter={
                  isSubmitting ? (
                    <LoadingSpinner
                      ariaLabel={sendingAriaLabel}
                      ariaLive="polite"
                      width="14px"
                      className="pointer-events-none"
                      testId={FeedbackPromptSelectors.sendLoadingIndicator}
                    />
                  ) : undefined
                }
              >
                {sendButtonLabel}
              </Button>
              <Button
                variant="outline"
                onPress={handleCancel}
                isDisabled={isSubmitting}
                testId={FeedbackPromptSelectors.cancelButton}
              >
                {translations.cancelLabel}
              </Button>
            </div>
          </div>
        ))}
    </div>
  )
}
