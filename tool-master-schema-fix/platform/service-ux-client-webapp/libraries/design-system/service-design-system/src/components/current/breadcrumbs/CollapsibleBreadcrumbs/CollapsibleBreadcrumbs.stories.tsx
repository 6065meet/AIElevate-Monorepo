import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slash } from 'lucide-react'
import { useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, waitFor, within } from 'storybook/test'
import {
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Slider
} from '@/service-design-system/index'
import {
  CollapsibleBreadcrumbs,
  type CollapsibleBreadcrumbsProps
} from './CollapsibleBreadcrumbs'

const BREADCRUMBS =
  'some really long chain of super awesome crumbs so you can find your way back'.split(
    ' '
  )
export default {
  //title: 'Design System/CollapsibleBreadcrumbs',
  component: CollapsibleBreadcrumbs,
  argTypes: {
    isDisabled: {
      options: [undefined, true, false],
      control: { type: 'select' },
      description:
        'Disables all breadcrumb items. Individual breadcrumbs can also be disabled by passing the isDisabled prop to the BreadcrumbLink.'
    }
  },
  parameters: {
    actions: {
      argTypesRegex: '^on[A-Z].*'
    }
  },
  render: (args, context) => {
    const [containerWidth, setContainerWidth] = useState<number>(100)
    const crumbsWithId = BREADCRUMBS.map((crumb, index) => ({
      text: crumb,
      id: index,
      href: `#${crumb.replace(/\s+/g, '-').toLowerCase()}`
    }))
    return (
      <div>
        <div
          className="flex flex-col gap-4"
          style={{
            overflow: 'auto',
            border: '2px dotted #666',
            padding: '1rem',
            width: `${containerWidth}%`
          }}
        >
          <CollapsibleBreadcrumbs
            {...args}
            data-testid={
              context.viewMode === 'story' ? 'breadcrumbs' : undefined
            }
          >
            {crumbsWithId.map((crumb, index, array) => (
              <BreadcrumbItem key={crumb.id}>
                {index % 2 === 0 ? (
                  <BreadcrumbPage>{crumb.text}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink href={`${crumb.href}`}>
                    {crumb.text}
                  </BreadcrumbLink>
                )}
                {index < array.length - 1 && <BreadcrumbSeparator />}
              </BreadcrumbItem>
            ))}
          </CollapsibleBreadcrumbs>
        </div>
        <Slider
          aria-label="Container Width"
          defaultValue={undefined}
          minValue={0}
          maxValue={100}
          step={1}
          onChange={value => {
            setContainerWidth(Array.isArray(value) ? value[0] : value)
          }}
          value={containerWidth}
          className="w-full"
        />
      </div>
    )
  },
  decorators: [withActions]
} satisfies Meta<typeof CollapsibleBreadcrumbs>
interface createPlayArgs {
  crumbs?: string[]
}
const _linkIsEnabled = (link: HTMLElement) => {
  return !(
    link.getAttribute('disabled') ||
    link.getAttribute('aria-disabled') === 'true'
  )
}
/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const createPlay = ({ crumbs = BREADCRUMBS }: createPlayArgs) => {
  return async ({
    args,
    canvasElement
  }: {
    args: CollapsibleBreadcrumbsProps<any>
    canvasElement: HTMLElement
  }) => {
    const numberOfBreadcrumbs = crumbs.length
    if (!crumbs.length) return
    const canvas = within(canvasElement)
    const breadcrumbs = canvas.getByTestId('breadcrumbs')
    expect(
      breadcrumbs,
      'CollapsibleBreadcrumbs should be visible'
    ).toBeVisible()

    // Wait for breadcrumb items to render (CollapsibleBreadcrumbs needs time to measure and render)
    const breadcrumbItems = await waitFor(
      () => within(breadcrumbs).getAllByRole('listitem'),
      { timeout: 3000 }
    )

    //expect at least one
    expect(
      breadcrumbItems.length,
      'There should be at least one breadcrumb item'
    ).toBeGreaterThan(0)
    //if there are two, then expect two
    if (numberOfBreadcrumbs === 2) {
      expect(
        breadcrumbItems.length,
        'There should be two breadcrumb items'
      ).toBe(2)
    }
    // expect(
    //   breadcrumbItems,
    //   `There should be ${numberOfBreadcrumbs} breadcrumbs`
    // ).toHaveLength(numberOfBreadcrumbs)
    // const breadcrumbLinks = within(breadcrumbs).getAllByRole('link')
    // expect(
    //   breadcrumbLinks,
    //   `There should be ${numberOfBreadcrumbs} links (includes disabled)`
    // ).toHaveLength(numberOfBreadcrumbs) // even if disabled or a page the role is still link
    // the first crumb should always be visible
    const firstCrumb = crumbs[0]
    const breadcrumbCurrentPage = within(breadcrumbs).getByText(firstCrumb)
    expect(breadcrumbCurrentPage, 'First crumb should be visible').toBeVisible()
    //cannot get the separator by role because it has aria-hidden
    // const breadcrumbSeparator = breadcrumbs.querySelectorAll(
    //   '[aria-hidden="true"][role="presentation"]'
    // )
    // expect(
    //   breadcrumbSeparator.length,
    //   'The number of separators should be one less than the number of breadcrumb items'
    // ).toBe(numberOfBreadcrumbs - 1)
  }
}
export const Default: StoryObj<typeof CollapsibleBreadcrumbs> = {
  args: {},
  play: createPlay({})
}
