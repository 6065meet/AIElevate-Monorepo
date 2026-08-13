import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, within } from 'storybook/test'
import {
  expectIconIsWithinContainer,
  TEST_ICON_1,
  TEST_ICON_2,
  TEST_ICON_LIST,
  TEST_ICON_LIST_LABELS
} from '@/service-design-system/lib/testing'
import { ExternalLinkSelectors } from '@/service-design-system/selectors/components/Link'

import {
  BUTTON_SIZES,
  BUTTON_SUBVARIANTS,
  BUTTON_VARIANTS
} from '../../buttons/Button/Button'
import {
  EXTERNAL_LINK_COMPONENT_DEFAULTS as COMPONENT_DEFAULTS,
  ExternalLink,
  type ExternalLinkProps
} from './ExternalLink'

export default {
  //title: 'Design System/ExternalLink',
  component: ExternalLink,
  render: args => (
    <div>
      <ExternalLink {...args} />
    </div>
  ),
  argTypes: {
    href: {
      control: {
        type: 'text'
      },
      description: 'The URL to link to. Ignored when `isDisabled` is true.'
    },
    children: {
      control: {
        type: 'text'
      },
      description:
        'The label of the link - useful if you want to use JSX. Cannot be used with the label prop.'
    },
    label: {
      control: {
        type: 'text'
      },
      description:
        'The label of the link if it is just a string - use children for JSX. Cannot be used with the children prop.'
    },
    variant: {
      control: 'select',
      options: BUTTON_VARIANTS,
      defaultValue: COMPONENT_DEFAULTS.variant,
      description: 'The variant of the link.'
    },
    subVariant: {
      options: BUTTON_SUBVARIANTS,
      description: 'The sub-variant of the link for additional styling options.'
    },
    size: {
      control: 'select',
      options: BUTTON_SIZES,
      description: 'The size of the link.'
    },
    isDisabled: {
      control: {
        type: 'inline-radio'
      },
      options: [undefined, true, false],
      description: 'When true, renders a disabled button and ignores the href.'
    },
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
    }
  },
  parameters: {
    docs: {
      description: {
        component: `The \`ExternalLink\` component is used to create a link that, by default, opens in a new tab/window (target=_blank) and has the rel="nofollower noopener noreferrer" attributes set.
You can still override those via properties, but generally external links should use these defaults for security reasons.

## Usage

Just add the <code>ExternalLink</code> component with at minimum an \`href\` property. If you do not add a \`label\` property or any children, the \`href\` will be used as the label.`
      }
    },
    actions: {
      handles: []
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof ExternalLink>

const DISABLED_TEXT_BUTTON_TEXT_CLASS =
  'data-[disabled]:text-[var(--tokens-button-primary-light-primary-disabled-text)]'

const normalizeWhitespace = (text?: string) => text?.replace(/\s+/g, ' ').trim()
const noObjects = (text?: string) => {
  return text === '[object Object]' ? '' : text
}
/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: ExternalLinkProps
  canvasElement: HTMLElement
}) => {
  if (!canvasElement) {
    throw new Error('Canvas element not found')
  }
  const href = normalizeWhitespace(args.href?.toString())
  const children = normalizeWhitespace(args.children?.toString())
  const expectedLabel =
    noObjects(normalizeWhitespace(args.label?.toString())) || children || href

  if (args.isDisabled) {
    const button = canvasElement.querySelector('button')

    expect(button).toBeTruthy()
    expect(canvasElement.querySelector('a')).toBeFalsy()
    expect(button).toBeDisabled()

    if (expectedLabel) {
      const labelNoObjects = noObjects(expectedLabel)
      if (labelNoObjects) expect(button).toHaveTextContent(labelNoObjects)
    }

    if (args.subVariant === 'text') {
      expect(button).toHaveClass('text-button-link')
    }

    if (['ghost', 'link', 'inline-link'].includes(args.variant ?? 'link')) {
      expect(button).toHaveClass(DISABLED_TEXT_BUTTON_TEXT_CLASS)
      expect(button).not.toHaveClass('data-[disabled]:opacity-50')
    }

    if (args.iconAfter === undefined) {
      const iconElements = canvasElement.querySelectorAll(
        `[data-testid="${ExternalLinkSelectors.icon}"]`
      )

      expect(
        iconElements.length,
        'disabled ExternalLink should not render the default iconAfter'
      ).toBe(args.iconBefore ? 1 : 0)
    } else if (args.iconAfter) {
      expectIconIsWithinContainer(
        'iconAfter should be rendered',
        canvasElement,
        args.iconAfter
      )
    }

    if (args.iconBefore === undefined) {
      if (COMPONENT_DEFAULTS.iconBefore) {
        expectIconIsWithinContainer(
          'default iconBefore should be rendered',
          canvasElement,
          COMPONENT_DEFAULTS.iconBefore
        )
      }
    } else if (args.iconBefore) {
      expectIconIsWithinContainer(
        'iconBefore should be rendered',
        canvasElement,
        args.iconBefore
      )
    }

    return
  }

  if (!href?.length) {
    expect(
      canvasElement.querySelector('a'),
      'No href so we expect no rendered link'
    ).toBeFalsy()
    return
  }

  const link = canvasElement.querySelector('a')
  expect(link).toBeTruthy()
  expect(link).toHaveAttribute('href', href)
  if (expectedLabel) {
    const labelNoObjects = noObjects(expectedLabel)
    if (labelNoObjects) expect(link).toHaveTextContent(labelNoObjects)
  }

  if (args.subVariant === 'text') {
    expect(link).toHaveClass('text-button-link')
  }

  const rel = link?.getAttribute('rel')
  const nofollow =
    args.nofollow === undefined ? COMPONENT_DEFAULTS.nofollow : args.nofollow
  const noopener =
    args.noopener === undefined ? COMPONENT_DEFAULTS.noopener : args.noopener
  const noreferrer =
    args.noreferrer === undefined
      ? COMPONENT_DEFAULTS.noreferrer
      : args.noreferrer
  const target = args.target || COMPONENT_DEFAULTS.target
  if (nofollow) expect(rel).toContain('nofollow')
  else expect(rel).not.toContain('nofollow')
  if (noopener) expect(rel).toContain('noopener')
  else expect(rel).not.toContain('noopener')
  if (noreferrer) expect(rel).toContain('noreferrer')
  else expect(rel).not.toContain('noreferrer')

  expect(link?.getAttribute('target')).toBe(target)
  //check the iconAfter is rendered
  if (args.iconAfter === undefined) {
    if (COMPONENT_DEFAULTS.iconAfter) {
      const iconElements = canvasElement.querySelectorAll(
        `[data-testid="${ExternalLinkSelectors.icon}"]`
      )

      expect(
        iconElements.length,
        'default iconAfter should be rendered'
      ).toBeGreaterThan(0)
    }
  } else if (args.iconAfter) {
    expectIconIsWithinContainer(
      'iconAfter should be rendered',
      canvasElement,
      args.iconAfter
    )
  }

  //check the iconBefore is rendered
  if (args.iconBefore === undefined) {
    if (COMPONENT_DEFAULTS.iconBefore) {
      expectIconIsWithinContainer(
        'default iconBefore should be rendered',
        canvasElement,
        COMPONENT_DEFAULTS.iconBefore
      )
    }
  } else if (args.iconBefore) {
    expectIconIsWithinContainer(
      'iconBefore should be rendered',
      canvasElement,
      args.iconBefore
    )
  }
}

