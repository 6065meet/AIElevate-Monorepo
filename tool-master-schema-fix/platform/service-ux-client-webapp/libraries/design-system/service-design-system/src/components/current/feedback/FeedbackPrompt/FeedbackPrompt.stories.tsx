import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { FeedbackButtonSelectors } from '@/service-design-system/selectors/components/FeedbackButton'
import { FeedbackPromptSelectors } from '@/service-design-system/selectors/components/FeedbackPrompt'
import { FeedbackPrompt } from './FeedbackPrompt'

/**
 * FeedbackPrompt - A composition component for collecting user feedback
 *
 * @component FeedbackPrompt
 * @description Displays a question with thumbs up/down buttons, and expands to show a multiline textarea and action buttons when a thumb is selected.
 *
 * @example
 * ```tsx
 * <FeedbackPrompt
 *   question="Was this helpful?"
 *   onSubmit={(feedback) => console.log(feedback)}
 * />
 * ```
 */
export default {
  component: FeedbackPrompt,
  argTypes: {
    question: {
      control: 'text',
      description: 'Question text displayed to the user'
    },
    value: {
      control: 'object',
      description: 'Controlled value for feedback state'
    },
    onChange: {
      action: 'changed',
      description: 'Called when feedback state changes'
    },
    onSubmit: {
      action: 'submitted',
      description: 'Called when user clicks Send button'
    },
    onCancel: {
      action: 'cancelled',
      description: 'Called when user clicks Cancel button'
    },
    translations: {
      control: 'object',
      description: 'Translation overrides'
    },
    isSubmitting: {
      control: 'boolean',
      description:
        'Whether submission is in progress. Disables interactions and shows sending state.'
    },
    commentRequirement: {
      control: 'radio',
      options: ['negative-only', 'always', 'never'],
      description: 'Controls when feedback text is required before submit.'
    },
    multiline: {
      control: 'boolean',
      description:
        'Render feedback control as multiline textarea (default true)'
    },
    multilineRows: {
      control: { type: 'number', min: 1, step: 1 },
      description: 'Number of textarea rows when multiline is true (default 3)'
    },
    layout: {
      control: 'radio',
      options: ['inline', 'stacked'],
      description: 'Expanded content layout mode'
    },
    maxLength: {
      control: { type: 'number', min: 1, step: 1 },
      description: 'Maximum feedback length (default 500)'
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
  },
  parameters: {
    docs: {
      description: {
        component:
          'A composition component for collecting user feedback with thumbs up/down buttons and configurable comment validation. Supports both controlled and uncontrolled modes.'
      }
    }
  }
} satisfies Meta<typeof FeedbackPrompt>

type Story = StoryObj<typeof FeedbackPrompt>

/**
 * Default collapsed state - shows question and thumbs buttons only
 */
export const Collapsed: Story = {
  args: {
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify question text is visible
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.question)
    ).toBeInTheDocument()

    // Verify button group is visible
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.buttonGroup)
    ).toBeInTheDocument()

    // Verify thumbs buttons are present
    const thumbsButtons = canvas.getAllByRole('button')
    await expect(thumbsButtons).toHaveLength(2)

    // Verify TextField is NOT visible in collapsed state
    expect(
      canvas.queryByTestId(FeedbackPromptSelectors.textField)
    ).not.toBeInTheDocument()

    // Verify action buttons are NOT visible
    expect(
      canvas.queryByTestId(FeedbackPromptSelectors.sendButton)
    ).not.toBeInTheDocument()
    expect(
      canvas.queryByTestId(FeedbackPromptSelectors.cancelButton)
    ).not.toBeInTheDocument()
  }
}

/**
 * Thumbs up selected - expands to show TextField and action buttons
 */
