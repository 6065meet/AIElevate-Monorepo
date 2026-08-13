import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, within } from 'storybook/test'
import { Checkbox, type CheckboxProps } from './Checkbox'

export default {
  //title: 'Design System/Checkbox',
  component: Checkbox,
  argTypes: {
    className: { control: 'text' },
    isDisabled: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the checkbox is disabled.'
    },
    isIndeterminate: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the checkbox is in an indeterminate state.'
    },
    isInvalid: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the checkbox is in an invalid state.'
    },
    isReadOnly: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the checkbox is in a read-only state.'
    },
    isSelected: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether the checkbox is selected.'
    },
    children: { control: 'text' },
    onFocus: {
      action: 'onFocus',
      description: 'Callback fired when the checkbox is focused.',
      table: {
        category: 'Events'
      }
    },
    onBlur: {
      action: 'onBlur',
      description: 'Callback fired when the checkbox is blurred.',
      table: {
        category: 'Events'
      }
    },
    onChange: {
      action: 'onChange',
      description: 'Callback fired when the checkbox is changed.',
      table: {
        category: 'Events'
      }
    },
    onHoverChange: {
      action: 'onHoverChange',
      description: 'Callback fired when the checkbox is hovered.',
      table: {
        category: 'Events'
      }
    }
  }
} satisfies Meta<typeof Checkbox>

//  * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
//  * to learn more about using the canvasElement to query the DOM
//  */
const play = async ({
  args,
  canvasElement
}: {
  args: CheckboxProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const text = args.children?.toString()
  if (text) await expect(canvas.getByText(text)).toBeInTheDocument()
  const checkbox = args.isDisabled
    ? canvas.getByRole('checkbox')
    : canvas.getByLabelText(args.children?.toString() || '')
  await expect(checkbox).toBeVisible()

  if (args.isDisabled) {
    expect(checkbox).toHaveAttribute('disabled')
  } else {
    expect(checkbox).not.toHaveAttribute('disabled')
  }

  if (args.isInvalid) {
    expect(checkbox).toHaveAttribute('aria-invalid', 'true')
  } else {
    expect(checkbox).not.toHaveAttribute('aria-invalid')
  }

  if (args.isReadOnly) {
    expect(checkbox).toHaveAttribute('aria-readonly', 'true')
  } else {
    expect(checkbox).not.toHaveAttribute('aria-readonly')
  }

  if (args.isSelected) {
    expect(checkbox).toHaveAttribute('checked')
  } else {
    expect(checkbox).not.toHaveAttribute('checked')
  }

  if (args.children) {
    // look for the label for the checkbox and make sure it has the text
    const label = canvas.getByText(args.children.toString())
    expect(label).toBeVisible()
  }
}
export const Default: StoryObj<typeof Checkbox> = {
  args: {
    children: 'Click Me'
  },
  play
}

export const Disabled: StoryObj<typeof Checkbox> = {
  args: {
    isDisabled: true,
    children: 'Click Me'
  },
  play
}

export const Indeterminate: StoryObj<typeof Checkbox> = {
  args: {
    isIndeterminate: true
  },
  play
}

export const Invalid: StoryObj<typeof Checkbox> = {
  args: {
    isInvalid: true
  },
  play
}
export const ReadOnly: StoryObj<typeof Checkbox> = {
  args: {
    isReadOnly: true
  },
  play
}

export const Selected: StoryObj<typeof Checkbox> = {
  args: {
    isSelected: true,
    children: 'Click Me'
  },
  play
}
export const SelectedDisabled: StoryObj<typeof Checkbox> = {
  args: {
    isSelected: true,
    isDisabled: true,
    children: 'Click Me'
  },
  play
}
