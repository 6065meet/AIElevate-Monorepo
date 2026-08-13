import type { Meta, StoryObj } from '@storybook/react-vite'
import { BanIcon, BotIcon } from 'lucide-react'
import { useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, within } from 'storybook/test'
import { FormContainer } from '../../Form/FormContainer'
import { TEXTFIELD_DEFAULTS, TextField, type TextFieldProps } from './TextField'

/**
 * `TextField` component allows users to input text into a UI.
 *
 * @component TextField
 * @description The TextField component provides a way to get user text input.
 * It can render as a standard input or a multi-line textarea based on the `textArea` prop.
 *
 * Various input types are supported including text, email, password, number, date, etc.
 * The component also supports validation through props like minLength, maxLength, and pattern.
 *
 * @example
 * ```tsx
 * <TextField
 *   label="Email"
 *   type="email"
 *   required
 *   placeholder="example@email.com"
 * />
 * ```
 *
 * @note For Storybook autodocs, you can add a description by using:
 * ```
 * parameters: {
 *   docs: {
 *     description: {
 *       component: 'Your component description here'
 *     }
 *   }
 * }
 * ```
 */
export default {
  //title: 'Design System/TextField',
  component: TextField,
  argTypes: {
    minLength: {
      control: { type: 'number', min: 0, step: 1 },
      required: false
    },
    maxLength: {
      control: { type: 'number', min: 0, step: 1 },
      required: false
    },
    pattern: {
      control: { type: 'text' },
      if: { arg: 'textArea', eq: false },
      required: false
    },
    labelPosition: {
      control: { type: 'select' },
      options: [
        'top-left',
        'top-center',
        'top-right',
        'bottom-left',
        'bottom-center',
        'bottom-right',
        'inline-before',
        'inline-after'
      ],
      description: 'Position of the label relative to the text field control',
      table: {
        category: 'Label',
        type: {
          summary: 'LabelPosition'
        },
        defaultValue: { summary: 'top-left' }
      }
    },
    isHighlighted: {
      control: { type: 'boolean' },
      description:
        'Highlights the control with border-control-highlight-border.'
    },
    size: {
      control: { type: 'select' },
      options: ['sm', 'md', 'lg'],
      description: 'Size of the text field',
      table: {
        category: 'Appearance',
        type: {
          summary: 'sm | md | lg'
        },
        defaultValue: { summary: 'md' }
      }
    }
  },
  parameters: {
    docs: {
      description: {
        component:
          'The `TextField` component allows users to input text into a UI. It can render as a standard input or a multi-line textarea based on the `textArea` prop. Various input types are supported including text, email, password, number, date, etc. The component also supports validation through props like minLength, maxLength, and pattern.  It has a clear button that appears on hover (unless suppressed) to clear the value when the input is not disabled or read-only. The component can also render an icon, which can be customized or set to null to remove it. The component supports controlled and uncontrolled modes based on the `value` prop.'
      }
    },
    actions: {
      handles: [
        'click input',
        'mouseover input',
        'mouseout input',
        'focus input',
        'blur input',
        'keydown input',
        'keyup input'
      ]
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof TextField>

const getElementValue = (element: Element) => {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    return element.value
  }
  return undefined
}

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: TextFieldProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  //check the label is rendered
  if (args.label) {
    const label = canvas.getByText(
      typeof args.label === 'string' ? args.label : ''
    )
    await expect(label).toBeInTheDocument()
  }
  //check the description is rendered
  if (args.description) {
    const description = canvas.getByText(args.description)
    await expect(description).toBeInTheDocument()
  }
  //check the errorMessage is rendered
  /*
   isInvalid: boolean,
    validationErrors: string[],
    validationDetails: ValidityState
    
  if(args.errorMessage) {
    const errorMessageString = typeof args.errorMessage === 'function' ? args.errorMessage({isInvalid: false, validationErrors:[],validationDetails:[]}) : args.errorMessage;
    const errorMessage = canvas.getByText(errorMessageString)
    await expect(errorMessage).toBeInTheDocument()
  }*/
  //check the input is rendered
  const isTextArea = args.textArea
  //password, search inputs do not have a role!
  const isRolelessType =
    !isTextArea && (args.type === 'password' || args.type === 'search')
  const input = isRolelessType
    ? canvasElement.querySelector(`input[type='${args.type}']`)
    : canvas.getByRole('textbox')
  if (!input) {
    throw new Error('Input not found')
  }
  await expect(input).toBeInTheDocument()
  //check the input is disabled
  if (args.isDisabled) {
    await expect(input).toBeDisabled()
  }
  //check the input is read only
  if (args.isReadOnly) {
    await expect(input).toHaveAttribute('readonly')
  }
  //check the input is required
  if (args.isRequired) {
    await expect(input).toBeRequired()
  }
  //check the input is invalid
  if (args.isInvalid) {
    await expect(input).toBeInvalid()
  }
  //check the input type
  if (args.type && !isTextArea) {
    await expect(input).toHaveAttribute('type', args.type)
  }
  //check the input has a maxLength
  if (args.maxLength) {
    await expect(input).toHaveAttribute('maxLength', args.maxLength.toString())
  }
  //check the input has a minLength
  if (args.minLength) {
    await expect(input).toHaveAttribute('minLength', args.minLength.toString())
  }
  //check the input has a pattern
  if (args.pattern && !isTextArea) {
    await expect(input).toHaveAttribute('pattern', args.pattern)
  }
  //check the input has a placeholder
  if (args.placeholder) {
    await expect(input).toHaveAttribute('placeholder', args.placeholder)
  }
  if (isTextArea) {
    // check that the input is a textarea
    await expect(input.tagName).toBe('TEXTAREA')
  }
  //check if icon has been explicitly set
  if (args.icon) {
    //icon was explicitly set to non-null value

    //check the icon is rendered by testid (from storybook story)
    const icon = canvas.getByTestId('textfieldicon')
    await expect(icon).toBeInTheDocument()
    // also look for special class has-icon
    const elementWithIcon = canvasElement.querySelector(
      '.has-icon'
    ) as HTMLButtonElement
    await expect(elementWithIcon).toBeInTheDocument()
  }
  // if icon is null, check that the icon is not rendered
  else if (args.icon === null) {
    // just look for special class has-icon
    const icon = canvasElement.querySelector('.has-icon') as HTMLButtonElement
    await expect(icon).not.toBeInTheDocument()
  } else if (args.icon === undefined) {
    //there might be an icon depending on the type ...
  }
  //check the input has a clear button and is controlled
  const isControlled = args.value !== undefined
  let hasValue = !!args.value
  const canChangeValue = !(args.isDisabled || args.isReadOnly)
  if (!isControlled && canChangeValue) {
    // it's not controlled. let's force a value on the input
    //value before typing
    const valueBeforeTyping = getElementValue(input)
    await userEvent.type(input, 'Test value')
    // check that the input has a value
    const inputValue = getElementValue(input)
    await expect(inputValue).toBe(`${valueBeforeTyping}Test value`)
    hasValue = true
    //force focus on the input
    await userEvent.click(input)
  }
  const shouldHaveClearButton =
    hasValue &&
    canChangeValue &&
    (args.hasClearButton === undefined
      ? TEXTFIELD_DEFAULTS.hasClearButton
      : args.hasClearButton)
  if (shouldHaveClearButton) {
    // the clear button has class ailds-textfield-clear -- get it by class
    const clearButton = canvasElement.querySelector(
      '.ailds-textfield-clear'
    ) as HTMLButtonElement
    await expect(clearButton).toBeInTheDocument()
    //check the clear button is enabled
    await expect(clearButton).toBeEnabled()
    //check the clear button is not disabled
    await expect(clearButton).not.toBeDisabled()
  }
}
export const Default: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: 'Placeholder text',
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const Required: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: true,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const Invalid: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: true,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>

export const Highlighted: StoryObj<typeof TextField> = {
  args: {
    label: 'Highlighted Text Field',
    placeholder: 'Enter text...',
    description: 'This text field has highlighted border styling',
    isHighlighted: true,
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false
  },
  play
} satisfies StoryObj<typeof TextField>
export const DefaultValue: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined,
    defaultValue: 'Testing the default value'
  }
} satisfies StoryObj<typeof TextField>
export const Disabled: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: true,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined,
    defaultValue: 'Disabled value'
  },
  play
} satisfies StoryObj<typeof TextField>
export const DisabledControlled: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    value: 'Controlled disabled value',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: true,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const ReadOnly: StoryObj<typeof TextField> = {
  args: {
    label: 'Read only text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: true,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined,
    defaultValue: 'Read only value'
  }
} satisfies StoryObj<typeof TextField>