export const ThumbsUpSelected: Story = {
  args: {
    value: { thumbs: 'up', text: '' },
    onChange: fn(),
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify expanded state elements are visible
    await expect(
      canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.cancelButton)
    ).toBeInTheDocument()

    // Verify thumbs up button is active
    const thumbsButtons = canvas.getAllByRole('button')
    const thumbsUpButton = thumbsButtons[0]
    await expect(thumbsUpButton).toHaveAttribute('aria-pressed', 'true')

    // Verify feedback control defaults to multiline textarea and cancel uses outline variant
    const feedbackInput = canvas.getByRole('textbox')
    await expect(feedbackInput.tagName).toBe('TEXTAREA')
    await expect(feedbackInput).toHaveAttribute('rows', '3')
    const cancelButton = canvas.getByTestId(
      FeedbackPromptSelectors.cancelButton
    )
    await expect(cancelButton).toHaveAttribute('data-variant', 'outline')
  }
}

/**
 * Thumbs down selected - expands to show TextField and action buttons
 */
export const ThumbsDownSelected: Story = {
  args: {
    value: { thumbs: 'down', text: '' },
    onChange: fn(),
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify expanded state elements are visible
    await expect(
      canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.cancelButton)
    ).toBeInTheDocument()

    // Verify thumbs down button is active
    const thumbsButtons = canvas.getAllByRole('button')
    const thumbsDownButton = thumbsButtons[1]
    await expect(thumbsDownButton).toHaveAttribute('aria-pressed', 'true')
  }
}

/**
 * With text entered in TextField
 */
export const WithText: Story = {
  args: {
    value: { thumbs: 'up', text: 'This was very helpful, thank you!' },
    onChange: fn(),
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Find the default multiline textarea within the TextField
    const feedbackInput = canvas.getByRole('textbox')
    await expect(feedbackInput).toHaveValue('This was very helpful, thank you!')
    await expect(feedbackInput.tagName).toBe('TEXTAREA')
    await expect(feedbackInput).toHaveAttribute('rows', '3')

    // Verify Send button is enabled when thumbs is selected
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await expect(sendButton).toBeEnabled()
  }
}

/**
 * No submit callback - send action stays disabled even when expanded
 */
export const NoSubmitHandlerDisablesSend: Story = {
  render: args => <FeedbackPrompt {...args} onSubmit={undefined} />,
  args: {
    value: { thumbs: 'up', text: 'Preview only' },
    onChange: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
    ).toBeInTheDocument()

    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await expect(sendButton).toBeDisabled()
  }
}

/**
 * Submitting state - disables prompt controls and shows send loading indicator
 */
export const SubmittingState: Story = {
  args: {
    value: { thumbs: 'up', text: 'Sending feedback' },
    isSubmitting: true,
    onChange: fn(),
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    const cancelButton = canvas.getByTestId(
      FeedbackPromptSelectors.cancelButton
    )
    const thumbsButtons = canvas.getAllByTestId(
      FeedbackButtonSelectors.container
    )

    await expect(sendButton).toHaveTextContent('Sending')
    await expect(sendButton).toBeDisabled()
    await expect(cancelButton).toBeDisabled()
    await expect(thumbsButtons[0]).toBeDisabled()
    await expect(thumbsButtons[1]).toBeDisabled()

    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.sendLoadingIndicator)
    ).toBeInTheDocument()

    await expect(args.onSubmit).not.toHaveBeenCalled()
    await expect(args.onCancel).not.toHaveBeenCalled()
  }
}

/**
 * Stacked layout - expanded content renders below prompt row with input above actions
 */
export const StackedLayoutExpanded: Story = {
  args: {
    layout: 'stacked',
    value: { thumbs: 'up', text: '' },
    onChange: fn(),
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const promptRow = canvas.getByTestId(FeedbackPromptSelectors.promptRow)
    const expandedContent = canvas.getByTestId(
      FeedbackPromptSelectors.expandedContent
    )
    const inputRow = canvas.getByTestId(FeedbackPromptSelectors.inputRow)
    const actionsRow = canvas.getByTestId(FeedbackPromptSelectors.actionsRow)

    await expect(promptRow.nextElementSibling).toBe(expandedContent)
    await expect(expandedContent.firstElementChild).toBe(inputRow)
    await expect(expandedContent.lastElementChild).toBe(actionsRow)
    await expect(actionsRow).toHaveClass('justify-end')

    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.cancelButton)
    ).toBeInTheDocument()
  }
}

