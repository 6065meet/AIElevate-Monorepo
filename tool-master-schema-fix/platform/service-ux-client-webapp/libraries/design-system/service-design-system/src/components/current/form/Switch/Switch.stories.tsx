import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Switch, type SwitchProps } from './Switch'
import './Switch.stories.css'

export default {
  //title: 'Design System/Switch',
  component: Switch,
  argTypes: {
    label: {
      control: { type: 'text' },
      description: 'Label for the switch, takes in a string or React node.'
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
      description: 'Position of the label relative to the switch control.'
    },
    size: {
      control: { type: 'select' },
      options: ['sm', 'md', 'lg'],
      description:
        'Size of the switch control (affects both switch and label sizing).'
    },
    isSelected: {
      type: 'boolean',
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Initial state of the switch.'
    },
    isDisabled: {
      type: 'boolean',
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Disables the switch.'
    },
    isReadOnly: {
      type: 'boolean',
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Makes the switch read-only.'
    },
    onChange: {
      action: 'changed',
      description: 'Event handler for when the switch is toggled.',
      table: {
        category: 'Events'
      }
    },
    className: {
      control: { type: 'text' },
      description: 'Custom CSS classes for the switch.'
    },
    description: {
      control: { type: 'text' },
      description: 'Helper text displayed below the switch.'
    },
    errorMessage: {
      control: { type: 'text' },
      description: 'Error message displayed when the switch is invalid.'
    },
    isInvalid: {
      type: 'boolean',
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Shows the switch in an error state.'
    },
    isHighlighted: {
      type: 'boolean',
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Highlights the switch with special border styling.'
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof Switch>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: SwitchProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  // Find the Switch output element
  const Switch = canvas.getByRole('switch')
  await expect(Switch).toBeVisible()

  // Check if the label is rendered
  if (args.label) {
    if (typeof args.label === 'string') {
      // If the label is a string, check for text
      const label = canvas.getByText(args.label)
      await expect(label).toBeVisible()
    } else {
      // If the label is a ReactNode, query its rendered structure
      const labelContainer = canvas.getByTestId('switch--label')
      await expect(labelContainer).toBeVisible()
    }
  }

  if (args.isDisabled) {
    await expect(Switch).toBeDisabled()
  } else {
    // Simulate user interaction to toggle the switch
    const switchElement = Switch as HTMLInputElement
    const initialState = switchElement.checked
    await userEvent.click(Switch)
    await waitFor(() => {
      const updatedState = switchElement.checked
      if (args.isReadOnly) expect(updatedState).toBe(initialState)
      else expect(updatedState).toBe(!initialState)
    })
  }
}
export const Default: StoryObj<typeof Switch> = {
  args: {},
  play
} satisfies StoryObj<typeof Switch>

export const WithLabel: StoryObj<typeof Switch> = {
  args: { label: 'Enable notifications', labelPosition: 'inline-after' },
  play
} satisfies StoryObj<typeof Switch>

export const LabelBefore: StoryObj<typeof Switch> = {
  args: { label: 'Label before', labelPosition: 'inline-before' },
  play
} satisfies StoryObj<typeof Switch>

export const Sizes: StoryObj<typeof Switch> = {
  render: args => (
    <div className="space-y-4">
      <Switch
        {...args}
        size="sm"
        label="Small switch"
        labelPosition="inline-after"
      />
      <Switch
        {...args}
        size="md"
        label="Medium switch"
        labelPosition="inline-after"
      />
      <Switch
        {...args}
        size="lg"
        label="Large switch"
        labelPosition="inline-after"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const switches = canvas.getAllByRole('switch')
    await expect(switches).toHaveLength(3)
    for (const switchEl of switches) {
      await expect(switchEl).toBeVisible()
    }
  }
} satisfies StoryObj<typeof Switch>

export const Disabled: StoryObj<typeof Switch> = {
  args: { isDisabled: true, label: 'Disabled switch' },
  play
} satisfies StoryObj<typeof Switch>

export const ReadOnly: StoryObj<typeof Switch> = {
  args: { isReadOnly: true, isSelected: true, label: 'Read-only switch' },
  play
} satisfies StoryObj<typeof Switch>

export const CustomLabel: StoryObj<typeof Switch> = {
  args: {
    label: (
      <div data-testid="switch--label" className="text-[#f08f19] underline">
        Custom Label
      </div>
    ),
    labelPosition: 'inline-after'
  },
  play
} satisfies StoryObj<typeof Switch>

export const CustomSelectedColor: StoryObj<typeof Switch> = {
  args: { label: 'Custom color switch' },
  render: args => {
    const cssString = `
    <style>
      .custom-red-switch { --switch-selected: 0 100% 50%; }
    </style>
  `
    return (
      <div className="custom-red-switch">
        <pre>
          <code>{cssString}</code>
        </pre>
        <Switch {...args} />
      </div>
    )
  },
  play
} satisfies StoryObj<typeof Switch>

export const WithDescription: StoryObj<typeof Switch> = {
  args: {
    label: 'Enable notifications',
    description: 'Receive email updates and system alerts'
  },
  play
} satisfies StoryObj<typeof Switch>

export const Invalid: StoryObj<typeof Switch> = {
  args: {
    label: 'Accept terms',
    isInvalid: true,
    errorMessage: 'You must accept the terms and conditions to continue'
  },
  play
} satisfies StoryObj<typeof Switch>

export const Highlighted: StoryObj<typeof Switch> = {
  args: {
    label: 'Featured setting',
    isHighlighted: true,
    description: 'This is an important setting that requires your attention'
  },
  play
} satisfies StoryObj<typeof Switch>

export const FormField: StoryObj<typeof Switch> = {
  args: {
    label: 'Marketing emails',
    description: 'Receive promotional content and product updates',
    errorMessage: 'Please select your email preferences',
    isInvalid: false,
    isHighlighted: false
  },
  play
} satisfies StoryObj<typeof Switch>

export const LabelPositions: StoryObj<typeof Switch> = {
  render: args => {
    const [portalLabelTarget, setPortalLabelTarget] =
      useState<HTMLDivElement | null>(null)

    return (
      <div className="space-y-8 p-4">
        <div>
          <h3 className="text-lg font-semibold mb-4">Label Positions</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Top Positions</h4>
              <Switch {...args} label="Top Left" labelPosition="top-left" />
              <Switch {...args} label="Top Center" labelPosition="top-center" />
              <Switch {...args} label="Top Right" labelPosition="top-right" />
            </div>
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Bottom Positions</h4>
              <Switch
                {...args}
                label="Bottom Left"
                labelPosition="bottom-left"
              />
              <Switch
                {...args}
                label="Bottom Center"
                labelPosition="bottom-center"
              />
              <Switch
                {...args}
                label="Bottom Right"
                labelPosition="bottom-right"
              />
            </div>
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Inline Positions</h4>
              <Switch {...args} label="Before" labelPosition="inline-before" />
              <Switch
                {...args}
                label="After (default)"
                labelPosition="inline-after"
              />
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-dashed border-gray-300 p-3">
          <h4 className="mb-2 text-sm font-medium">
            Portal Label Target Example
          </h4>
          <div className="grid grid-cols-[10rem_minmax(0,1fr)] items-center gap-3">
            <div
              data-testid="switch-label-portal-target"
              ref={setPortalLabelTarget}
              className="min-h-6"
            />
            <Switch
              {...args}
              label="Portal Label"
              labelPortalTarget={portalLabelTarget}
            />
          </div>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const switches = canvas.getAllByRole('switch')
    await expect(switches).toHaveLength(9)
    for (const switchEl of switches) {
      await expect(switchEl).toBeVisible()
    }

    const portalTarget = canvas.getByTestId('switch-label-portal-target')
    const portalLabel = within(portalTarget).getByText('Portal Label')
    await expect(portalLabel).toBeVisible()
  }
} satisfies StoryObj<typeof Switch>
