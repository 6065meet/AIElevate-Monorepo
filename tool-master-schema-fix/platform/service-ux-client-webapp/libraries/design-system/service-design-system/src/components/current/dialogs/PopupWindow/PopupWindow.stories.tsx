import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { PopupWindowSelectors } from '@/service-design-system/selectors/components'
import { PopupWindow, type PopupWindowProps } from './PopupWindow'

export default {
  component: PopupWindow,
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['success', 'error'],
      description: 'Status displayed in the dialog'
    },
    title: { control: { type: 'text' } },
    description: { control: { type: 'text' } },
    errorCode: { control: { type: 'text' } }
  }
} satisfies Meta<typeof PopupWindow>

const play = async ({
  args,
  canvasElement
}: {
  args: PopupWindowProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)

  await expect(
    canvas.getByTestId(PopupWindowSelectors.title)
  ).toHaveTextContent(args.title)
  await expect(
    canvas.getByTestId(PopupWindowSelectors.description)
  ).toHaveTextContent(args.description)

  if (args.errorCode) {
    await expect(
      canvas.getByTestId(PopupWindowSelectors.errorCode)
    ).toHaveTextContent(args.errorCode)
  }

  if (args.onClose) {
    await userEvent.click(canvas.getByTestId(PopupWindowSelectors.closeButton))
    await expect(args.onClose).toHaveBeenCalled()
  }
}

export const Success: StoryObj<typeof PopupWindow> = {
  args: {
    variant: 'success',
    title: 'Connection test succeeded',
    description: 'You can close this tab and return to the configuration.',
    onClose: fn()
  },
  play
} satisfies StoryObj<typeof PopupWindow>

export const ErrorWithCode: StoryObj<typeof PopupWindow> = {
  args: {
    variant: 'error',
    title: 'Connection test failed',
    description: 'Something went wrong while testing the connection.',
    errorCode: 'invalid_response',
    onClose: fn()
  },
  play
} satisfies StoryObj<typeof PopupWindow>