/**
 * Multiline row count can be customized via multilineRows when multiline is enabled
 */
export const CustomMultilineRows: Story = {
  args: {
    value: { thumbs: 'up', text: '' },
    multilineRows: 6,
    onChange: fn(),
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const feedbackInput = canvas.getByRole('textbox')
    await expect(feedbackInput.tagName).toBe('TEXTAREA')
    await expect(feedbackInput).toHaveAttribute('rows', '6')
  }
}

/**
 * Controlled mode - demonstrates external state management
 */
export const Controlled: Story = {
  render: function ControlledStory(args) {
    const [value, setValue] = useState<{
      thumbs: 'up' | 'down' | null
      text: string
    }>({ thumbs: null, text: '' })

    return (
      <div className="space-y-4">
        <FeedbackPrompt
          {...args}
          value={value}
          onChange={setValue}
          onSubmit={feedback => {
            console.log('Submitted:', feedback)
            args.onSubmit?.(feedback)
          }}
        />

        <div className="text-sm text-muted-foreground">
          <strong>Current state:</strong>
          <pre className="mt-2 bg-muted p-2 rounded">
            {JSON.stringify(value, null, 2)}
          </pre>
        </div>
      </div>
    )
  },
  args: {
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    // Click thumbs up
    const thumbsButtons = canvas.getAllByRole('button')
    const thumbsUpButton = thumbsButtons[0]
    await userEvent.click(thumbsUpButton)

    // Wait for expanded state
    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    // Type in TextField
    const textarea = canvas.getByRole('textbox')
    await userEvent.type(textarea, 'Great component!')

    // Click Send button
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await userEvent.click(sendButton)

    // Verify onSubmit was called with correct data
    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'up',
        text: 'Great component!'
      })
    })
  }
}

/**
 * Custom translations
 */
export const CustomTranslations: Story = {
  args: {
    translations: {
      question: '¿Fue esto útil?',
      feedbackPlaceholder: 'Tus comentarios',
      feedbackRequiredMessage: 'Ingresa tus comentarios antes de enviar.',
      sendLabel: 'Enviar',
      cancelLabel: 'Cancelar'
    },
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    // Verify custom question text
    const questionText = canvas.getByTestId(FeedbackPromptSelectors.question)
    await expect(questionText).toHaveTextContent('¿Fue esto útil?')

    // Click thumbs down to expand
    const thumbsButtons = canvas.getAllByRole('button')
    await userEvent.click(thumbsButtons[1])

    // Wait for expansion
    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    // Verify custom button labels
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await expect(sendButton).toHaveTextContent('Enviar')

    const cancelButton = canvas.getByTestId(
      FeedbackPromptSelectors.cancelButton
    )
    await expect(cancelButton).toHaveTextContent('Cancelar')

    // Verify custom placeholder
    const textarea = canvas.getByRole('textbox')
    await expect(textarea).toHaveAttribute('placeholder', 'Tus comentarios')

    // Submit empty text to trigger translated validation message
    await userEvent.click(sendButton)
    await expect(textarea).toHaveFocus()
    await expect(textarea).toBeInvalid()
    await expect(
      canvas.getByText('Ingresa tus comentarios antes de enviar.')
    ).toBeInTheDocument()

    // Typing non-whitespace text clears validation immediately
    await userEvent.type(textarea, 'Solid component')

    await waitFor(() => {
      expect(
        canvas.queryByText('Ingresa tus comentarios antes de enviar.')
      ).not.toBeInTheDocument()
    })

    await userEvent.click(sendButton)

    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'down',
        text: 'Solid component'
      })
    })
  }
}

/**
 * Positive feedback can be submitted without a comment by default
 */
export const PositiveFeedbackAllowsEmptyTextByDefault: Story = {
  args: {
    onSubmit: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    const thumbsButtons = canvas.getAllByRole('button')
    await userEvent.click(thumbsButtons[0])

    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    const textarea = canvas.getByRole('textbox')
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await userEvent.click(sendButton)

    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'up',
        text: ''
      })
    })

    await expect(textarea).not.toBeInvalid()
  }
}

