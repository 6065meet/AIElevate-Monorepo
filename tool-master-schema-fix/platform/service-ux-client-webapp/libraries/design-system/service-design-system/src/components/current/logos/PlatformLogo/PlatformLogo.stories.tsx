import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, within } from 'storybook/test'
import { PlatformLogoSelectors } from '@/service-design-system/selectors/components'
import { PlatformLogo, type PlatformLogoProps } from './PlatformLogo'

export default {
  component: PlatformLogo,
  argTypes: {
    width: { control: 'text' },
    height: { control: 'text' },
    dark: { control: 'boolean' },
    className: { control: 'text' },
    ariaLabel: { control: 'text' }
  },
  decorators: [withActions]
} satisfies Meta<typeof PlatformLogo>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: PlatformLogoProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const expectedAriaLabel =
    args.ariaLabel ?? PlatformLogo.defaultProps?.ariaLabel

  // Check for the correct testId - the SVG element has the test ID
  const logo = canvas.getByTestId(PlatformLogoSelectors.svg)

  expect(logo).not.toBeNull()
  expect(logo).toHaveAttribute('aria-label', expectedAriaLabel)

  if (args.dark !== undefined) {
    expect(logo.parentElement).toHaveClass(
      `platform-logo--${args.dark ? 'dark' : 'light'}`
    )
  }
  if (args.className !== undefined) {
    expect(logo.parentElement).toHaveClass(args.className)
  }
  if (args.width !== undefined) {
    expect(logo).toHaveAttribute('width', args.width)
  }
  if (args.height !== undefined) {
    expect(logo).toHaveAttribute('height', args.height)
  }
}
export const Default: StoryObj<typeof PlatformLogo> = {
  args: {},
  play
}

export const FixedWidth: StoryObj<typeof PlatformLogo> = {
  args: {
    width: '500px'
  },
  play
}

export const FixedHeight: StoryObj<typeof PlatformLogo> = {
  args: {
    height: '50px'
  },
  play
}
export const FixedWidthAndHeight: StoryObj<typeof PlatformLogo> = {
  args: {
    width: '200px',
    height: '50px'
  },
  play
}
export const ForceDark: StoryObj<typeof PlatformLogo> = {
  globals: {
    backgrounds: { value: 'dark' }
  },
  args: {
    dark: true
  },
  play
}

export const ForceLight: StoryObj<typeof PlatformLogo> = {
  args: {
    dark: false
  },
  play
}

export const CustomClassName: StoryObj<typeof PlatformLogo> = {
  args: {
    className: 'custom-class'
  },
  play
}
