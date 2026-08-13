import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slash } from 'lucide-react'
import { withActions } from 'storybook/actions/decorator'
import { expect, waitFor, within } from 'storybook/test'
import {
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Breadcrumbs,
  type BreadcrumbsProps
} from './Breadcrumbs'

export default {
  //title: 'Design System/Breadcrumbs',
  component: Breadcrumbs,
  argTypes: {
    isDisabled: {
      options: [undefined, true, false],
      control: { type: 'select' },
      description:
        'Disables all breadcrumb items. Individual breadcrumbs can also be disabled by passing the isDisabled prop to the <BreadcrumbLink>.'
    }
  },
  parameters: {
    actions: {
      argTypesRegex: '^on[A-Z].*'
    }
  },
  render: (args, context) => (
    <Breadcrumbs
      {...args}
      data-testid={context.viewMode === 'story' ? 'breadcrumbs' : undefined}
    >
      <BreadcrumbItem>
        <BreadcrumbLink href="/">Home</BreadcrumbLink>
        <BreadcrumbSeparator />
      </BreadcrumbItem>
      <BreadcrumbItem>
        <BreadcrumbLink href="/?path=/docs/design-system-breadcrumbs--docs&globals=theme:dark">
          Docs
        </BreadcrumbLink>
        <BreadcrumbSeparator />
      </BreadcrumbItem>
      <BreadcrumbItem>
        <BreadcrumbPage>Current Page</BreadcrumbPage>
      </BreadcrumbItem>
    </Breadcrumbs>
  ),
  decorators: [withActions]
} satisfies Meta<typeof Breadcrumbs>
interface createPlayArgs {
  numberOfBreadcrumbs?: number
  docsIsDisabled?: boolean
}
const linkIsEnabled = (link: HTMLElement) => {
  return !(
    link.getAttribute('disabled') ||
    link.getAttribute('aria-disabled') === 'true'
  )
}
/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const createPlay = ({
  numberOfBreadcrumbs = 3,
  docsIsDisabled = false
}: createPlayArgs) => {
  return async ({
    args,
    canvasElement
  }: {
    args: BreadcrumbsProps<any>
    canvasElement: HTMLElement
  }) => {
    const canvas = within(canvasElement)
    const breadcrumbs = canvas.getByTestId('breadcrumbs')
    expect(breadcrumbs, 'Breadcrumbs should be visible').toBeVisible()
    const breadcrumbItems = within(breadcrumbs).getAllByRole('listitem')
    expect(
      breadcrumbItems,
      `There should be ${numberOfBreadcrumbs} breadcrumbs`
    ).toHaveLength(numberOfBreadcrumbs)
    const breadcrumbLinks = within(breadcrumbs).getAllByRole('link')
    expect(
      breadcrumbLinks,
      `There should be ${numberOfBreadcrumbs} links (includes disabled)`
    ).toHaveLength(numberOfBreadcrumbs) // even if disabled or a page the role is still link
    const breadcrumbCurrentPage = within(breadcrumbs).getByText('Current Page')
    expect(
      breadcrumbCurrentPage,
      'Current Page text should be visible'
    ).toBeVisible()
    const breadcrumbLinkDocs = within(breadcrumbs).getByText('Docs')
    expect(breadcrumbLinkDocs, 'Docs text should be visible').toBeVisible()
    const breadcrumbLinkHome = within(breadcrumbs).getByText('Home')
    expect(breadcrumbLinkHome, 'Home text should be visible').toBeVisible()
    //cannot get the separator by role because it has aria-hidden
    const breadcrumbSeparator = breadcrumbs.querySelectorAll(
      '[aria-hidden="true"][role="presentation"]'
    )
    expect(
      breadcrumbSeparator.length,
      'The number of separators should be one less than the number of breadcrumb items'
    ).toBe(numberOfBreadcrumbs - 1)

    args.isDisabled || docsIsDisabled
      ? expect(linkIsEnabled(breadcrumbLinkDocs)).toBeFalsy()
      : expect(linkIsEnabled(breadcrumbLinkDocs)).toBeTruthy()
    args.isDisabled
      ? expect(linkIsEnabled(breadcrumbLinkHome)).toBeFalsy()
      : expect(linkIsEnabled(breadcrumbLinkHome)).toBeTruthy()

    // current page should always be disabled because it is not a BreadcrumbLink
    expect(linkIsEnabled(breadcrumbCurrentPage)).toBeFalsy()
    expect(
      breadcrumbCurrentPage,
      'Current page should not have an href'
    ).not.toHaveAttribute('href')

    expect(breadcrumbLinkDocs, 'Docs link should have an href').toHaveAttribute(
      'href',
      '/?path=/docs/design-system-breadcrumbs--docs&globals=theme:dark'
    )
    expect(breadcrumbLinkHome, 'Home link should have an href').toHaveAttribute(
      'href',
      '/'
    )
  }
}
export const Default: StoryObj<typeof Breadcrumbs> = {
  args: {},
  play: createPlay({})
}

