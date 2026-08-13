import type { Meta, StoryObj } from '@storybook/react'
import { useState } from 'react'
import { expect, within } from 'storybook/test'
import { BasicCheckboxGroup } from './BasicCheckboxGroup'
import { Checkbox } from './Checkbox'

const meta: Meta<typeof BasicCheckboxGroup> = {
  title: 'Components/Form/BasicCheckboxGroup',
  component: BasicCheckboxGroup,
  parameters: {
    layout: 'padded'
  },
  argTypes: {
    labelPosition: {
      control: { type: 'select' },
      options: [
        'top-left',
        'top-center',
        'top-right',
        'inline-before',
        'inline-after'
      ]
    },
    size: {
      control: { type: 'select' },
      options: ['sm', 'md', 'lg']
    },
    isHighlighted: {
      control: { type: 'boolean' }
    },
    isDisabled: {
      control: { type: 'boolean' }
    },
    isInvalid: {
      control: { type: 'boolean' }
    }
  }
}

export default meta
type Story = StoryObj<typeof meta>

const sampleCheckboxes = (
  <>
    <Checkbox value="option1">Option 1</Checkbox>
    <Checkbox value="option2">Option 2</Checkbox>
    <Checkbox value="option3">Option 3</Checkbox>
  </>
)

export const Default: Story = {
  args: {
    label: 'Select your preferences',
    children: sampleCheckboxes
  }
}

export const WithDescription: Story = {
  args: {
    label: 'Newsletter Subscriptions',
    description: 'Choose which newsletters you would like to receive',
    children: sampleCheckboxes
  }
}

export const InvalidWithError: Story = {
  args: {
    label: 'Required Selection',
    description: 'Please select at least one option',
    isInvalid: true,
    errorMessage: 'At least one option must be selected',
    children: sampleCheckboxes
  }
}

export const Highlighted: Story = {
  args: {
    label: 'Important Settings',
    isHighlighted: true,
    children: sampleCheckboxes
  }
}

export const Disabled: Story = {
  args: {
    label: 'Disabled Options',
    description: 'These options are currently unavailable',
    isDisabled: true,
    children: sampleCheckboxes
  }
}

export const SmallSize: Story = {
  args: {
    label: 'Small Checkbox Group',
    size: 'sm',
    children: sampleCheckboxes
  }
}

export const LargeSize: Story = {
  args: {
    label: 'Large Checkbox Group',
    size: 'lg',
    children: sampleCheckboxes
  }
}

export const LabelPositions: Story = {
  render: () => {
    const [portalLabelTarget, setPortalLabelTarget] =
      useState<HTMLDivElement | null>(null)

    return (
      <div className="space-y-8">
        <div>
          <h3 className="mb-4 text-lg font-semibold">
            Label Position Examples
          </h3>

          <div className="space-y-6">
            <BasicCheckboxGroup
              label="Top Left (default)"
              labelPosition="top-left"
            >
              {sampleCheckboxes}
            </BasicCheckboxGroup>

            <BasicCheckboxGroup label="Top Center" labelPosition="top-center">
              {sampleCheckboxes}
            </BasicCheckboxGroup>

            <BasicCheckboxGroup label="Top Right" labelPosition="top-right">
              {sampleCheckboxes}
            </BasicCheckboxGroup>

            <BasicCheckboxGroup
              label="Inline Before"
              labelPosition="inline-before"
            >
              {sampleCheckboxes}
            </BasicCheckboxGroup>

            <BasicCheckboxGroup
              label="Inline After"
              labelPosition="inline-after"
            >
              {sampleCheckboxes}
            </BasicCheckboxGroup>
          </div>
        </div>

        <div className="rounded-lg border border-dashed border-gray-300 p-3">
          <h4 className="mb-2 text-sm font-medium">
            Portal Label Target Example
          </h4>
          <div className="grid grid-cols-[10rem_minmax(0,1fr)] items-start gap-3">
            <div
              data-testid="checkboxgroup-label-portal-target"
              ref={setPortalLabelTarget}
              className="min-h-6"
            />
            <BasicCheckboxGroup
              label="Portal Label"
              labelPortalTarget={portalLabelTarget}
            >
              {sampleCheckboxes}
            </BasicCheckboxGroup>
          </div>
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const portalTarget = canvas.getByTestId('checkboxgroup-label-portal-target')
    const portalLabel = within(portalTarget).getByText('Portal Label')

    await expect(portalLabel).toBeVisible()

    const checkboxGroups = canvas.getAllByRole('group')
    await expect(checkboxGroups.length).toBeGreaterThan(0)
  }
}

export const AllStates: Story = {
  render: () => (
    <div className="space-y-8">
      <div>
        <h3 className="mb-4 text-lg font-semibold">All States Showcase</h3>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <BasicCheckboxGroup
            label="Normal"
            description="Regular checkbox group"
          >
            {sampleCheckboxes}
          </BasicCheckboxGroup>

          <BasicCheckboxGroup
            label="Highlighted"
            description="Highlighted for attention"
            isHighlighted={true}
          >
            {sampleCheckboxes}
          </BasicCheckboxGroup>

          <BasicCheckboxGroup
            label="Invalid"
            description="Shows error state"
            isInvalid={true}
            errorMessage="Please select at least one option"
          >
            {sampleCheckboxes}
          </BasicCheckboxGroup>

          <BasicCheckboxGroup
            label="Disabled"
            description="All options disabled"
            isDisabled={true}
          >
            {sampleCheckboxes}
          </BasicCheckboxGroup>
        </div>
      </div>
    </div>
  )
}

export const IndividualOverrides: Story = {
  render: () => (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold">Individual Checkbox Overrides</h3>
      <p className="text-sm text-muted-foreground">
        Even when the group is disabled, individual checkboxes can override the
        state
      </p>

      <BasicCheckboxGroup
        label="Mixed States"
        description="Group is disabled, but some checkboxes override this"
        isDisabled={true}
      >
        <Checkbox value="option1">Option 1 (Inherits disabled)</Checkbox>
        <Checkbox value="option2" isDisabled={false}>
          Option 2 (Enabled override)
        </Checkbox>
        <Checkbox value="option3">Option 3 (Inherits disabled)</Checkbox>
        <Checkbox value="option4" isDisabled={false}>
          Option 4 (Enabled override)
        </Checkbox>
      </BasicCheckboxGroup>
    </div>
  )
}
