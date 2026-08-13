import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArrowRight, Download, Plus, Settings, Star } from 'lucide-react'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import {
  expectIconIsWithinContainer,
  TEST_ICON_1,
  TEST_ICON_2,
  TEST_ICON_LIST,
  TEST_ICON_LIST_LABELS
} from '@/service-design-system/lib/testing'
import { ButtonSelectors } from '@/service-design-system/selectors/components'
import {
  BUTTON_SIZES,
  BUTTON_SUBVARIANTS,
  BUTTON_VARIANTS,
  Button,
  type ButtonProps
} from './Button'

const DISABLED_TEXT_BUTTON_TEXT_CLASS =
  'data-[disabled]:text-[var(--tokens-button-primary-light-primary-disabled-text)]'

export default {
  //title: 'Design System/Button',
  component: Button,
  argTypes: {
    iconBefore: {
      options: Object.keys(TEST_ICON_LIST),
      mapping: TEST_ICON_LIST,
      control: {
        type: 'select', // Type 'select' is automatically inferred when 'options' is defined
        labels: TEST_ICON_LIST_LABELS
      }
    },
    iconAfter: {
      options: Object.keys(TEST_ICON_LIST),
      mapping: TEST_ICON_LIST,
      control: {
        type: 'select', // Type 'select' is automatically inferred when 'options' is defined
        labels: TEST_ICON_LIST_LABELS
      }
    },
    size: {
      control: 'select',
      options: BUTTON_SIZES
    },
    variant: {
      control: 'select',
      options: BUTTON_VARIANTS
    },
    isDisabled: {
      control: {
        type: 'inline-radio'
      },
      options: [undefined, true, false]
    },
    subVariant: {
      options: BUTTON_SUBVARIANTS
    },
    children: { control: 'text' }
  },
  parameters: {
    docs: {
      description: {
        component: 'The `Button` component is used to trigger actions.'
      }
    },
    actions: {
      handles: [
        'click button',
        'mouseover button',
        'mouseout button',
        'focus button',
        'blur button',
        'keydown button',
        'keyup button'
      ]
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof Button>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: ButtonProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  //check the label is rendered
  const text = args.children?.toString()
  if (text) await expect(canvas.getByText(text)).toBeInTheDocument()

  const button = canvas.getByRole('button')

  if (args.subVariant === 'text') {
    await expect(button).toHaveClass('text-button-link')
  }

  //check the iconAfter is rendered
  if (args.iconAfter)
    expectIconIsWithinContainer(
      'iconAfter should be rendered',
      canvasElement,
      args.iconAfter
    )

  //check the iconBefore is rendered
  if (args.iconBefore)
    expectIconIsWithinContainer(
      'iconBefore should be rendered',
      canvasElement,
      args.iconBefore
    )
  if (args.isDisabled) {
    await expect(button).toBeDisabled()

    if (['ghost', 'link', 'inline-link'].includes(args.variant ?? 'default')) {
      await expect(button).toHaveClass(DISABLED_TEXT_BUTTON_TEXT_CLASS)
      await expect(button).not.toHaveClass('data-[disabled]:opacity-50')
    }

    return
  }
  await userEvent.click(button)
  if (args.onClick) {
    await expect(args.onClick).toHaveBeenCalled()
  }
  await waitFor(() => expect(button).toHaveFocus())
  if (args.onFocus) await expect(args.onFocus).toHaveBeenCalled()
  await userEvent.tab()
  await waitFor(() => expect(button).not.toHaveFocus())
  if (args.onBlur) await expect(args.onBlur).toHaveBeenCalled()
  await userEvent.hover(button)
  if (args.onHoverStart) await expect(args.onHoverStart).toHaveBeenCalled()
  await userEvent.unhover(button)
  if (args.onHoverEnd) await expect(args.onHoverEnd).toHaveBeenCalled()
}
export const Default: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    iconBefore: null,
    iconAfter: TEST_ICON_1,
    variant: 'default',
    size: 'default',
    onPress: fn(() => console.log('pressed')),
    onClick: fn(() => console.log('clicked')),
    onFocus: fn(() => console.log('focused')),
    onBlur: fn(() => console.log('blurred')),
    onFocusChange: fn(() => console.log('focus changed')),
    onHoverStart: fn(() => console.log('hovered')),
    onHoverEnd: fn(() => console.log('unhovered')),
    onHoverChange: fn(() => console.log('hover changed')),
    onKeyDown: fn(() => console.log('key down')),
    onKeyUp: fn(() => console.log('key up')),
    onPressChange: fn(() => console.log('press changed')),
    onPressStart: fn(() => console.log('press started')),
    onPressEnd: fn(() => console.log('press ended')),
    onPressUp: fn(() => console.log('press up'))
  },
  play
}

