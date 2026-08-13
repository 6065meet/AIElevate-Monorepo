import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useRef, useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { FeedbackButtonSelectors } from '@/service-design-system/selectors/components/FeedbackButton'
import { FeedbackMechanismSelectors } from '@/service-design-system/selectors/components/FeedbackMechanism'
import { FeedbackPromptSelectors } from '@/service-design-system/selectors/components/FeedbackPrompt'
import {
  FeedbackMechanism,
  type FeedbackMechanismProps,
  type FeedbackSubmissionState
} from './FeedbackMechanism'

const submitFeedback = async (
  canvas: ReturnType<typeof within>,
  text = 'This helped a lot'
) => {
  const thumbsButtons = canvas.getAllByTestId(FeedbackButtonSelectors.container)
  await userEvent.click(thumbsButtons[0])

  await waitFor(() => {
    expect(
      canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
    ).toBeInTheDocument()
  })

  const textarea = canvas.getByRole('textbox')
  await userEvent.type(textarea, text)

  const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
  await userEvent.click(sendButton)
}

interface ControlledSubmissionFeedbackProps extends FeedbackMechanismProps {
  finalState?: FeedbackSubmissionState
  transitionDelayMs?: number
}

function ControlledSubmissionFeedback({
  finalState = 'success',
  transitionDelayMs = 30,
  onSubmit,
  onDismissResult,
  ...props
}: ControlledSubmissionFeedbackProps) {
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

        timeoutIdRef.current = window.setTimeout(() => {
          setSubmissionState(finalState)
        }, transitionDelayMs)
      }}
      onDismissResult={() => {
        setSubmissionState('idle')
        onDismissResult?.()
      }}
    />
  )
}

export default {
  component: FeedbackMechanism,
  parameters: {
    docs: {
      description: {
        component:
          'Stateful feedback orchestrator that composes FeedbackPrompt with a dismissible result Alert after submit. Success results auto-dismiss after 5 seconds by default and error results after 10 seconds.'
      }
    }
  },
  argTypes: {
    layout: {
      control: { type: 'radio' },
      options: ['stacked', 'inline'],
      description: 'Layout mode for prompt and result alert'
    },
    submissionState: {
      control: { type: 'radio' },
      options: ['idle', 'submitting', 'success', 'error'],
      description:
        'External submission state. In interactive stories this is controlled by the story wrapper.'
    },
    question: {
      control: 'text',
      description: 'Question text displayed to the user'
    },
    successMessage: {
      control: 'text',
      description: 'Success message displayed after submit'
    },
    errorMessage: {
      control: 'text',
      description: 'Error message displayed when submit fails'
    },
    onSubmit: {
      action: 'submitted',
      description: 'Called with submitted feedback payload'
    },
    onDismissResult: {
      action: 'dismissed',
      description:
        'Called when the result alert is dismissed manually or by auto-dismiss'
    },
    resultAutoDismiss: {
      control: false,
      description:
        'Controls success/error auto-dismiss timing. Accepts `true`/`false` or a custom configuration object. This control is disabled because the prop supports both boolean and object forms; use dedicated stories or edit args in code to test each variant.'
    },
    commentRequirement: {
      control: { type: 'radio' },
      options: ['negative-only', 'always', 'never'],
      description: 'Controls when feedback text is required before submit.'
    },
    translations: {
      control: 'object',
      description: 'Translation overrides'
    },
    testId: {
      control: 'text',
      description: 'Override the default data-testid selector'
    },
    testIdKey: {
      control: 'text',
      description: 'Set the data-testid-key attribute'
    },
    className: {
      control: 'text',
      description: 'Additional CSS classes'
    }
  }
} satisfies Meta<typeof FeedbackMechanism>

type Story = StoryObj<typeof FeedbackMechanism>

export const DefaultCollapsed: Story = {
  args: {
    submissionState: 'idle',
    onSubmit: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.container)
    ).toBeInTheDocument()
    const prompt = canvas.getByTestId(FeedbackMechanismSelectors.prompt)
    await expect(prompt).toBeInTheDocument()
    await expect(prompt).toHaveClass('w-full')

    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.question)
    ).toBeInTheDocument()

    expect(
      canvas.queryByTestId(FeedbackMechanismSelectors.successAlert)
    ).not.toBeInTheDocument()
  }
}