/**
 * Negative feedback requires non-whitespace text by default
 */
export const NegativeFeedbackRequiresTextByDefault: Story = {
  args: {
    onSubmit: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    const thumbsButtons = canvas.getAllByRole('button')
    await userEvent.click(thumbsButtons[1])

    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    const textarea = canvas.getByRole('textbox')
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)

    await userEvent.type(textarea, '   ')
    await userEvent.click(sendButton)

    await expect(args.onSubmit).not.toHaveBeenCalled()
    await expect(textarea).toBeInvalid()
    await expect(textarea).toHaveFocus()
    await expect(
      canvas.getByText('Please enter feedback before sending.')
    ).toBeInTheDocument()

    await userEvent.type(textarea, 'Useful answer')

    await waitFor(() => {
      expect(
        canvas.queryByText('Please enter feedback before sending.')
      ).not.toBeInTheDocument()
    })

    await userEvent.click(sendButton)

    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'down',
        text: '   Useful answer'
      })
    })
  }
}

/**
 * Comment validation can be forced for any feedback selection
 */
export const AlwaysRequiresText: Story = {
  args: {
    commentRequirement: 'always',
    onSubmit: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    const thumbsButtons = canvas.getAllByRole('button')
    await userEvent.click(thumbsButtons[0])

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
    await expect(
      canvas.getByText('Please enter feedback before sending.')
    ).toBeInTheDocument()
  }
}

/**
 * Comment validation can be disabled for all feedback selections
 */
export const NeverRequiresText: Story = {
  args: {
    commentRequirement: 'never',
    onSubmit: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    const thumbsButtons = canvas.getAllByRole('button')
    await userEvent.click(thumbsButtons[1])

    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    const textarea = canvas.getByRole('textbox')
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)

    await userEvent.click(sendButton)

    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'down',
        text: ''
      })
    })

    await expect(textarea).not.toBeInvalid()
  }
}

/**
 * With submit callback - demonstrates onSubmit being called
 */