export const Secondary: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    iconBefore: null,
    iconAfter: TEST_ICON_1,
    variant: 'secondary',
    size: 'default',
    onClick: fn(() => console.log('clicked'))
  },
  play
}
export const Outline: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    iconBefore: null,
    iconAfter: TEST_ICON_1,
    variant: 'outline',
    size: 'default',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const Link: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    iconBefore: null,
    iconAfter: TEST_ICON_1,
    variant: 'link',
    size: 'default',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const Destructive: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    iconBefore: null,
    iconAfter: TEST_ICON_1,
    variant: 'destructive',
    size: 'default',
    onClick: fn(() => console.log('clicked'))
  },
  play
}
export const Ghost: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    iconBefore: null,
    iconAfter: TEST_ICON_1,
    variant: 'ghost',
    size: 'default',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const NoIcon: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    onClick: fn(() => console.log('clicked'))
  },
  play
}
export const SizeIcon: StoryObj<typeof Button> = {
  args: {
    children: 'only screen readers',
    iconAfter: TEST_ICON_1,
    size: 'icon',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const IconBefore: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    iconBefore: TEST_ICON_1,
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const IconBeforeAndAfter: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    iconBefore: TEST_ICON_1,
    iconAfter: TEST_ICON_2,
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const Disabled: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    isDisabled: true,
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const DisabledInlineLink: StoryObj<typeof Button> = {
  args: {
    children: 'Disabled inline link button',
    variant: 'inline-link',
    isDisabled: true,
    iconAfter: TEST_ICON_1,
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const OutlineSubVariantPrimary: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'outline',
    subVariant: 'primary',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const OutlineSubVariantDestructive: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'outline',
    subVariant: 'destructive',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const OutlineSubVariantSecondary: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'outline',
    subVariant: 'secondary',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const OutlineSubVariantText: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'outline',
    subVariant: 'text',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const LinkSubVariantPrimary: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'link',
    subVariant: 'primary',
    onClick: fn(() => console.log('clicked'))
  },
  play
}
export const LinkSubVariantSecondary: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'link',
    subVariant: 'secondary',
    onClick: fn(() => console.log('clicked'))
  },
  play
}
export const LinkSubVariantDestructive: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'link',
    subVariant: 'destructive',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const GhostSubVariantPrimary: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'ghost',
    subVariant: 'primary',
    onClick: fn(() => console.log('clicked'))
  },
  play
}
export const GhostSubVariantSecondary: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'ghost',
    subVariant: 'secondary',
    onClick: fn(() => console.log('clicked'))
  },
  play
}
export const GhostSubVariantDestructive: StoryObj<typeof Button> = {
  args: {
    children: 'Click Me',
    variant: 'ghost',
    subVariant: 'destructive',
    onClick: fn(() => console.log('clicked'))
  },
  play
}