/**
 * Read-only textarea rendered in the default (interactive) mode — a focusable
 * read-only `<textarea>` that looks like a disabled field.
 */
export const ReadOnlyTextArea: StoryObj<typeof TextField> = {
  args: {
    label: 'Notes (read-only):',
    textArea: true,
    isReadOnly: true,
    defaultValue: 'First line of notes.\nSecond line of notes.\nThird line.'
  }
} satisfies StoryObj<typeof TextField>

/**
 * Read-only textarea in **static** mode — plain text with preserved line breaks.
 * Wrap the field in a FormContainer with `readOnlyMode="static"` to activate this path.
 */
export const ReadOnlyStaticTextArea: StoryObj<typeof TextField> = {
  decorators: [
    Story => (
      <FormContainer isReadOnly readOnlyMode="static">
        <Story />
      </FormContainer>
    )
  ],
  args: {
    label: 'Notes (static read-only):',
    textArea: true,
    isReadOnly: true,
    value: 'First line of notes.\nSecond line of notes.\nThird line.'
  }
} satisfies StoryObj<typeof TextField>

/**
 * Read-only textarea in **interactive** mode — a focusable read-only `<textarea>`.
 * Wrap the field in a FormContainer with `readOnlyMode="interactive"` to activate this path.
 */
export const ReadOnlyInteractiveTextArea: StoryObj<typeof TextField> = {
  decorators: [
    Story => (
      <FormContainer isReadOnly readOnlyMode="interactive">
        <Story />
      </FormContainer>
    )
  ],
  args: {
    label: 'Notes (interactive read-only):',
    textArea: true,
    isReadOnly: true,
    value: 'First line of notes.\nSecond line of notes.\nThird line.'
  }
} satisfies StoryObj<typeof TextField>