export const SubmitShowsSuccess: Story = {
  args: {
    onSubmit: fn()
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="success"
      transitionDelayMs={30}
    />
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    await submitFeedback(canvas, 'Great docs')

    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'up',
        text: 'Great docs'
      })
    })

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
    ).toBeInTheDocument()

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
    ).toHaveAttribute('data-variant', 'success')

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.dismissButton)
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(
        canvas.queryAllByTestId(FeedbackPromptSelectors.textField)
      ).toHaveLength(0)
    })
  }
}

export const SubmittingState: Story = {
  args: {
    onSubmit: fn()
  },
  render: args => (
    <ControlledSubmissionFeedback {...args} finalState="submitting" />
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    await submitFeedback(canvas, 'Submitting state check')

    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'up',
        text: 'Submitting state check'
      })
    })

    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    const cancelButton = canvas.getByTestId(
      FeedbackPromptSelectors.cancelButton
    )
    const thumbsButtons = canvas.getAllByTestId(
      FeedbackButtonSelectors.container
    )

    await expect(sendButton).toBeDisabled()
    await expect(cancelButton).toBeDisabled()
    await expect(sendButton).toHaveTextContent('Sending')
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.sendLoadingIndicator)
    ).toBeInTheDocument()

    await expect(thumbsButtons[0]).toBeDisabled()
    await expect(thumbsButtons[1]).toBeDisabled()

    expect(
      canvas.queryByTestId(FeedbackMechanismSelectors.successAlert)
    ).not.toBeInTheDocument()
  }
}

export const SubmitShowsError: Story = {
  args: {
    onSubmit: fn()
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="error"
      transitionDelayMs={30}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await submitFeedback(canvas, 'Error path check')

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
    ).toHaveAttribute('data-variant', 'error')

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
    ).toHaveTextContent('We could not send your feedback. Please try again.')
  }
}

export const InlineLayoutSuccessWrapsInRow: Story = {
  args: {
    layout: 'inline',
    onSubmit: fn()
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="success"
      transitionDelayMs={30}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await submitFeedback(canvas, 'Great docs')

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })

    const mechanismContainer = canvas.getByTestId(
      FeedbackMechanismSelectors.container
    )
    const prompt = canvas.getByTestId(FeedbackMechanismSelectors.prompt)
    const successAlert = canvas.getByTestId(
      FeedbackMechanismSelectors.successAlert
    )
    const successRow = successAlert.parentElement as HTMLElement | null

    await expect(mechanismContainer).toHaveClass('flex-wrap')
    expect(mechanismContainer.classList.contains('flex-col')).toBe(false)

    expect(successRow).toBeTruthy()
    await expect(successRow).toHaveClass('min-w-[16rem]')
    await expect(successRow).toHaveClass('grow')
    await expect(successRow).toHaveClass('basis-[20rem]')

    await waitFor(() => {
      expect(prompt).toHaveClass('w-fit')
    })

    expect(prompt.classList.contains('w-full')).toBe(false)
    await expect(prompt).toHaveClass('w-fit')
  }
}

export const StackedLayoutSuccessOnSeparateRow: Story = {
  args: {
    layout: 'stacked',
    onSubmit: fn()
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="success"
      transitionDelayMs={30}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await submitFeedback(canvas, 'Great docs')

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })

    const mechanismContainer = canvas.getByTestId(
      FeedbackMechanismSelectors.container
    )
    const prompt = canvas.getByTestId(FeedbackMechanismSelectors.prompt)
    const successAlert = canvas.getByTestId(
      FeedbackMechanismSelectors.successAlert
    )
    const successRow = successAlert.parentElement as HTMLElement | null

    await expect(mechanismContainer).toHaveClass('flex-col')
    expect(mechanismContainer.classList.contains('flex-wrap')).toBe(false)
    await expect(prompt).toHaveClass('w-full')

    expect(successRow).toBeTruthy()
    await expect(successRow).toHaveClass('w-full')
    await expect(successRow).toHaveClass('basis-full')
    await expect(successRow?.previousElementSibling).toBe(prompt)
  }
}

export const RequiresThumbsDownFeedbackTextBeforeSubmit: Story = {
  args: {
    onSubmit: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    const thumbsButtons = canvas.getAllByTestId(
      FeedbackButtonSelectors.container
    )
    await userEvent.click(thumbsButtons[1])

    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    const textarea = canvas.getByRole('textbox')
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)

    await userEvent.click(sendButton)

    await expect(args.onSubmit).not.toHaveBeenCalled()
    await expect(textarea).toBeInvalid()
    await expect(textarea).toHaveFocus()
    await expect(
      canvas.getByText('Please enter feedback before sending.')
    ).toBeInTheDocument()

    expect(
      canvas.queryByTestId(FeedbackMechanismSelectors.successAlert)
    ).not.toBeInTheDocument()
  }
}

