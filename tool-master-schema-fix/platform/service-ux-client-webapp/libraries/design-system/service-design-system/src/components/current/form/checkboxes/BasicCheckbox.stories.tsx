import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, within } from 'storybook/test'
import { BasicCheckbox, type BasicCheckboxProps } from './BasicCheckbox'

export default {
  title: 'Components/Current/Form/BasicCheckbox',
  component: BasicCheckbox,
  decorators: [withActions],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'BasicCheckbox is an enhanced checkbox component that supports labels, descriptions, error messages, highlighting, and various sizes. It extends the base Checkbox component with additional layout and validation features.'
      }
    }
  },
  args: {
    label: 'Accept terms and conditions',
    labelPosition: 'after',
    size: 'md',
    isHighlighted: false,
    isInvalid: false,
    isDisabled: false
  },
  argTypes: {
    label: {
      control: { type: 'text' },
      description: 'Optional label for the checkbox',
      table: {
        category: 'Label',
        type: {
          summary: 'ReactNode'
        }
      }
    },
    labelPosition: {
      control: { type: 'radio' },
      options: ['before', 'after'],
      description: 'Position of the label relative to the checkbox control',
      table: {
        category: 'Label',
        type: {
          summary: 'before | after'
        },
        defaultValue: { summary: 'after' }
      }
    },
    children: {
      control: { type: 'text' },
      description:
        'Content for the checkbox (typically the text next to the checkbox)',
      table: {
        category: 'Content',
        type: {
          summary: 'ReactNode'
        }
      }
    },
    description: {
      control: { type: 'text' },
      description:
        'An optional description to show below the label and above the control',
      table: {
        category: 'Content',
        type: {
          summary: 'ReactNode'
        }
      }
    },
    errorMessage: {
      control: { type: 'text' },
      description:
        'Error validation message to show below the control when isInvalid is true',
      table: {
        category: 'Validation',
        type: {
          summary: 'ReactNode'
        }
      }
    },
    size: {
      control: { type: 'radio' },
      options: ['sm', 'md', 'lg'],
      description: 'Size of the checkbox, affects label size and spacing',
      table: {
        category: 'Appearance',
        type: {
          summary: 'sm | md | lg'
        },
        defaultValue: { summary: 'md' }
      }
    },
    isHighlighted: {
      control: { type: 'boolean' },
      description:
        'Whether to highlight the checkbox with border-control-highlight-border',
      table: {
        category: 'State',
        type: {
          summary: 'boolean'
        },
        defaultValue: { summary: 'false' }
      }
    },
    isInvalid: {
      control: { type: 'boolean' },
      description: 'Whether the checkbox is in an invalid state',
      table: {
        category: 'Validation',
        type: {
          summary: 'boolean'
        },
        defaultValue: { summary: 'false' }
      }
    },
    isDisabled: {
      control: { type: 'boolean' },
      description: 'Whether the checkbox is disabled',
      table: {
        category: 'State',
        type: {
          summary: 'boolean'
        },
        defaultValue: { summary: 'false' }
      }
    },
    isSelected: {
      control: { type: 'boolean' },
      description: 'Whether the checkbox is selected (controlled)',
      table: {
        category: 'State',
        type: {
          summary: 'boolean'
        }
      }
    }
  }
} satisfies Meta<typeof BasicCheckbox>

type Story = StoryObj<typeof BasicCheckbox>

const play = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const canvas = within(canvasElement)
  const checkbox = canvas.getByRole('checkbox')
  await expect(checkbox).toBeInTheDocument()
}

/**
 * Basic usage of BasicCheckbox with default settings.
 */
export const Default: Story = {
  args: {},
  play
}

/**
 * BasicCheckbox with a label positioned after the control (default behavior).
 */
export const WithLabel: Story = {
  args: {
    label: 'I want to receive newsletters and updates'
  },
  play
}

/**
 * BasicCheckbox with the label positioned before the control.
 */
export const LabelBefore: Story = {
  args: {
    label: 'I agree to the terms of service',
    labelPosition: 'before'
  },
  play
}

/**
 * BasicCheckbox with a description message.
 */
export const WithDescription: Story = {
  args: {
    label: 'Send me promotional emails',
    description: 'Choose your communication preferences below'
  },
  play
}

/**
 * BasicCheckbox in an invalid state with error message.
 */
export const Invalid: Story = {
  args: {
    label: 'I accept the required terms',
    isInvalid: true,
    errorMessage: 'This field is required'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkbox = canvas.getByRole('checkbox')
    const errorMessage = canvas.getByText('This field is required')

    await expect(checkbox).toBeInTheDocument()
    await expect(errorMessage).toBeVisible()
  }
}

/**
 * BasicCheckbox with highlighted styling.
 */
export const Highlighted: Story = {
  args: {
    label: 'This is an important checkbox',
    isHighlighted: true
  },
  play
}

/**
 * BasicCheckbox in disabled state.
 */
export const Disabled: Story = {
  args: {
    label: 'This option is currently unavailable',
    isDisabled: true
  },
  play
}

/**
 * BasicCheckbox with pre-selected state.
 */