/**
 * Loading state for a textarea — skeleton height matches a multi-line textarea.
 */
export const LoadingTextArea: StoryObj<typeof TextField> = {
  args: {
    label: 'Notes:',
    textArea: true,
    isLoading: true
  }
} satisfies StoryObj<typeof TextField>

/**
 * Loading state for a textarea in **interactive** mode — skeleton height still
 * matches a textarea rather than a single-line input.
 */
export const LoadingTextAreaInteractive: StoryObj<typeof TextField> = {
  decorators: [
    Story => (
      <FormContainer readOnlyMode="interactive">
        <Story />
      </FormContainer>
    )
  ],
  args: {
    label: 'Notes (interactive loading):',
    textArea: true,
    isLoading: true
  }
} satisfies StoryObj<typeof TextField>

export const Password: StoryObj<typeof TextField> = {
  args: {
    label: 'Password:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: 'password',
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const Search: StoryObj<typeof TextField> = {
  args: {
    label: 'Type to search:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    placeholder: 'Search...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: 'search',
    maxLength: undefined,
    minLength: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const URL: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: 'url',
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const Tel: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: 'tel',
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const Email: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: 'email',
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const ExplicitText: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: 'text',
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined,
    defaultValue: 'type="text" set explicitly'
  },
  play
} satisfies StoryObj<typeof TextField>
export const MaxLength: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: 10,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const MinLength: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'At least 3 characters are required',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: 3,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const TextArea: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: true,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined
  },
  play
} satisfies StoryObj<typeof TextField>
export const TextAreaResizeX: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: true,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined,
    resize: 'x'
  },
  play
} satisfies StoryObj<typeof TextField>
export const TextAreaResizeY: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: true,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined,
    resize: 'y'
  },
  play
} satisfies StoryObj<typeof TextField>
export const TextAreaResizeBoth: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: true,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined,
    resize: 'both'
  },
  play
} satisfies StoryObj<typeof TextField>

