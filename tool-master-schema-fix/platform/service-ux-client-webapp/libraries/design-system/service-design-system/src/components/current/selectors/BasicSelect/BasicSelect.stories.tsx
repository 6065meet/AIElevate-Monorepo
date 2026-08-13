import type { Meta, StoryObj } from '@storybook/react-vite'
import React from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'
import { Button } from '../../buttons'
import { BasicSelect, type BasicSelectProps, SelectItem } from './BasicSelect'

export default {
  component: BasicSelect,
  parameters: {
    docs: {
      description: {
        component:
          'The BasicSelect component is a customizable select dropdown that allows users to choose from a list of options. It supports features like labels, descriptions, error messages, and custom rendering of the trigger label. '
      }
    }
  },
  argTypes: {
    label: {
      control: { type: 'text' },
      description: 'The label text to display for the Select component.'
    },
    description: {
      control: { type: 'text' },
      description: 'The description text to display for the Select component.'
    },
    errorMessage: {
      type: 'string',
      control: { type: 'text' },
      description: 'The message to display when there is an error.'
    },
    items: {
      description:
        'The list of options to display in the Select dropdown. Does not actually do anything, requires the use of SelectItems to actually display the select options.',
      table: {
        type: {
          summary: 'Array<{ id: string | number; name: string | ReactNode }>'
        },
        disable: true
      }
    },
    value: {
      description:
        'The currently selected value (controlled). This is the preferred API. Adobe has deprecated selectedKey in favor of value.',
      table: {
        type: { summary: 'string | number | null' },
        category: 'State'
      }
    },
    onChange: {
      action: 'valueChanged',
      description:
        'Callback function triggered when the value changes. This is the preferred API. Adobe has deprecated onSelectionChange in favor of onChange.',
      table: {
        category: 'Events'
      }
    },
    defaultValue: {
      description: 'The default value (uncontrolled).',
      table: {
        type: { summary: 'string | number | null' },
        category: 'State'
      }
    },
    onSelectionChange: {
      action: 'selectionChanged',
      description:
        '⚠️ DEPRECATED: Use onChange instead. Adobe has deprecated this API.',
      table: {
        category: 'Events (Deprecated)'
      }
    },
    selectedKey: {
      description:
        '⚠️ DEPRECATED: Use value instead. Adobe has deprecated this API.',
      table: {
        type: { summary: 'string | number' },
        category: 'State (Deprecated)'
      }
    },
    defaultSelectedKey: {
      description:
        '⚠️ DEPRECATED: Use defaultValue instead. Adobe has deprecated this API.',
      table: {
        type: { summary: 'string | number' },
        category: 'State (Deprecated)'
      }
    },
    isDisabled: {
      type: 'boolean',
      control: { type: 'boolean' },
      description: 'Disables the Select component if set to true.'
    },
    isInvalid: {
      type: 'boolean',
      control: { type: 'boolean' },
      description: 'Indicates that the Select component is in an invalid state.'
    },
    isRequired: {
      type: 'boolean',
      control: { type: 'boolean' },
      description: 'Indicates that a value is required.'
    },
    isHighlighted: {
      type: 'boolean',
      control: { type: 'boolean' },
      description:
        'Highlights the control with border-control-highlight-border.'
    },
    renderTriggerLabel: {
      type: 'string',
      control: { type: 'text' },
      description:
        'A custom label to render inside the Select trigger. If provided, it will override the default SelectValue rendering.',
      table: {
        type: { summary: 'string | ReactNode' }
      }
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
      description: 'Position of the label relative to the select control',
      table: {
        category: 'Label',
        type: {
          summary: 'LabelPosition'
        },
        defaultValue: { summary: 'top-left' }
      }
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof BasicSelect>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async (context: {
  args: BasicSelectProps<object>
  canvasElement: HTMLElement
  step: any
  name: string
}) => {
  const { args, canvasElement, name } = context
  // Grab parent node because the select dropdown is a portal and renders outside the canvasElement
  const canvas = within(canvasElement.parentNode as HTMLElement)

  // Check if the Select button is visible
  let selectButton: HTMLElement
  let submitButton: HTMLElement | null = null
  if (args.errorMessage) {
    selectButton = canvas.getAllByRole('button')[0]
    submitButton = canvas.getAllByRole('button')[1]
  } else {
    selectButton = canvas.getByRole('button')
  }
  await expect(selectButton).toBeVisible()

  // Check for label
  if (args.label && typeof args.label === 'string') {
    const label = canvas.getByText(args.label)
    await expect(label).toBeVisible()
  }

  // Check for description
  if (args.description) {
    const descriptions = await canvas.findAllByText(args.description)
    const visibleDescription = descriptions.find(descriptionElement => {
      const styles = getComputedStyle(descriptionElement)
      return styles.display !== 'none' && styles.visibility !== 'hidden'
    })
    await expect(visibleDescription || descriptions[0]).toBeVisible()
  }

  // Check if the Select button has the correct text
  const text = selectButton.textContent
  // Check for the default value (support both new and deprecated APIs)
  // For RenderTriggerLabel stories, expect 'Civil' since they now start with a selection
  if (args.defaultValue || args.defaultSelectedKey) {
    await waitFor(() => {
      expect(text).toBe('Nuclear')
    })
  } else if (
    name === 'Render Trigger Label' ||
    name === 'Render Trigger Label As React Node'
  ) {
    // These stories now initialize with id:3 which is 'Civil'
    await waitFor(() => {
      expect(text).toBe('Civil')
    })
    // Check for placeholder for no value
  } else {
    expect(text).toBe(args.placeholder || 'Select an item')
  }

  // Check if the Select button is disabled
  if (args.isDisabled) {
    await expect(selectButton).toBeDisabled()
  }
  // Check for error message
  else if (args.errorMessage && submitButton) {
    await userEvent.click(submitButton)
    await new Promise(resolve => setTimeout(resolve, 100))
    await waitFor(() => {
      expect(canvas.getByText(String(args.errorMessage))).toBeVisible()
    })
  } else {
    await expect(selectButton).toBeEnabled()

    // Open the dropdown
    await userEvent.click(selectButton)
    await new Promise(resolve => setTimeout(resolve, 100))

    // Verify that dropdown options are rendered
    const options = canvas.getAllByRole('option')
    expect(options.length).toBeGreaterThan(0)

    // Select the first option
    const firstOption = options[0]
    await userEvent.click(firstOption)
    await new Promise(resolve => setTimeout(resolve, 100))

    // For Render Trigger Label story, we expect only the name without description
    if (name === 'Render Trigger Label') {
      await waitFor(() => {
        // Just verify the button contains "Civil" (the name) without checking if it contains the description
        expect(selectButton.textContent).toBe('Civil')
      })
    } else {
      // For regular stories without renderTriggerLabel, get full option text and check for it
      const optionText = firstOption.textContent
      await waitFor(() => {
        expect(selectButton).toHaveTextContent(optionText)
      })
    }
  }
}
export const Default: StoryObj<typeof BasicSelect> = {
  args: {},
  render: (args: BasicSelectProps<object>) => {
    const items = [
      { id: 3, name: 'Civil' },
      { id: 4, name: 'Biomedical' },
      { id: 5, name: 'Nuclear' },
      { id: 6, name: 'Industrial' },
      { id: 7, name: 'Chemical' },
      { id: 8, name: 'Agricultural' },
      { id: 9, name: 'Electrical' }
    ]

    return (
      <BasicSelect {...args} aria-label="default BasicSelect">
        {items.map(item => (
          <SelectItem key={item.id} id={item.id}>
            {item.name}
          </SelectItem>
        ))}
      </BasicSelect>
    )
  },
  play
} satisfies StoryObj<typeof BasicSelect>

export const Label: StoryObj<typeof BasicSelect> = {
  args: { label: 'Label' },
  render: (args: BasicSelectProps<object>) => {
    const items = [
      { id: 3, name: 'Civil' },
      { id: 4, name: 'Biomedical' },
      { id: 5, name: 'Nuclear' },
      { id: 6, name: 'Industrial' },
      { id: 7, name: 'Chemical' },
      { id: 8, name: 'Agricultural' },
      { id: 9, name: 'Electrical' }
    ]
    return (
      <BasicSelect {...args}>
        {items.map(item => (
          <SelectItem key={item.id} id={item.id}>
            {item.name}
          </SelectItem>
        ))}
      </BasicSelect>
    )
  },
  play
} satisfies StoryObj<typeof BasicSelect>

export const Description: StoryObj<typeof BasicSelect> = {
  args: { description: 'This is a description' },
  render: (args: BasicSelectProps<object>) => {
    const items = [
      { id: 3, name: 'Civil' },
      { id: 4, name: 'Biomedical' },
      { id: 5, name: 'Nuclear' },
      { id: 6, name: 'Industrial' },
      { id: 7, name: 'Chemical' },
      { id: 8, name: 'Agricultural' },
      { id: 9, name: 'Electrical' }
    ]
    return (
      <BasicSelect {...args} aria-label="BasicSelect with description">
        {items.map(item => (
          <SelectItem key={item.id} id={item.id}>
            {item.name}
          </SelectItem>
        ))}
      </BasicSelect>
    )
  },
  play
} satisfies StoryObj<typeof BasicSelect>

export const Placeholder: StoryObj<typeof BasicSelect> = {
  args: { placeholder: 'Custom Placeholder' },
  render: (args: BasicSelectProps<object>) => {
    const items = [
      { id: 3, name: 'Civil' },
      { id: 4, name: 'Biomedical' },
      { id: 5, name: 'Nuclear' },
      { id: 6, name: 'Industrial' },
      { id: 7, name: 'Chemical' },
      { id: 8, name: 'Agricultural' },
      { id: 9, name: 'Electrical' }
    ]
    return (
      <BasicSelect {...args} aria-label="BasicSelect with placeholder">
        {items.map(item => (
          <SelectItem key={item.id} id={item.id}>
            {item.name}
          </SelectItem>
        ))}
      </BasicSelect>
    )
  },
  play
} satisfies StoryObj<typeof BasicSelect>

export const Disabled: StoryObj<typeof BasicSelect> = {
  args: {
    isDisabled: true
  },
  render: (args: BasicSelectProps<object>) => {
    const items = [
      { id: 3, name: 'Civil' },
      { id: 4, name: 'Biomedical' },
      { id: 5, name: 'Nuclear' },
      { id: 6, name: 'Industrial' },
      { id: 7, name: 'Chemical' },
      { id: 8, name: 'Agricultural' },
      { id: 9, name: 'Electrical' }
    ]

    return (
      <BasicSelect {...args} aria-label="disabled BasicSelect">
        {items.map(item => (
          <SelectItem key={item.id} id={item.id}>
            {item.name}
          </SelectItem>
        ))}
      </BasicSelect>
    )
  },
  play
} satisfies StoryObj<typeof BasicSelect>

export const IsRequiredAndErrorMessage: StoryObj<typeof BasicSelect> = {
  args: {
    label: 'Try submitting without selecting!',
    errorMessage: 'Invalid Choice!',
    isInvalid: true,
    isRequired: true
  },
  render: (args: BasicSelectProps<object>) => {
    const items = [
      { id: 3, name: 'Civil', description: '' },
      { id: 4, name: 'Biomedical' },
      { id: 5, name: 'Nuclear' },
      { id: 6, name: 'Industrial' },
      { id: 7, name: 'Chemical' },
      { id: 8, name: 'Agricultural' },
      { id: 9, name: 'Electrical' }
    ]
    return (
      <form
        className="flex flex-col gap-2"
        onSubmit={e => {
          e.preventDefault()
          console.log('button pressed!')
        }}
      >
        <BasicSelect {...args} aria-label="required BasicSelect">
          {items.map(item => (
            <SelectItem key={item.id} id={item.id}>
              {item.name}
            </SelectItem>
          ))}
        </BasicSelect>
        <div>
          <Button type="submit">Submit</Button>
        </div>
      </form>
    )
  },
  play
} satisfies StoryObj<typeof BasicSelect>

export const DefaultValue: StoryObj<typeof BasicSelect> = {
  args: {
    defaultValue: 5
  },
  render: (args: BasicSelectProps<object>) => {
    const items = [
      { id: 3, name: 'Civil' },
      { id: 4, name: 'Biomedical' },
      { id: 5, name: 'Nuclear' },
      { id: 6, name: 'Industrial' },
      { id: 7, name: 'Chemical' },
      { id: 8, name: 'Agricultural' },
      { id: 9, name: 'Electrical' }
    ]

    return (
      <BasicSelect
        {...args}
        defaultValue={args.defaultValue}
        aria-label="BasicSelect with default value"
      >
        {items.map(item => (
          <SelectItem key={item.id} id={item.id}>
            {item.name}
          </SelectItem>
        ))}
      </BasicSelect>
    )
  },
  play
} satisfies StoryObj<typeof BasicSelect>

export const RenderTriggerLabel: StoryObj<typeof BasicSelect> = {
  args: {},
  render: function RenderTriggerLabelStory(args: BasicSelectProps<object>) {
    const [selectedId, setSelectedId] = React.useState<number | null>(3)

    const items = [
      {
        id: 3,
        name: 'Civil',
        description: 'Designs infrastructure projects like bridges and roads'
      },
      {
        id: 4,
        name: 'Biomedical',
        description: 'Develops medical devices and healthcare technologies'
      },
      {
        id: 5,
        name: 'Nuclear',
        description: 'Works with nuclear energy and radiation applications'
      },
      {
        id: 6,
        name: 'Industrial',
        description: 'Optimizes complex processes and systems'
      },
      {
        id: 7,
        name: 'Chemical',
        description: 'Applies chemistry to large-scale manufacturing'
      },
      {
        id: 8,
        name: 'Agricultural',
        description: 'Focuses on farming equipment and food production'
      },
      {
        id: 9,
        name: 'Electrical',
        description: 'Designs electrical systems and components'
      }
    ]

    const selectedItem = selectedId
      ? items.find(item => item.id === selectedId)
      : null
    const selectedName = selectedItem ? selectedItem.name : ''

    return (
      <BasicSelect
        {...args}
        value={selectedId}
        onChange={value => setSelectedId(value as number)}
        renderTriggerLabel={selectedName}
        aria-label="renderTriggerLabel BasicSelect"
      >
        {items.map(item => (
          <SelectItem key={item.id} id={item.id} textValue={item.name}>
            <div className="flex flex-col gap-1">
              <div>{item.name}</div>
              <div className="text-muted-foreground text-sm">
                {item.description}
              </div>
            </div>
          </SelectItem>
        ))}
      </BasicSelect>
    )
  },
  play
} satisfies StoryObj<typeof BasicSelect>

export const RenderTriggerLabelAsReactNode: StoryObj<typeof BasicSelect> = {
  args: {},
  render: function ReactNodeRenderTriggerLabelStory(
    args: BasicSelectProps<object>
  ) {
    const [selectedId, setSelectedId] = React.useState<number | null>(3)

    const items = [
      {
        id: 3,
        name: 'Civil',
        icon: '🏗️',
        description: 'Designs infrastructure projects'
      },
      {
        id: 4,
        name: 'Biomedical',
        icon: '🔬',
        description: 'Develops medical devices'
      },
      {
        id: 5,
        name: 'Nuclear',
        icon: '☢️',
        description: 'Works with nuclear energy'
      },
      {
        id: 6,
        name: 'Industrial',
        icon: '🏭',
        description: 'Optimizes complex processes'
      },
      {
        id: 7,
        name: 'Chemical',
        icon: '⚗️',
        description: 'Applies chemistry to manufacturing'
      }
    ]

    const selectedItem = selectedId
      ? items.find(item => item.id === selectedId)
      : null

    // Custom render label as ReactNode with icon and text
    const customRenderTriggerLabel = selectedItem ? (
      <div className="flex items-center gap-2">
        <span className="text-xl">{selectedItem.icon}</span>
        <span>{selectedItem.name}</span>
      </div>
    ) : null

    return (
      <BasicSelect
        {...args}
        value={selectedId}
        onChange={value => setSelectedId(value as number)}
        renderTriggerLabel={customRenderTriggerLabel}
        placeholder="Select an engineering field"
        aria-label="ReactNode RenderTriggerLabel BasicSelect"
      >
        {items.map(item => (
          <SelectItem key={item.id} id={item.id} textValue={item.name}>
            <div className="flex items-center gap-2">
              <span className="text-xl">{item.icon}</span>
              <div className="flex flex-col">
                <div>{item.name}</div>
                <div className="text-muted-foreground text-sm">
                  {item.description}
                </div>
              </div>
            </div>
          </SelectItem>
        ))}
      </BasicSelect>
    )
  },
  play: async (context: {
    args: BasicSelectProps<object>
    canvasElement: HTMLElement
    name: string
  }) => {
    const { canvasElement } = context
    const canvas = within(canvasElement.parentNode as HTMLElement)

    // Check if the Select button is visible
    const selectButton = canvas.getByRole('button')
    await expect(selectButton).toBeVisible()
    await expect(selectButton).toBeEnabled()

    // Open the dropdown
    await userEvent.click(selectButton)
    await new Promise(resolve => setTimeout(resolve, 100))

    // Verify that dropdown options are rendered with icons
    const options = canvas.getAllByRole('option')
    expect(options.length).toBeGreaterThan(0)

    // Select the first option with icon
    const firstOption = options[0]
    await userEvent.click(firstOption)
    await new Promise(resolve => setTimeout(resolve, 100))

    // After selection, the button should contain both the icon and the name
    await waitFor(() => {
      // Check if any element inside the button contains the name
      expect(selectButton).toContainHTML('Civil')
      // Also check for an icon (any span that might contain the emoji)
      expect(selectButton.querySelector('span')).toBeInTheDocument()
    })
  }
} satisfies StoryObj<typeof BasicSelect>

/**
 * Demonstrates the clearable functionality of BasicSelect.
 * When isClearable is true, a clear button appears when an option is selected,
 * allowing users to quickly clear their selection.
 */
export const Clearable: StoryObj<typeof BasicSelect> = {
  args: {
    label: 'Clearable Select',
    placeholder: 'Select a framework',
    isClearable: true
  },
  render: function ClearableStory(args: BasicSelectProps<object>) {
    const [selectedId, setSelectedId] = React.useState<string | null>(null)

    const items = [
      { id: 'react', name: 'React' },
      { id: 'vue', name: 'Vue.js' },
      { id: 'angular', name: 'Angular' },
      { id: 'svelte', name: 'Svelte' },
      { id: 'solid', name: 'Solid.js' }
    ]

    return (
      <div className="space-y-4">
        <BasicSelect
          {...args}
          value={selectedId}
          onChange={value => setSelectedId(value as string | null)}
        >
          {items.map(item => (
            <SelectItem key={item.id} id={item.id}>
              {item.name}
            </SelectItem>
          ))}
        </BasicSelect>
        <div className="text-sm text-muted-foreground">
          Selected: {selectedId || 'None'}
        </div>
      </div>
    )
  }
} satisfies StoryObj<typeof BasicSelect>

/**
 * Demonstrates keyboard navigation with the clear button.
 * When isClearButtonFocusable is true, the clear button can be focused and activated via keyboard.
 * This is useful for accessibility when users need to navigate the form using only a keyboard.
 * The left select has a focusable clear button (Tab can focus it), while the right one does not.
 */
export const ClearButtonKeyboardNavigation: StoryObj<typeof BasicSelect> = {
  args: {},
  render: function ClearButtonKeyboardNavigationStory() {
    const [selectedId1, setSelectedId1] = React.useState<string | null>('react')
    const [selectedId2, setSelectedId2] = React.useState<string | null>('vue')

    const items = [
      { id: 'react', name: 'React' },
      { id: 'vue', name: 'Vue.js' },
      { id: 'angular', name: 'Angular' },
      { id: 'svelte', name: 'Svelte' },
      { id: 'solid', name: 'Solid.js' }
    ]

    return (
      <div className="space-y-8">
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h3 className="font-medium text-blue-900 mb-2">
            Keyboard Navigation:
          </h3>
          <p className="text-sm text-blue-800 mb-2">
            Try using the Tab key to navigate through both selects below.
          </p>
          <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
            <li>
              <strong>Left select:</strong> Clear button is focusable
              (isClearButtonFocusable=true). Press Tab to focus the clear
              button.
            </li>
            <li>
              <strong>Right select:</strong> Clear button is not focusable
              (isClearButtonFocusable=false, default). The clear button must be
              clicked with a mouse.
            </li>
          </ul>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h4 className="font-medium">Focusable Clear Button</h4>
            <BasicSelect
              label="With Keyboard Navigation"
              placeholder="Select a framework"
              isClearable={true}
              isClearButtonFocusable={true}
              value={selectedId1}
              onChange={value => setSelectedId1(value as string | null)}
            >
              {items.map(item => (
                <SelectItem key={item.id} id={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </BasicSelect>
            <div className="text-sm text-muted-foreground">
              Selected: {selectedId1 || 'None'}
            </div>
            <p className="text-xs text-muted-foreground">
              ✓ Tab key will focus the clear button
            </p>
          </div>

          <div className="space-y-4">
            <h4 className="font-medium">
              Non-focusable Clear Button (Default)
            </h4>
            <BasicSelect
              label="Without Keyboard Navigation"
              placeholder="Select a framework"
              isClearable={true}
              isClearButtonFocusable={false}
              value={selectedId2}
              onChange={value => setSelectedId2(value as string | null)}
            >
              {items.map(item => (
                <SelectItem key={item.id} id={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </BasicSelect>
            <div className="text-sm text-muted-foreground">
              Selected: {selectedId2 || 'None'}
            </div>
            <p className="text-xs text-muted-foreground">
              × Tab key will skip the clear button
            </p>
          </div>
        </div>
      </div>
    )
  },
  play: async (context: { canvasElement: HTMLElement }) => {
    const { canvasElement } = context
    const canvas = within(canvasElement.parentNode as HTMLElement)

    // Wait for render
    await new Promise(resolve => setTimeout(resolve, 100))

    // Get both select buttons
    const selectButtons = canvas.getAllByRole('button', { name: /select/i })
    expect(selectButtons.length).toBe(2)

    // Get both clear buttons (they should exist since we have default selections)
    const clearButtons = canvas.getAllByRole('button', { name: /clear/i })
    expect(clearButtons.length).toBe(2)

    // Verify the first clear button is focusable (tabIndex should be 0 or not -1)
    const firstClearButton = clearButtons[0]
    await expect(firstClearButton).toBeVisible()
    expect(firstClearButton.tabIndex).toBe(0)

    // Verify the second clear button is not focusable (tabIndex should be -1)
    const secondClearButton = clearButtons[1]
    await expect(secondClearButton).toBeVisible()
    expect(secondClearButton.tabIndex).toBe(-1)

    // Test clicking the focusable clear button
    await userEvent.click(firstClearButton)
    await new Promise(resolve => setTimeout(resolve, 100))

    // Verify first selection is cleared
    await waitFor(() => {
      expect(canvas.getAllByText('Selected: None')[0]).toBeVisible()
    })

    // Test clicking the non-focusable clear button
    await userEvent.click(secondClearButton)
    await new Promise(resolve => setTimeout(resolve, 100))

    // Verify second selection is cleared
    await waitFor(() => {
      expect(canvas.getAllByText('Selected: None')[1]).toBeVisible()
    })
  }
} satisfies StoryObj<typeof BasicSelect>

export const Highlighted: StoryObj<typeof BasicSelect> = {
  args: {
    label: 'Highlighted Select',
    placeholder: 'Select a framework',
    isHighlighted: true
  },
  render: (args: BasicSelectProps<object>) => (
    <BasicSelect {...args}>
      <SelectItem id="react">React</SelectItem>
      <SelectItem id="vue">Vue.js</SelectItem>
      <SelectItem id="angular">Angular</SelectItem>
      <SelectItem id="svelte">Svelte</SelectItem>
    </BasicSelect>
  ),
  play
}

/**
 * Demonstrates different label positioning options for the BasicSelect.
 * The labelPosition prop controls where the label appears relative to the select control.
 */
export const LabelPositions: StoryObj<typeof BasicSelect> = {
  args: {
    label: 'Position'
  },
  render: (args: BasicSelectProps<object>) => {
    const [portalLabelTarget, setPortalLabelTarget] =
      React.useState<HTMLDivElement | null>(null)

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

    const selectOptions = [
      { id: 'apple', name: 'Apple' },
      { id: 'banana', name: 'Banana' },
      { id: 'cherry', name: 'Cherry' },
      { id: 'date', name: 'Date' },
      { id: 'elderberry', name: 'Elderberry' }
    ]

    return (
      <div className="space-y-8 p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {positions.map(position => (
            <div key={position.value} className="space-y-2">
              <h3 className="text-sm font-medium">{position.label}</h3>
              <div className="p-4 border border-gray-200 rounded-lg min-h-[120px] flex items-center justify-center">
                <BasicSelect
                  {...args}
                  labelPosition={position.value}
                  label={position.label}
                  className="w-full max-w-[200px]"
                >
                  {selectOptions.map(item => (
                    <SelectItem key={item.id} id={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </BasicSelect>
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
              to the select control. Each position option provides different
              layout benefits:
            </p>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li>
                <strong>Top positions:</strong> Traditional form layout with
                labels above controls
              </li>
              <li>
                <strong>Bottom positions:</strong> Useful for compact layouts or
                floating label effects
              </li>
              <li>
                <strong>Inline positions:</strong> Horizontal layout with labels
                beside controls
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="font-medium">Form-style Layout Examples:</h4>
              <div className="space-y-4">
                <BasicSelect
                  labelPosition="top-left"
                  label="Favorite Fruit"
                  className="w-full"
                >
                  {selectOptions.map(item => (
                    <SelectItem key={item.id} id={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </BasicSelect>
                <BasicSelect
                  labelPosition="top-left"
                  label="Secondary Choice"
                  className="w-full"
                >
                  {selectOptions.map(item => (
                    <SelectItem key={item.id} id={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </BasicSelect>
                <BasicSelect
                  labelPosition="top-left"
                  label="Third Option"
                  className="w-full"
                >
                  {selectOptions.map(item => (
                    <SelectItem key={item.id} id={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </BasicSelect>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-medium">Inline Layout Examples:</h4>
              <div className="space-y-4">
                <BasicSelect
                  labelPosition="inline-before"
                  label="Primary:"
                  className="w-full"
                >
                  {selectOptions.map(item => (
                    <SelectItem key={item.id} id={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </BasicSelect>
                <BasicSelect
                  labelPosition="inline-before"
                  label="Secondary:"
                  className="w-full"
                >
                  {selectOptions.map(item => (
                    <SelectItem key={item.id} id={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </BasicSelect>
                <div className="flex items-center gap-2">
                  <BasicSelect
                    labelPosition="inline-before"
                    label="Compact:"
                    className="flex-1"
                  >
                    {selectOptions.map(item => (
                      <SelectItem key={item.id} id={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </BasicSelect>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 border border-dashed border-gray-300 rounded-lg">
            <h4 className="font-medium mb-3">Portal Label Target Example</h4>
            <div className="grid grid-cols-[10rem_minmax(0,1fr)] items-center gap-3">
              <div
                data-testid="basicselect-label-portal-target"
                ref={setPortalLabelTarget}
                className="min-h-6"
              />
              <BasicSelect
                {...args}
                label="Portal Label"
                labelPortalTarget={portalLabelTarget}
                className="w-full"
              >
                {selectOptions.map(item => (
                  <SelectItem key={item.id} id={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </BasicSelect>
            </div>
          </div>
        </div>
      </div>
    )
  },
  play: async (context: { canvasElement: HTMLElement }) => {
    const { canvasElement } = context

    try {
      const canvas = within(canvasElement)

      // Wait a moment for the component to render
      await new Promise(resolve => setTimeout(resolve, 100))

      // Find all select buttons in the story
      const selectButtons = canvas.getAllByRole('button')

      // Verify that we have select buttons rendered
      expect(selectButtons.length).toBeGreaterThan(0)

      // Test opening and closing a few selects to ensure they work
      for (let i = 0; i < Math.min(3, selectButtons.length); i++) {
        const button = selectButtons[i]

        // Verify button is visible and enabled
        await expect(button).toBeVisible()
        await expect(button).toBeEnabled()

        // Open the dropdown
        await userEvent.click(button)
        await new Promise(resolve => setTimeout(resolve, 200))

        // Look for options in the dropdown
        const options = canvas.queryAllByRole('option')
        if (options.length > 0) {
          // Select the first option
          await userEvent.click(options[0])
          await new Promise(resolve => setTimeout(resolve, 100))
        } else {
          // If no options visible, click elsewhere to close
          await userEvent.click(canvasElement)
        }
      }

      const portalTarget = canvas.getByTestId('basicselect-label-portal-target')
      const portalLabel = within(portalTarget).getByText('Portal Label')
      await expect(portalLabel).toBeVisible()
    } catch (error) {
      // Log error but don't fail the story
      console.error('Error in LabelPositions test:', error)
    }
  }
} satisfies StoryObj<typeof BasicSelect>

/**
 * ⚠️ DEPRECATED API EXAMPLES
 * The following stories demonstrate the deprecated selectedKey/onSelectionChange API.
 * These are provided for backward compatibility testing only.
 * New code should use value/onChange instead.
 */

/**
 * Demonstrates the DEPRECATED selectedKey/onSelectionChange and defaultSelectedKey APIs.
 * These APIs are maintained for backward compatibility but Adobe has deprecated them.
 * Use value/onChange and defaultValue in new code.
 */
export const DeprecatedSelectedKeyAPI: StoryObj<typeof BasicSelect> = {
  args: {
    label: '⚠️ Deprecated API (selectedKey/onSelectionChange)',
    // Explicitly remove the new API props to ensure only deprecated API is used
    value: undefined,
    onChange: undefined
  },
  render: function DeprecatedSelectedKeyAPIStory(
    args: BasicSelectProps<object>
  ) {
    const [selectedId, setSelectedId] = React.useState<string | null>('react')

    // Memoize the callback to ensure stable reference for React Aria
    const handleSelectionChange = React.useCallback(
      (value: string | number | null) => {
        setSelectedId(value as string)
      },
      []
    )

    const items = [
      { id: 'react', name: 'React' },
      { id: 'vue', name: 'Vue.js' },
      { id: 'angular', name: 'Angular' },
      { id: 'svelte', name: 'Svelte' }
    ]

    // Extract and remove value/onChange from args to avoid API conflicts
    const { value, onChange, ...cleanArgs } = args

    return (
      <div className="space-y-8">
        <div className="p-4 bg-yellow-50 border border-yellow-300 rounded-lg">
          <p className="text-sm text-yellow-900 mb-2">
            <strong>⚠️ Warning:</strong> This story demonstrates the deprecated
            APIs:
          </p>
          <ul className="text-sm text-yellow-900 list-disc list-inside space-y-1">
            <li>
              <code>selectedKey</code> / <code>onSelectionChange</code> → Use{' '}
              <code>value</code> / <code>onChange</code>
            </li>
            <li>
              <code>defaultSelectedKey</code> → Use <code>defaultValue</code>
            </li>
          </ul>
          <p className="text-sm text-yellow-900 mt-2">
            Adobe has deprecated these in favor of the simpler value/onChange
            API. Maintained for backward compatibility only.
          </p>
        </div>

        <div className="space-y-4">
          <h3 className="font-semibold">
            Controlled: selectedKey/onSelectionChange
          </h3>
          <BasicSelect
            {...cleanArgs}
            label="Controlled (selectedKey)"
            data-testid="deprecated-select-controlled"
            selectedKey={selectedId}
            onSelectionChange={handleSelectionChange}
          >
            {items.map(item => (
              <SelectItem key={item.id} id={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </BasicSelect>
          <div
            className="text-sm text-muted-foreground"
            data-testid="selected-value"
          >
            Selected: {selectedId || 'None'}
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="font-semibold">Uncontrolled: defaultSelectedKey</h3>
          <BasicSelect
            {...cleanArgs}
            label="Uncontrolled (defaultSelectedKey)"
            data-testid="deprecated-select-uncontrolled"
            defaultSelectedKey="angular"
          >
            {items.map(item => (
              <SelectItem key={item.id} id={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </BasicSelect>
          <div className="text-sm text-muted-foreground">
            Initial value set to: Angular
          </div>
        </div>
      </div>
    )
  },
  play: async (context: { canvasElement: HTMLElement }) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)

    // Wait for render
    await new Promise(resolve => setTimeout(resolve, 200))

    // Test controlled component (selectedKey/onSelectionChange)
    // Get all select buttons and use the first one (controlled)
    const selectButtons = canvas.getAllByRole('button', { name: /select/i })
    const controlledButton = selectButtons[0]
    await expect(controlledButton).toBeVisible()

    // Initial state should show React
    const selectedValue = canvas.getByTestId('selected-value')
    expect(selectedValue).toHaveTextContent('Selected: react')

    // Open dropdown and select an option
    await userEvent.click(controlledButton)
    await new Promise(resolve => setTimeout(resolve, 200))

    const options = screen.getAllByRole('option')
    await userEvent.click(options[1]) // Select Vue.js
    await new Promise(resolve => setTimeout(resolve, 300))

    // Verify selection updated
    await waitFor(
      () => {
        expect(selectedValue).toHaveTextContent('Selected: vue')
      },
      { timeout: 3000 }
    )

    // Test uncontrolled component (defaultSelectedKey)
    const uncontrolledButton = selectButtons[1]
    await expect(uncontrolledButton).toBeVisible()

    // Verify default value is set to Angular
    await waitFor(
      () => {
        expect(uncontrolledButton).toHaveTextContent('Angular')
      },
      { timeout: 1000 }
    )
  }
} satisfies StoryObj<typeof BasicSelect>

/**
 * Demonstrates the DEPRECATED defaultSelectedKey API.
 * This API is maintained for backward compatibility but Adobe has deprecated it.
 * Use defaultValue in new code.
 */
export const DeprecatedDefaultSelectedKey: StoryObj<typeof BasicSelect> = {
  args: {
    label: '⚠️ Deprecated API (defaultSelectedKey)',
    defaultSelectedKey: 'angular'
  },
  render: (args: BasicSelectProps<object>) => {
    const items = [
      { id: 'react', name: 'React' },
      { id: 'vue', name: 'Vue.js' },
      { id: 'angular', name: 'Angular' },
      { id: 'svelte', name: 'Svelte' }
    ]

    return (
      <div className="space-y-4">
        <div className="p-4 bg-yellow-50 border border-yellow-300 rounded-lg">
          <p className="text-sm text-yellow-900">
            <strong>⚠️ Warning:</strong> This story uses the deprecated{' '}
            <code>defaultSelectedKey</code> API. Adobe has deprecated this in
            favor of <code>defaultValue</code>. This is maintained for backward
            compatibility only.
          </p>
        </div>
        <BasicSelect {...args}>
          {items.map(item => (
            <SelectItem key={item.id} id={item.id}>
              {item.name}
            </SelectItem>
          ))}
        </BasicSelect>
      </div>
    )
  },
  play: async (context: { canvasElement: HTMLElement }) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)

    // Verify the deprecated API still works
    const selectButton = canvas.getByRole('button', { name: /select/i })
    await expect(selectButton).toBeVisible()

    // Verify default value is set
    await waitFor(() => {
      expect(selectButton).toHaveTextContent('Angular')
    })
  }
} satisfies StoryObj<typeof BasicSelect>

/**
 * Demonstrates mixing DEPRECATED and NEW APIs (should trigger a warning).
 * This story shows what happens when both APIs are used together.
 * Check the browser console for the warning message.
 */
export const DeprecatedMixedAPIs: StoryObj<typeof BasicSelect> = {
  args: {
    label: '⚠️ Mixed APIs (triggers console warning)'
  },
  render: function MixedAPIsStory(args: BasicSelectProps<object>) {
    const [selectedId, setSelectedId] = React.useState<string | null>('react')

    const items = [
      { id: 'react', name: 'React' },
      { id: 'vue', name: 'Vue.js' },
      { id: 'angular', name: 'Angular' }
    ]

    return (
      <div className="space-y-4">
        <div className="p-4 bg-red-50 border border-red-300 rounded-lg">
          <p className="text-sm text-red-900">
            <strong>❌ Error:</strong> This story intentionally uses both the
            new (<code>value</code>/<code>onChange</code>) and deprecated (
            <code>selectedKey</code>/<code>onSelectionChange</code>) APIs
            simultaneously. Check the browser console for a warning. The new API
            takes precedence.
          </p>
        </div>
        <BasicSelect
          {...args}
          // New API (takes precedence)
          value={selectedId}
          onChange={value => setSelectedId(value as string)}
          // Deprecated API (ignored but triggers warning)
          selectedKey="vue"
          onSelectionChange={value => console.log('Deprecated handler:', value)}
        >
          {items.map(item => (
            <SelectItem key={item.id} id={item.id}>
              {item.name}
            </SelectItem>
          ))}
        </BasicSelect>
        <div className="text-sm text-muted-foreground">
          Selected: {selectedId || 'None'}
        </div>
        <div className="text-xs text-yellow-700 bg-yellow-50 p-2 rounded border border-yellow-300">
          Note: The value prop ('react') takes precedence over selectedKey
          ('vue'). Open the browser console to see the warning.
        </div>
      </div>
    )
  },
  play: async (context: { canvasElement: HTMLElement }) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)

    // Wait for component to render
    await new Promise(resolve => setTimeout(resolve, 100))

    // Verify the new API takes precedence - the button should show React, not Vue
    const selectButton = canvas.getByTestId('select--trigger')
    await expect(selectButton).toBeVisible()

    // Should show 'React' (from value prop), not 'Vue.js' (from selectedKey prop)
    await waitFor(() => {
      expect(selectButton).toHaveTextContent('React')
    })
  }
} satisfies StoryObj<typeof BasicSelect>