export const Selected: Story = {
  args: {
    label: 'This checkbox starts selected',
    defaultSelected: true
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkbox = canvas.getByRole('checkbox')

    await expect(checkbox).toBeChecked()
  }
}

/**
 * Controlled BasicCheckbox with state management.
 */
export const Controlled: Story = {
  render: function Render(args) {
    const [isSelected, setIsSelected] = useState(false)

    return (
      <div className="space-y-4">
        <BasicCheckbox
          {...args}
          isSelected={isSelected}
          onChange={setIsSelected}
          label="This checkbox is controlled by React state"
        />
        <div className="text-sm text-muted-foreground">
          Current state: {isSelected ? 'Checked' : 'Unchecked'}
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkbox = canvas.getByRole('checkbox')
    const stateDisplay = canvas.getByText(/Current state:/)

    // Initially unchecked
    await expect(checkbox).not.toBeChecked()
    await expect(stateDisplay).toHaveTextContent('Current state: Unchecked')

    // Click to check
    await userEvent.click(checkbox)
    await expect(checkbox).toBeChecked()
    await expect(stateDisplay).toHaveTextContent('Current state: Checked')

    // Click to uncheck
    await userEvent.click(checkbox)
    await expect(checkbox).not.toBeChecked()
    await expect(stateDisplay).toHaveTextContent('Current state: Unchecked')
  }
}

/**
 * Demonstrates all size variants of BasicCheckbox.
 * Each size affects the label text size and overall spacing.
 */
export const SizeVariants: Story = {
  render: function Render(args) {
    return (
      <div className="space-y-8">
        <div>
          <h3 className="text-sm font-medium mb-4">Small Size</h3>
          <BasicCheckbox
            {...args}
            size="sm"
            label="This is a small checkbox with compact spacing"
          />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-4">Medium Size (Default)</h3>
          <BasicCheckbox
            {...args}
            size="md"
            label="This is a medium checkbox with standard spacing"
          />
        </div>

        <div>
          <h3 className="text-sm font-medium mb-4">Large Size</h3>
          <BasicCheckbox
            {...args}
            size="lg"
            label="This is a large checkbox with generous spacing"
          />
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-8">
          <h3 className="font-medium text-blue-900 mb-2">Size Reference:</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>
              <strong>sm:</strong> Compact size with small label text (text-xs)
            </li>
            <li>
              <strong>md:</strong> Standard size with medium label text
              (text-sm)
            </li>
            <li>
              <strong>lg:</strong> Large size with large label text (text-base)
            </li>
          </ul>
        </div>
      </div>
    )
  }
}

/**
 * Comprehensive example showing all features together.
 */
export const AllFeatures: Story = {
  render: function Render(args) {
    const [preferences, setPreferences] = useState({
      newsletter: false,
      updates: false,
      marketing: false,
      required: false
    })

    const handleChange =
      (key: keyof typeof preferences) => (value: boolean) => {
        setPreferences(prev => ({ ...prev, [key]: value }))
      }

    return (
      <div className="space-y-6 max-w-md">
        <h3 className="text-lg font-semibold">Communication Preferences</h3>

        {/* Basic checkbox */}
        <BasicCheckbox
          label="Send me newsletters"
          description="Monthly newsletter with company updates"
          isSelected={preferences.newsletter}
          onChange={handleChange('newsletter')}
        />

        {/* Highlighted checkbox */}
        <BasicCheckbox
          label="Notify me about product updates"
          isHighlighted={true}
          isSelected={preferences.updates}
          onChange={handleChange('updates')}
        />

        {/* Label before */}
        <BasicCheckbox
          label="Yes, send me marketing emails"
          labelPosition="before"
          description="Promotional emails and special offers"
          isSelected={preferences.marketing}
          onChange={handleChange('marketing')}
        />

        {/* Required with validation */}
        <BasicCheckbox
          label="I accept the terms and conditions"
          isInvalid={!preferences.required}
          errorMessage={
            !preferences.required
              ? 'You must accept the terms to continue'
              : undefined
          }
          isSelected={preferences.required}
          onChange={handleChange('required')}
        />

        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          <h4 className="font-medium mb-2">Current Selections:</h4>
          <ul className="text-sm space-y-1">
            <li>Newsletter: {preferences.newsletter ? '✓' : '✗'}</li>
            <li>Updates: {preferences.updates ? '✓' : '✗'}</li>
            <li>Marketing: {preferences.marketing ? '✓' : '✗'}</li>
            <li>Terms Accepted: {preferences.required ? '✓' : '✗'}</li>
          </ul>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const checkboxes = canvas.getAllByRole('checkbox')

    // Verify all checkboxes are present
    await expect(checkboxes).toHaveLength(4)

    // Test the required checkbox validation
    const requiredCheckbox = canvas.getByLabelText(/I accept the terms/)
    const errorMessage = canvas.getByText(
      'You must accept the terms to continue'
    )

    await expect(requiredCheckbox).not.toBeChecked()
    await expect(errorMessage).toBeVisible()

    // Check the required checkbox to clear error
    await userEvent.click(requiredCheckbox)
    await expect(requiredCheckbox).toBeChecked()
  }
}