// Type is wrapped over the StoryType

type Story = StoryObj<typeof ExternalLink>

export const Default: Story = {
  args: {
    href: 'https://www.example.com'
  },
  play
}
export const Label: Story = {
  args: {
    href: 'https://www.example.com',
    label: 'Example Link'
  },
  play
}
export const Children: Story = {
  args: {
    href: 'https://www.example.com',
    children: (
      <>
        My <strong>jsx</strong> <em>link</em>
      </>
    )
  },
  play
}

export const Follow: Story = {
  args: {
    href: 'https://www.example.com',
    nofollow: false
  },
  play
}
export const Opener: Story = {
  args: {
    href: 'https://www.example.com',
    noopener: false
  },
  play
}
export const Referrer: Story = {
  args: {
    href: 'https://www.example.com',
    noreferrer: false
  },
  play
}
export const Target: Story = {
  args: {
    href: 'https://www.example.com',
    target: '_self'
  },
  play
}
export const IconBefore: Story = {
  args: {
    href: 'https://www.example.com',
    iconBefore: TEST_ICON_1,
    iconAfter: null
  },
  play
}
export const IconAfter: Story = {
  args: {
    href: 'https://www.example.com',
    iconAfter: TEST_ICON_1
  },
  play
}
export const VariantGhost: Story = {
  args: {
    href: 'https://www.example.com',
    variant: 'ghost'
  },
  play
}
export const IconBeforeAndAfter: Story = {
  args: {
    href: 'https://www.example.com',
    iconBefore: TEST_ICON_1,
    iconAfter: TEST_ICON_2
  },
  play
}
export const VariantSecondary: Story = {
  args: {
    href: 'https://www.example.com',
    variant: 'secondary'
  },
  play
}

export const SizeIcon: StoryObj<typeof ExternalLink> = {
  args: {
    children: 'only screen readers',
    iconAfter: TEST_ICON_1,
    size: 'icon',
    href: 'https://www.example.com'
  },
  play
}

export const Disabled: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Disabled External Link',
    variant: 'inline-link',
    isDisabled: true
  },
  play
}

export const DisabledWithIconAfterOverride: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Disabled External Link With Override',
    variant: 'inline-link',
    isDisabled: true,
    iconAfter: TEST_ICON_1
  },
  play
}

export const NoHrefShouldNotRender: StoryObj<typeof ExternalLink> = {
  args: {
    children: 'only screen readers',
    iconAfter: TEST_ICON_1
  },
  play
}

export const OutlineSubVariantPrimary: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Primary Outline External Link',
    variant: 'outline',
    subVariant: 'primary'
  },
  play
}

export const OutlineSubVariantSecondary: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Secondary Outline External Link',
    variant: 'outline',
    subVariant: 'secondary'
  },
  play
}

export const OutlineSubVariantText: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Text Outline External Link',
    variant: 'outline',
    subVariant: 'text'
  },
  play
}

export const OutlineSubVariantDestructive: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Destructive Outline External Link',
    variant: 'outline',
    subVariant: 'destructive'
  },
  play
}

export const LinkSubVariantPrimary: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Primary External Link',
    variant: 'link',
    subVariant: 'primary'
  },
  play
}

export const LinkSubVariantSecondary: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Secondary External Link',
    variant: 'link',
    subVariant: 'secondary'
  },
  play
}

export const LinkSubVariantDestructive: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Destructive External Link',
    variant: 'link',
    subVariant: 'destructive'
  },
  play
}

export const GhostSubVariantPrimary: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Primary Ghost External Link',
    variant: 'ghost',
    subVariant: 'primary'
  },
  play
}

export const GhostSubVariantSecondary: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Secondary Ghost External Link',
    variant: 'ghost',
    subVariant: 'secondary'
  },
  play
}

export const GhostSubVariantDestructive: StoryObj<typeof ExternalLink> = {
  args: {
    href: 'https://www.example.com',
    label: 'Destructive Ghost External Link',
    variant: 'ghost',
    subVariant: 'destructive'
  },
  play
}