export const Landmark: StoryObj<typeof Breadcrumbs> = {
  args: {},
  render: (args, context) => (
    <div className="flex flex-col gap-4">
      <h2 className="h2">
        Breadcrumbs with landmark via{' '}
        <strong>&lt;nav aria-label="Breadcrumbs"&gt;</strong>
      </h2>
      <h3 className="h3">aria role = `navigation`</h3>
      <p>
        We do not wrap breadcrumbs in a navigation landmark by default. This is
        in line with react-aria's behavior. It is up to the user to decide when
        breadcrumbs should be a navigation landmark. When breadcrumbs are used
        as a main navigation element for a page, they can be placed in a
        navigation landmark. Landmarks help assistive technology users quickly
        find major sections of a page.
      </p>
      <nav aria-label="Breadcrumbs">
        <Breadcrumbs
          {...args}
          data-testid={context.viewMode === 'story' ? 'breadcrumbs' : undefined}
        >
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Home</BreadcrumbLink>
            <BreadcrumbSeparator />
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink href="/?path=/docs/design-system-breadcrumbs--docs&globals=theme:dark">
              Docs
            </BreadcrumbLink>
            <BreadcrumbSeparator />
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbPage>Current Page</BreadcrumbPage>
          </BreadcrumbItem>
        </Breadcrumbs>
      </nav>
    </div>
  ),
  play: createPlay({})
}

export const CustomSeparator: StoryObj<typeof Breadcrumbs> = {
  args: {},
  render: (args, context) => (
    <div className="flex flex-col gap-4">
      <h2 className="h2">Custom Separator</h2>
      <p>
        To use a custom separator simply place the component as a child of{' '}
        <code>&lt;BreadcrumbSeparator&gt;</code>.
      </p>
      <p>
        Make sure the separators are within <code>&lt;BreadcrumbItem&gt;</code>.
      </p>
      <nav aria-label="Breadcrumbs">
        <Breadcrumbs
          {...args}
          data-testid={context.viewMode === 'story' ? 'breadcrumbs' : undefined}
        >
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Home</BreadcrumbLink>

            <BreadcrumbSeparator>
              <Slash />
            </BreadcrumbSeparator>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink href="/?path=/docs/design-system-breadcrumbs--docs&globals=theme:dark">
              Docs
            </BreadcrumbLink>
            <BreadcrumbSeparator>
              <Slash />
            </BreadcrumbSeparator>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbPage>Current Page</BreadcrumbPage>
          </BreadcrumbItem>
        </Breadcrumbs>
      </nav>
    </div>
  ),
  play: createPlay({})
}
export const Disabled: StoryObj<typeof Breadcrumbs> = {
  args: {
    isDisabled: true
  },
  render: (args, context) => (
    <div className="flex flex-col gap-4">
      <h2 className="h2">Disabled</h2>
      <p>
        You can disable all breadcrumb items by using the isDisabled prop on the{' '}
        <code>&lt;Breadcrumbs&gt;</code> component.
      </p>
      <p>
        Individual breadcrumbs can also be disabled by passing the isDisabled
        prop to the <code>&lt;BreadcrumbLink&gt;</code>.
      </p>
      <nav aria-label="Breadcrumbs">
        <Breadcrumbs
          {...args}
          data-testid={context.viewMode === 'story' ? 'breadcrumbs' : undefined}
        >
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Home</BreadcrumbLink>
            <BreadcrumbSeparator />
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink href="/?path=/docs/design-system-breadcrumbs--docs&globals=theme:dark">
              Docs
            </BreadcrumbLink>
            <BreadcrumbSeparator />
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbPage>Current Page</BreadcrumbPage>
          </BreadcrumbItem>
        </Breadcrumbs>
      </nav>
    </div>
  ),
  play: createPlay({})
}

export const BreadcrumbLinkDisabled: StoryObj<typeof Breadcrumbs> = {
  args: {},
  render: (args, context) => (
    <div className="flex flex-col gap-4">
      <h2 className="h2">Breadcrumb Link Disabled</h2>
      <p>
        Individual breadcrumbs can be disabled by passing the isDisabled prop to
        the <code>&lt;BreadcrumbLink&gt;</code>. See the Docs link below is
        disabled while the Home link is enabled.
      </p>
      <nav aria-label="Breadcrumbs">
        <Breadcrumbs
          {...args}
          data-testid={context.viewMode === 'story' ? 'breadcrumbs' : undefined}
        >
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Home</BreadcrumbLink>
            <BreadcrumbSeparator />
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink
              href="/?path=/docs/design-system-breadcrumbs--docs&globals=theme:dark"
              isDisabled
            >
              Docs
            </BreadcrumbLink>
            <BreadcrumbSeparator />
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbPage>Current Page</BreadcrumbPage>
          </BreadcrumbItem>
        </Breadcrumbs>
      </nav>
    </div>
  ),
  play: createPlay({ docsIsDisabled: true })
}