export const WithSubmitCallback: Story = {
  render: function WithSubmitCallbackStory() {
    const [submissions, setSubmissions] = useState<
      Array<{ id: string; thumbs: 'up' | 'down'; text: string }>
    >([])

    return (
      <div className="space-y-4">
        <FeedbackPrompt
          onSubmit={feedback => {
            setSubmissions(prev => [
              ...prev,
              { ...feedback, id: `${Date.now()}-${Math.random()}` }
            ])
          }}
        />

        {submissions.length > 0 && (
          <div className="text-sm">
            <strong>Submissions:</strong>
            {submissions.map((sub, idx) => (
              <div
                key={sub.id}
                className="mt-2 bg-muted p-2 rounded"
                data-testid={`submission-${idx}`}
              >
                <div>
                  <strong>Thumbs:</strong> {sub.thumbs}
                </div>
                <div>
                  <strong>Text:</strong> {sub.text || '(empty)'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Click thumbs up
    const thumbsButtons = canvas.getAllByRole('button')
    await userEvent.click(thumbsButtons[0])

    // Wait for expanded state
    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    // Type feedback
    const textarea = canvas.getByRole('textbox')
    await userEvent.type(textarea, 'Excellent!')

    // Click Send
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await userEvent.click(sendButton)

    // Verify submission appears
    await waitFor(() => {
      expect(canvas.getByTestId('submission-0')).toBeInTheDocument()
    })

    await expect(canvas.getByTestId('submission-0')).toHaveTextContent(
      'Thumbs: up'
    )
    await expect(canvas.getByTestId('submission-0')).toHaveTextContent(
      'Text: Excellent!'
    )
  }
}

/**
 * Interactive test - click thumbs, type, send, cancel
 */
export const InteractiveTest: Story = {
  args: {
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    // Initial collapsed state
    expect(
      canvas.queryByTestId(FeedbackPromptSelectors.textField)
    ).not.toBeInTheDocument()

    // Click thumbs up - should expand
    const thumbsButtons = canvas.getAllByRole('button')
    const thumbsUpButton = thumbsButtons[0]
    await userEvent.click(thumbsUpButton)

    // Verify expanded
    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    // Type in TextField
    const textarea = canvas.getByRole('textbox')
    await userEvent.type(textarea, 'Test feedback')

    // Verify text is entered
    await expect(textarea).toHaveValue('Test feedback')

    // Click Send
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await userEvent.click(sendButton)

    // Verify onSubmit was called
    await waitFor(() => {
      expect(args.onSubmit).toHaveBeenCalledWith({
        thumbs: 'up',
        text: 'Test feedback'
      })
    })
  }
}

/**
 * Cancel button test
 */
export const CancelTest: Story = {
  args: {
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    // Click thumbs down to expand
    const thumbsButtons = canvas.getAllByRole('button')
    await userEvent.click(thumbsButtons[1])

    // Wait for expanded state
    await waitFor(() => {
      expect(
        canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
      ).toBeInTheDocument()
    })

    // Type something
    const textarea = canvas.getByRole('textbox')
    await userEvent.type(textarea, 'Not helpful')

    // Click Cancel
    const cancelButton = canvas.getByTestId(
      FeedbackPromptSelectors.cancelButton
    )
    await userEvent.click(cancelButton)

    // Verify onCancel was called
    await waitFor(() => {
      expect(args.onCancel).toHaveBeenCalled()
    })
  }
}

/**
 * Send button disabled when no thumbs selected
 */
export const SendButtonDisabled: Story = {
  args: {
    value: { thumbs: null, text: 'Some text' },
    onChange: fn(),
    onSubmit: fn()
  },
  render: function SendButtonDisabledStory(args) {
    // Use controlled mode to force thumbs=null with text
    const [value, setValue] = useState<{
      thumbs: 'up' | 'down' | null
      text: string
    }>({ thumbs: 'up', text: '' })

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          The Send button should be disabled when no thumbs is selected, even if
          text is entered.
        </p>
        <FeedbackPrompt
          {...args}
          value={value}
          onChange={setValue}
          onSubmit={feedback => {
            console.log('Submitted:', feedback)
            args.onSubmit?.(feedback)
          }}
        />

        <button
          type="button"
          className="px-3 py-1 bg-muted text-muted-foreground rounded text-sm"
          onClick={() => setValue({ thumbs: null, text: value.text })}
        >
          Clear thumbs selection (should disable Send)
        </button>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Wait for expanded state (thumbs up is selected by default)
    await waitFor(() => {
      expect(
        canvas.getByTestId(FeedbackPromptSelectors.sendButton)
      ).toBeInTheDocument()
    })

    // Send button should be enabled initially
    const sendButton = canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    await expect(sendButton).toBeEnabled()

    // Click the button to clear thumbs selection
    const clearButton = canvas.getByRole('button', {
      name: /Clear thumbs selection/i
    })
    await userEvent.click(clearButton)

    // Wait a bit for state to update
    await waitFor(
      () => {
        // Note: When thumbs is null, component should collapse and Send button disappears
        // So we verify the Send button is no longer in the document
        expect(
          canvas.queryByTestId(FeedbackPromptSelectors.sendButton)
        ).not.toBeInTheDocument()
      },
      { timeout: 2000 }
    )
  }
}

/**
 * All selectors present
 */
export const AllSelectorsPresent: Story = {
  args: {
    layout: 'stacked',
    value: { thumbs: 'up', text: 'Test' },
    onChange: fn(),
    onSubmit: fn(),
    onCancel: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify all selector elements are present
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.container)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.promptRow)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.question)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.buttonGroup)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.expandedContent)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.inputRow)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.actionsRow)
    ).toBeInTheDocument()
    await expect(
      canvas.getAllByTestId(FeedbackPromptSelectors.textField)[0]
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.sendButton)
    ).toBeInTheDocument()
    await expect(
      canvas.getByTestId(FeedbackPromptSelectors.cancelButton)
    ).toBeInTheDocument()
  }
}
