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
import { LinkSelectors } from '@/service-design-system/selectors/components/Link'

import {
  BUTTON_SIZES,
  BUTTON_SUBVARIANTS,
  BUTTON_VARIANTS
} from '../../buttons/Button/Button'
import {
  LINK_COMPONENT_DEFAULTS as COMPONENT_DEFAULTS,
  Link,
  type LinkProps
} from './Link'

export default {
  //title: 'Design System/Link',
  component: Link,
  render: args => (
    <div>
      <Link {...args} />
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
        component: `The \`Link\` component is used to create a link with optional variant and size just like the \`Button\` component. It is a wrapper around the native \`<a>\` tag and <em>can</em> be used to create links to other pages or external sites.
However, it does not have the same security features as the \`ExternalLink\` component, so if you are linking to an external site, it's probably best use that component instead.

## Usage
Just add the <code>Link</code> component with at minimum an \`href\` property. If you do not add a \`label\` property or any children, the \`href\` will be used as the label.`
      }
    },
    actions: {
      handles: []
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof Link>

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
  args: LinkProps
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
      if (COMPONENT_DEFAULTS.iconAfter) {
        expectIconIsWithinContainer(
          'default iconAfter should be rendered',
          canvasElement,
          COMPONENT_DEFAULTS.iconAfter
        )
      }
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

  //check the iconAfter is rendered
  if (args.iconAfter === undefined) {
    if (COMPONENT_DEFAULTS.iconAfter) {
      expectIconIsWithinContainer(
        'default iconAfter should be rendered',
        canvasElement,
        COMPONENT_DEFAULTS.iconAfter
      )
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

type Story = StoryObj<typeof Link>

export const Default: Story = {
  args: {
    href: 'https://www.example.com',
    label: 'Example Link'
  },
  play
}
export const Children: Story = {
  args: {
    href: 'https://www.example.com',
    label: 'Children',
    children: (
      <>
        My <strong>jsx</strong> <em>link</em>
      </>
    )
  },
  play
}

export const IconBefore: Story = {
  args: {
    href: 'https://www.example.com',
    iconBefore: TEST_ICON_1,
    iconAfter: null,
    label: 'Icon Before'
  },
  play
}
export const IconAfter: Story = {
  args: {
    href: 'https://www.example.com',
    iconAfter: TEST_ICON_1,
    label: 'Icon After'
  },
  play
}
export const VariantGhost: Story = {
  args: {
    href: 'https://www.example.com',
    label: 'Ghost',
    variant: 'ghost'
  },
  play
}
export const VariantInlineLink: Story = {
  args: {
    href: 'https://www.example.com',
    label: 'wonderful inline link',
    variant: 'inline-link'
  },
  render: args => (
    <div className="max-w-[400px]">
      <p>
        This is an example of a <Link {...args} /> link, getting repeated. Lorem
        ipsum <Link {...args} /> link. This is an example of a{' '}
        <Link {...args} /> link. This is an example of a <Link {...args} />{' '}
        link. This is an example of a <Link {...args} /> link. This is an
        example of a <Link {...args} /> link. This is an example of a{' '}
        <Link {...args} /> link. This is an example of a <Link {...args} />{' '}
        link. This is an example of a <Link {...args} /> link. This is an
        example of a <Link {...args} /> link.
      </p>
    </div>
  ),
  play
}

export const VariantInlineLinkWrapsWithoutIcons: Story = {
  args: {
    href: 'https://www.example.com',
    label:
      'A long inline link label that should wrap naturally when there are no icons present.',
    variant: 'inline-link'
  },
  render: args => {
    const iconBefore = TEST_ICON_LIST.BotIconInstance
    const iconAfter = TEST_ICON_LIST.BugIconInstance

    return (
      <div className="max-w-[220px] space-y-6 text-sm leading-6">
        <p>
          Without icons, the inline link should wrap naturally inside
          surrounding text:{' '}
          <Link {...args} iconBefore={undefined} iconAfter={undefined} />
        </p>
        <p>
          With icons, the inline link keeps the icon and label grouped together:{' '}
          <Link {...args} iconBefore={iconBefore} iconAfter={iconAfter} />
        </p>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const links = Array.from(canvasElement.querySelectorAll('a'))
    const labels = Array.from(
      canvasElement.querySelectorAll(`[data-testid="${LinkSelectors.label}"]`)
    )

    expect(links).toHaveLength(2)
    expect(labels).toHaveLength(2)

    expect(links[0]).toHaveClass('inline')
    expect(links[0]).toHaveClass('whitespace-normal')
    expect(labels[0]).toHaveClass('inline')
    expect(labels[0]).toHaveClass('whitespace-normal')

    expect(links[1]).toHaveClass('inline-flex')
    expect(labels[1]).not.toHaveClass('whitespace-normal')
  }
}

export const IconBeforeAndAfter: Story = {
  args: {
    href: 'https://www.example.com',
    label: 'IconBeforeAndAfter',
    iconBefore: TEST_ICON_1,
    iconAfter: TEST_ICON_2
  },
  play
}
export const VariantSecondary: Story = {
  args: {
    href: 'https://www.example.com',
    label: 'VariantSecondary',
    variant: 'secondary'
  },
  play
}

export const SizeIcon: StoryObj<typeof Link> = {
  args: {
    children: 'only screen readers',
    label: 'SizeIcon',
    iconAfter: TEST_ICON_1,
    size: 'icon',
    href: 'https://www.example.com'
  },
  play
}

export const Disabled: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Disabled Link',
    iconBefore: TEST_ICON_1,
    variant: 'inline-link',
    isDisabled: true
  },
  play
}

export const NoHrefShouldNotRender: StoryObj<typeof Link> = {
  args: {
    children: 'only screen readers',
    iconAfter: TEST_ICON_1,
    label: 'NoHrefShouldNotRender'
  },
  play
}

export const OutlineSubVariantPrimary: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Primary Outline Link',
    variant: 'outline',
    subVariant: 'primary'
  },
  play
}

export const OutlineSubVariantSecondary: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Secondary Outline Link',
    variant: 'outline',
    subVariant: 'secondary'
  },
  play
}

export const OutlineSubVariantText: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Text Outline Link',
    variant: 'outline',
    subVariant: 'text'
  },
  play
}

export const OutlineSubVariantDestructive: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Destructive Outline Link',
    variant: 'outline',
    subVariant: 'destructive'
  },
  play
}

export const LinkSubVariantPrimary: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Primary Link',
    variant: 'link',
    subVariant: 'primary'
  },
  play
}

export const LinkSubVariantSecondary: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Secondary Link',
    variant: 'link',
    subVariant: 'secondary'
  },
  play
}

export const LinkSubVariantDestructive: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Destructive Link',
    variant: 'link',
    subVariant: 'destructive'
  },
  play
}

export const GhostSubVariantPrimary: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Primary Ghost Link',
    variant: 'ghost',
    subVariant: 'primary'
  },
  play
}

export const GhostSubVariantSecondary: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Secondary Ghost Link',
    variant: 'ghost',
    subVariant: 'secondary'
  },
  play
}

export const GhostSubVariantDestructive: StoryObj<typeof Link> = {
  args: {
    href: 'https://www.example.com',
    label: 'Destructive Ghost Link',
    variant: 'ghost',
    subVariant: 'destructive'
  },
  play
}