export const PositiveFeedbackWithoutCommentSucceedsByDefault: Story = {
  args: {
    onSubmit: fn()
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="success"
      transitionDelayMs={30}
    />
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    const thumbsButtons = canvas.getAllByTestId(
      FeedbackButtonSelectors.container
    )
    await userEvent.click(thumbsButtons[0])

    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await userEvent.click(sendButton)

    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'up',
        text: ''
      })
    })

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })
  }
}

export const SuccessDismissed: Story = {
  args: {
    onSubmit: fn()
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="success"
      transitionDelayMs={30}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await submitFeedback(canvas, 'Helpful page')

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })

    const dismissButton = canvas.getByTestId(
      FeedbackMechanismSelectors.dismissButton
    )
    await userEvent.click(dismissButton)

    await waitFor(() => {
      expect(
        canvas.queryByTestId(FeedbackMechanismSelectors.successAlert)
      ).not.toBeInTheDocument()
    })
  }
}

export const SuccessAutoDismisses: Story = {
  args: {
    onSubmit: fn(),
    resultAutoDismiss: {
      success: 200
    }
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="success"
      transitionDelayMs={30}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await submitFeedback(canvas, 'Quick confirm')

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })

    await waitFor(
      () => {
        expect(
          canvas.queryByTestId(FeedbackMechanismSelectors.successAlert)
        ).not.toBeInTheDocument()
      },
      { timeout: 1000 }
    )
  }
}

export const SuccessAutoDismissDisabled: Story = {
  args: {
    onSubmit: fn(),
    resultAutoDismiss: false
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="success"
      transitionDelayMs={30}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await submitFeedback(canvas, 'Quick confirm')

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })

    await new Promise(resolve => setTimeout(resolve, 600))

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
    ).toBeInTheDocument()

    const dismissButton = canvas.getByTestId(
      FeedbackMechanismSelectors.dismissButton
    )
    await userEvent.click(dismissButton)

    await waitFor(() => {
      expect(
        canvas.queryByTestId(FeedbackMechanismSelectors.successAlert)
      ).not.toBeInTheDocument()
    })
  }
}

export const CustomTranslations: Story = {
  args: {
    commentRequirement: 'always',
    translations: {
      question: 'Was this page useful?',
      feedbackPlaceholder: 'Tell us what could be better',
      feedbackRequiredMessage:
        'Please provide feedback text before submitting.',
      sendLabel: 'Submit',
      sendingLabel: 'Sending now...',
      cancelLabel: 'Clear',
      successMessage: 'Thanks for sharing your feedback!',
      errorMessage: 'Could not send your feedback right now.',
      dismissAriaLabel: 'Dismiss success feedback message'
    },
    onSubmit: fn()
  },
  render: args => (
    <ControlledSubmissionFeedback
      {...args}
      finalState="success"
      transitionDelayMs={80}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const question = canvas.getByTestId(FeedbackPromptSelectors.question)
    await expect(question).toHaveTextContent('Was this page useful?')

    const thumbsButtons = canvas.getAllByTestId(
      FeedbackButtonSelectors.container
    )
    await userEvent.click(thumbsButtons[0])

    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    const textarea = canvas.getByRole('textbox')
    await expect(textarea).toHaveAttribute(
      'placeholder',
      'Tell us what could be better'
    )

    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    const cancelButton = canvas.getByTestId(
      FeedbackPromptSelectors.cancelButton
    )

    await expect(sendButton).toHaveTextContent('Submit')
    await expect(cancelButton).toHaveTextContent('Clear')

    await userEvent.click(sendButton)
    await expect(textarea).toHaveFocus()
    await expect(textarea).toBeInvalid()
    await expect(
      canvas.getByText('Please provide feedback text before submitting.')
    ).toBeInTheDocument()

    await userEvent.type(textarea, 'Solid component')

    await waitFor(() => {
      expect(
        canvas.queryByText('Please provide feedback text before submitting.')
      ).not.toBeInTheDocument()
    })

    await userEvent.click(sendButton)

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackPromptSelectors.sendButton)
      ).toHaveTextContent('Sending now...')
    })

    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.sendLoadingIndicator)
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
      ).toBeInTheDocument()
    })

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.successAlert)
    ).toHaveTextContent('Thanks for sharing your feedback!')

    await expect(
      canvas.getByTestId(FeedbackMechanismSelectors.dismissButton)
    ).toHaveAccessibleName('Dismiss success feedback message')
  }
}