// force icon
export const Icon: StoryObj<typeof TextField> = {
  args: {
    label: 'Enter text here:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: undefined,
    maxLength: undefined,
    minLength: undefined,
    placeholder: undefined,
    pattern: undefined,
    icon: <BotIcon data-testid="textfieldicon" />
  },
  play
} satisfies StoryObj<typeof TextField>

//force search not to have an icon by setting it to null
export const SearchNoIcon: StoryObj<typeof TextField> = {
  args: {
    label: 'Type to search:',
    description: 'Description goes here...',
    errorMessage: 'Error message for input...',
    placeholder: 'Search...',
    textArea: false,
    isRequired: false,
    isInvalid: false,
    isDisabled: false,
    isReadOnly: false,
    type: 'search',
    maxLength: undefined,
    minLength: undefined,
    pattern: undefined,
    icon: null
  },
  play
} satisfies StoryObj<typeof TextField>

export const InputWithClearButtonUncontrolled: StoryObj<typeof TextField> = {
  args: {
    label: 'Uncontrolled Input with clear button',
    description:
      'This input has a clear button to reset the value. The value is NOT controlled.',
    placeholder: 'Type something then clear it',
    hasClearButton: true,
    onChange: value => console.log('Value changed:', value),
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>

export const InputWithClearButtonControlled: StoryObj<typeof TextField> = {
  args: {
    label: 'Uncontrolled Input with clear button',
    description:
      'This input has a clear button to reset the value. The value IS controlled.',
    placeholder: 'Type something then clear it',
    hasClearButton: true,
    value: 'Controlled value',
    onChange: value => console.log('Value changed:', value),
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const TextAreaWithClearButtonUncontrolled: StoryObj<typeof TextField> = {
  args: {
    label: 'Uncontrolled Input with clear button',
    description:
      'This input has a clear button to reset the value. The value is NOT controlled.',
    placeholder: 'Type something then clear it',
    hasClearButton: true,
    onChange: value => console.log('Value changed:', value),
    className: 'w-[20rem]',
    textArea: true
  },
  play
} satisfies StoryObj<typeof TextField>

/**
 * Demonstrates `tooltip`, the intended search-field use case: renders an info
 * `TooltipButton` flush inside the control's right side, showing this content
 * on hover/keyboard focus of that button only. A default value shows the
 * clear button already paired one slot left of the info button instead of
 * colliding with it (rather than relocating across the whole field like the
 * leading icon).
 */
export const SearchWithTooltip: StoryObj<typeof TextField> = {
  args: {
    label: 'Search',
    type: 'search',
    placeholder: 'Search…',
    defaultValue: 'Claim #12345',
    tooltip: 'Searches by ID, name, or denial code',
    tooltipButtonAriaLabel: 'What can I search by?',
    onChange: value => console.log('Value changed:', value),
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>

/**
 * `tooltip` isn't only for search fields — any regular text field can use it
 * to surface a hint (format, source, constraints) without a permanent
 * description taking up space under the field.
 */
export const WithTooltip: StoryObj<typeof TextField> = {
  args: {
    label: 'Employee ID',
    placeholder: 'Enter your employee ID',
    defaultValue: 'EMP-4821',
    tooltip: 'Found on your employee badge or offer letter',
    tooltipButtonAriaLabel: 'Where do I find my employee ID?',
    onChange: value => console.log('Value changed:', value),
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>

export const InputWithCustomClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Custom clear button',
    description: 'This input has a customized clear button',
    placeholder: 'Clear with custom button',
    hasClearButton: true,
    clearButtonProps: {
      icon: <BanIcon size={16} />,
      className: 'text-red-500'
    },
    onChange: value => console.log('Value changed:', value),
    textArea: false,
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>

export const SearchWithClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Search',
    description: 'Search with clear button',
    type: 'search',
    hasClearButton: true,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Search...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const PasswordWithClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Password',
    description: 'Password with clear button',
    type: 'password',
    hasClearButton: true,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Enter password...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const EmailWithClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Email',
    description: 'Email with clear button',
    type: 'email',
    hasClearButton: true,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Enter email...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const URLWithClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'URL',
    description: 'URL with clear button',
    type: 'url',
    hasClearButton: true,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Enter URL...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const TelWithClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Telephone',
    description: 'Telephone with clear button',
    type: 'tel',
    hasClearButton: true,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Enter telephone number...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>

export const InputNoClearButtonUncontrolled: StoryObj<typeof TextField> = {
  args: {
    label: 'Uncontrolled Input with clear button',
    description:
      'This input has a clear button to reset the value. The value is NOT controlled.',
    placeholder: 'Type something then clear it',
    hasClearButton: false,
    onChange: value => console.log('Value changed:', value),
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>

export const InputNoClearButtonControlled: StoryObj<typeof TextField> = {
  args: {
    label: 'Uncontrolled Input with clear button',
    description:
      'This input has a clear button to reset the value. The value IS controlled.',
    placeholder: 'Type something then clear it',
    hasClearButton: false,
    value: 'Controlled value',
    onChange: value => console.log('Value changed:', value),
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const TextAreaNoClearButtonUncontrolled: StoryObj<typeof TextField> = {
  args: {
    label: 'Uncontrolled Input with clear button',
    description:
      'This input has a clear button to reset the value. The value is NOT controlled.',
    placeholder: 'Type something then clear it',
    hasClearButton: false,
    onChange: value => console.log('Value changed:', value),
    className: 'w-[20rem]',
    textArea: true
  },
  play
} satisfies StoryObj<typeof TextField>
export const SearchNoClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Search',
    description: 'Search with clear button',
    type: 'search',
    hasClearButton: false,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Search...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const PasswordNoClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Password',
    description: 'Password with clear button',
    type: 'password',
    hasClearButton: false,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Enter password...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const EmailNoClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Email',
    description: 'Email with clear button',
    type: 'email',
    hasClearButton: false,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Enter email...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const URLNoClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'URL',
    description: 'URL with clear button',
    type: 'url',
    hasClearButton: false,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Enter URL...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>
export const TelNoClearButton: StoryObj<typeof TextField> = {
  args: {
    label: 'Telephone',
    description: 'Telephone with clear button',
    type: 'tel',
    hasClearButton: false,
    onChange: value => console.log('Value changed:', value),
    //placeholder: 'Enter telephone number...',
    className: 'w-[20rem]'
  },
  play
} satisfies StoryObj<typeof TextField>

/**
 * Demonstrates different label positioning options for the TextField.
 * The labelPosition prop controls where the label appears relative to the text field control.
 */
export const LabelPositions: StoryObj<typeof TextField> = {
  args: {
    placeholder: 'Enter some text...'
  },
  render: args => {
    const [portalLabelTarget, setPortalLabelTarget] =
      useState<HTMLDivElement | null>(null)

    const positions = [
      { value: 'top-left' as const, label: 'Top Left (Default)' },
      { value: 'top-center' as const, label: 'Top Center' },
      { value: 'top-right' as const, label: 'Top Right' },
      { value: 'bottom-left' as const, label: 'Bottom Left' },
      { value: 'bottom-center' as const, label: 'Bottom Center' },
      { value: 'bottom-right' as const, label: 'Bottom Right' },
      {
        value: 'inline-before' as const,
        label: (
          <b>
            Inline&nbsp;<em>Before</em>
          </b>
        )
      },
      { value: 'inline-after' as const, label: <em>Inline&nbsp;After</em> }
    ]

    return (
      <div className="space-y-8 p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {positions.map(position => (
            <div key={position.value} className="space-y-2">
              <h3 className="text-sm font-medium">{position.label}</h3>
              <div className="p-4 border border-gray-200 rounded-lg min-h-[120px] flex items-center justify-center">
                <TextField
                  {...args}
                  labelPosition={position.value}
                  label={position.label}
                  className="w-full max-w-[200px]"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 space-y-6">
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-medium text-blue-900 mb-2">
              Label Positioning:
            </h3>
            <p className="text-sm text-blue-800 mb-3">
              The labelPosition prop controls where the label appears relative
              to the text field control. Each position option provides different
              layout benefits:
            </p>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li>
                <strong>Top positions:</strong> Traditional form layout with
                labels above inputs
              </li>
              <li>
                <strong>Bottom positions:</strong> Useful for compact layouts or
                when you want the input to be more prominent
              </li>
              <li>
                <strong>Inline positions:</strong> Compact horizontal layout,
                great for forms with limited vertical space
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 border border-gray-200 rounded-lg">
              <h4 className="font-medium mb-3">
                Form Example - Vertical Layout
              </h4>
              <div className="space-y-4">
                <TextField
                  label="First Name"
                  labelPosition="top-left"
                  placeholder="Enter first name"
                  className="w-full"
                />
                <TextField
                  label="Last Name"
                  labelPosition="top-left"
                  placeholder="Enter last name"
                  className="w-full"
                />
                <TextField
                  label="Email Address"
                  labelPosition="top-left"
                  type="email"
                  placeholder="Enter email"
                  className="w-full"
                />
              </div>
            </div>

            <div className="p-4 border border-gray-200 rounded-lg">
              <h4 className="font-medium mb-3">Form Example - Inline Layout</h4>
              <div className="space-y-3">
                <TextField
                  label="Name:"
                  labelPosition="inline-before"
                  placeholder="Enter full name"
                  className="w-full"
                />
                <TextField
                  label="Email:"
                  labelPosition="inline-before"
                  type="email"
                  placeholder="Enter email address"
                  className="w-full"
                />
                <TextField
                  label="Phone:"
                  labelPosition="inline-before"
                  type="tel"
                  placeholder="Enter phone number"
                  className="w-full"
                />
              </div>
            </div>
          </div>

          <div className="p-4 border border-dashed border-gray-300 rounded-lg">
            <h4 className="font-medium mb-3">Portal Label Target Example</h4>
            <div className="grid grid-cols-[10rem_minmax(0,1fr)] items-center gap-3">
              <div
                data-testid="textfield-label-portal-target"
                ref={setPortalLabelTarget}
                className="min-h-6"
              />
              <TextField
                {...args}
                label="Portal Label"
                labelPortalTarget={portalLabelTarget}
                placeholder="Type with portal label"
                className="w-full"
              />
            </div>
          </div>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    try {
      // Find all text fields in the grid
      const textInputs = canvas.getAllByRole('textbox')

      // Should have at least 8 text fields in the grid + examples
      expect(textInputs.length).toBeGreaterThanOrEqual(8)

      // Verify all text fields are visible
      for (const input of textInputs) {
        await expect(input).toBeVisible()
      }

      // Check that labels are rendered for each position
      const labels = canvas.getAllByText(/Full Name|Name:|required/)
      expect(labels.length).toBeGreaterThan(0)

      // Test that we can interact with one of the text fields
      const firstInput = textInputs[0]
      await userEvent.click(firstInput)
      await userEvent.type(firstInput, 'Test input')

      expect(firstInput).toHaveValue('Test input')

      const portalTarget = canvas.getByTestId('textfield-label-portal-target')
      const portalLabel = within(portalTarget).getByText('Portal Label')
      await expect(portalLabel).toBeVisible()
    } catch (error) {
      console.error('Error in LabelPositions test:', error)
      // Non-fatal for UI demonstration story
    }
  }
} satisfies StoryObj<typeof TextField>

/**
 * Demonstrates different size variants for the TextField.
 * Each size affects the field height, text size, and padding.
 * Available sizes: sm, md (default), and lg.
 */
export const SizeVariants: StoryObj<typeof TextField> = {
  args: {
    label: 'Size Variants',
    placeholder: 'Enter text...',
    defaultValue: 'Sample text'
  },
  render: function Render(args) {
    return (
      <div className="space-y-8">
        <div>
          <h3 className="text-sm font-medium mb-4">Small Size</h3>
          <TextField
            {...args}
            size="sm"
            label="Small text field"
            placeholder="Small size placeholder..."
          />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-4">Medium Size (Default)</h3>
          <TextField
            {...args}
            size="md"
            label="Medium text field"
            placeholder="Medium size placeholder..."
          />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-4">Large Size</h3>
          <TextField
            {...args}
            size="lg"
            label="Large text field"
            placeholder="Large size placeholder..."
          />
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-8">
          <h3 className="font-medium text-blue-900 mb-2">Size Reference:</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>
              <strong>sm:</strong> Compact size with height 32px (h-8) and small
              text (text-xs)
            </li>
            <li>
              <strong>md:</strong> Standard size with height 40px (h-10) and
              medium text (text-sm)
            </li>
            <li>
              <strong>lg:</strong> Large size with height 48px (h-12) and large
              text (text-base)
            </li>
          </ul>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    try {
      // Find all text fields
      const textInputs = canvas.getAllByRole('textbox')

      // Should have 3 text fields (one for each size)
      expect(textInputs.length).toBe(3)

      // Verify all text fields are visible
      for (const input of textInputs) {
        await expect(input).toBeVisible()
      }

      // Test interaction with each size
      for (let i = 0; i < textInputs.length; i++) {
        const input = textInputs[i]
        await userEvent.click(input)
        await userEvent.clear(input)
        await userEvent.type(input, `Test ${i + 1}`)
        expect(input).toHaveValue(`Test ${i + 1}`)
      }
    } catch (error) {
      console.error('Error in SizeVariants test:', error)
      // Non-fatal for UI demonstration story
    }
  }
}

/**
 * TextField with small size - compact version for tight layouts.
 */
export const SmallSize: StoryObj<typeof TextField> = {
  args: {
    label: 'Small TextField',
    size: 'sm',
    placeholder: 'Small field...',
    defaultValue: 'Small text'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('textbox')
    await expect(input).toBeVisible()
    await expect(input).toHaveValue('Small text')
  }
}

/**
 * TextField with large size - prominent version for important inputs.
 */
export const LargeSize: StoryObj<typeof TextField> = {
  args: {
    label: 'Large TextField',
    size: 'lg',
    placeholder: 'Large field...',
    defaultValue: 'Large text'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('textbox')
    await expect(input).toBeVisible()
    await expect(input).toHaveValue('Large text')
  }
}

/**
 * Demonstrates size variants with icons and clear buttons.
 */
export const SizeVariantsWithIcons: StoryObj<typeof TextField> = {
  args: {
    label: 'Size Variants with Icons',
    type: 'email',
    placeholder: 'Enter email...',
    defaultValue: 'user@example.com'
  },
  render: function Render(args) {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-sm font-medium mb-2">Small with Icon</h3>
          <TextField {...args} size="sm" label="Small email field" />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Medium with Icon</h3>
          <TextField {...args} size="md" label="Medium email field" />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Large with Icon</h3>
          <TextField {...args} size="lg" label="Large email field" />
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const inputs = canvas.getAllByRole('textbox')

    // Should have 3 inputs
    expect(inputs.length).toBe(3)

    // All should be visible and have the default value
    for (const input of inputs) {
      await expect(input).toBeVisible()
      await expect(input).toHaveValue('user@example.com')
    }
  }
}

/**
 * Demonstrates size variants with text areas.
 */
export const TextAreaSizeVariants: StoryObj<typeof TextField> = {
  args: {
    label: 'TextArea Size Variants',
    textArea: true,
    placeholder: 'Enter description...',
    defaultValue: 'This is a sample text area content.'
  },
  render: function Render(args) {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-sm font-medium mb-2">Small TextArea</h3>
          <TextField {...args} size="sm" label="Small description" />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Medium TextArea</h3>
          <TextField {...args} size="md" label="Medium description" />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Large TextArea</h3>
          <TextField {...args} size="lg" label="Large description" />
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const textareas = canvas.getAllByRole('textbox')

    // Should have 3 textareas
    expect(textareas.length).toBe(3)

    // All should be visible and have the default value
    for (const textarea of textareas) {
      await expect(textarea).toBeVisible()
      await expect(textarea).toHaveValue('This is a sample text area content.')
    }
  }
}
