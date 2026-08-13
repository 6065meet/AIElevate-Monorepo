import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { BrandLogo, type BrandLogoProps } from './BrandLogo'

const LOGO_ARIA_LABEL = 'Ailevate Revenue Recovery'
export default {
  //title: 'Design System/BrandLogo',
  component: BrandLogo,
  argTypes: {
    width: { control: 'text' },
    height: { control: 'text' },
    dark: { control: 'boolean' },
    className: { control: 'text' }
  },
  decorators: [withActions]
} satisfies Meta<typeof BrandLogo>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: BrandLogoProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const brandLogo = canvas.getByLabelText(LOGO_ARIA_LABEL)
  expect(brandLogo).not.toBeNull()

  if (args.dark !== undefined) {
    expect(brandLogo.parentElement).toHaveClass(
      `brand-logo--${args.dark ? 'dark' : 'light'}`
    )
  }
  if (args.className !== undefined) {
    expect(brandLogo.parentElement).toHaveClass(args.className)
  }
  if (args.width !== undefined) {
    expect(brandLogo).toHaveAttribute('width', args.width)
  }
  if (args.height !== undefined) {
    expect(brandLogo).toHaveAttribute('height', args.height)
  }
}
export const Default: StoryObj<typeof BrandLogo> = {
  args: {},
  play
}

export const FixedWidth: StoryObj<typeof BrandLogo> = {
  args: {
    width: '500px'
  },
  play
}

export const FixedHeight: StoryObj<typeof BrandLogo> = {
  args: {
    width: '200px'
  },
  play
}
export const FixedWidthAndHeight: StoryObj<typeof BrandLogo> = {
  args: {
    width: '200px',
    height: '50px'
  },
  play
}
export const ForceDark: StoryObj<typeof BrandLogo> = {
  args: {
    dark: true
  },
  play
}

export const ForceLight: StoryObj<typeof BrandLogo> = {
  args: {
    dark: false
  },
  play
}

export const CustomClassName: StoryObj<typeof BrandLogo> = {
  args: {
    className: 'custom-class'
  },
  play
}