export const AllVariantsAndSubvariants: StoryObj<typeof Button> = {
  render: () => {
    // Use the exported constants to ensure automatic updates when new variants are added
    const variants = BUTTON_VARIANTS.filter(Boolean) as Exclude<
      (typeof BUTTON_VARIANTS)[number],
      undefined
    >[]
    const subvariants = BUTTON_SUBVARIANTS.filter(Boolean) as Exclude<
      (typeof BUTTON_SUBVARIANTS)[number],
      undefined
    >[]
    const sizes = BUTTON_SIZES.filter(Boolean) as Exclude<
      (typeof BUTTON_SIZES)[number],
      undefined
    >[]

    // Variants that support subvariants (dynamically determined)
    const variantsWithSubvariants = variants.filter(variant =>
      ['outline', 'link', 'ghost'].includes(variant)
    )

    return (
      <div className="space-y-8 p-4">
        <h2 className="text-2xl font-bold mb-4">
          All Button Variants and Subvariants
        </h2>

        {/* Main variants without subvariants */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">
            Main Variants (no subvariant)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {variants.map(variant => (
              <div key={variant} className="space-y-3">
                <div className="text-sm font-medium text-gray-600 capitalize">
                  {variant.replace('-', ' ')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizes.map(size => (
                    <Button
                      key={`${variant}-${size}`}
                      variant={variant}
                      size={size}
                      iconAfter={
                        size === 'icon' ? <Star size={16} /> : undefined
                      }
                      onClick={fn(() =>
                        console.log(`clicked ${variant} ${size}`)
                      )}
                    >
                      {size === 'icon'
                        ? `${variant} icon`
                        : `${variant} ${size}`}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Variants with subvariants */}
        {variantsWithSubvariants.length > 0 &&
          variantsWithSubvariants.map(variant => (
            <div key={`${variant}-subvariants`} className="space-y-4">
              <h3 className="text-lg font-semibold capitalize">
                {variant.replace('-', ' ')} with Subvariants
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {subvariants.map(subvariant => (
                  <div key={`${variant}-${subvariant}`} className="space-y-3">
                    <div className="text-sm font-medium text-gray-600 capitalize">
                      {variant.replace('-', ' ')} - {subvariant}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {sizes.map(size => (
                        <Button
                          key={`${variant}-${subvariant}-${size}`}
                          variant={variant as any}
                          subVariant={subvariant as any}
                          size={size}
                          iconAfter={
                            size === 'icon' ? <Plus size={16} /> : undefined
                          }
                          onClick={fn(() =>
                            console.log(
                              `clicked ${variant} ${subvariant} ${size}`
                            )
                          )}
                        >
                          {size === 'icon'
                            ? `${subvariant} icon`
                            : `${subvariant} ${size}`}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

        {/* Disabled states */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Disabled States (Sample)</h3>
          <div className="flex flex-wrap gap-3">
            {variants.slice(0, 4).map(variant => (
              <Button
                key={`${variant}-disabled`}
                variant={variant as any}
                size="default"
                isDisabled={true}
                onClick={fn(() => console.log(`clicked disabled ${variant}`))}
              >
                {variant.replace('-', ' ')} disabled
              </Button>
            ))}
          </div>
        </div>

        {/* With icons */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">With Icons (Sample)</h3>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="default"
              size="default"
              iconBefore={<Download size={16} />}
              onClick={fn(() => console.log('clicked with icon before'))}
            >
              Icon Before
            </Button>
            <Button
              variant="secondary"
              size="default"
              iconAfter={<ArrowRight size={16} />}
              onClick={fn(() => console.log('clicked with icon after'))}
            >
              Icon After
            </Button>
            <Button
              variant="outline"
              size="default"
              iconBefore={<Download size={16} />}
              iconAfter={<ArrowRight size={16} />}
              onClick={fn(() => console.log('clicked with both icons'))}
            >
              Both Icons
            </Button>
          </div>
        </div>

        {/* Icon size buttons - using dynamic variants */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Icon Size Buttons</h3>
          <div className="flex flex-wrap gap-3">
            {variants.slice(0, 4).map(variant => (
              <Button
                key={`${variant}-icon-size`}
                variant={variant as any}
                size="icon"
                iconAfter={<Settings size={16} />}
                onClick={fn(() => console.log(`clicked icon ${variant}`))}
              >
                {variant.replace('-', ' ')} icon only (screen reader text)
              </Button>
            ))}
          </div>
        </div>
      </div>
    )
  },
  parameters: {
    docs: {
      description: {
        story:
          'A comprehensive overview showing all button variants, subvariants, sizes, and states in one place.'
      }
    }
  }
}
