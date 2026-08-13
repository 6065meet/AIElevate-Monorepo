import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ClaimFlowServiceOverviewCardSelectors } from '@/library-common-resources/testing/selectors/webapp'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { CardSelectors } from '@/service-design-system/selectors/components'
import { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { ClaimFlowServiceOverviewCard } from './ClaimFlowServiceOverviewCard'

function setGetterValue<T>(
  target: object,
  propertyName: string,
  value: T
): void {
  Object.defineProperty(target, propertyName, {
    configurable: true,
    get: () => value
  })
}

function createRouteStore(overrides: {
  serviceHeadline: string
  overviewCardIssueItems: CommonDomain.DenialCodeItem[]
}): ClaimFlowServiceDetailsRouteStore {
  const routeStore: ClaimFlowServiceDetailsRouteStore = Object.create(
    ClaimFlowServiceDetailsRouteStore.prototype
  )

  setGetterValue(routeStore, 'serviceHeadline', overrides.serviceHeadline)
  setGetterValue(
    routeStore,
    'overviewCardIssueItems',
    overrides.overviewCardIssueItems
  )

  return routeStore
}

function buildOverviewIssueItem(
  overrides?: Partial<CommonDomain.DenialCodeItem>
): CommonDomain.DenialCodeItem {
  return {
    code: 'CO-4',
    description:
      'Service billed is inconsistent with the diagnosis code on the claim',
    count: 1,
    ...overrides
  }
}

function getTagForCode(code: string): HTMLElement {
  const tag = screen.getByText(code).closest<HTMLElement>('[data-variant]')

  if (!tag) {
    throw new Error(`No tag element found for code "${code}"`)
  }

  return tag
}

describe('ClaimFlowServiceOverviewCard', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('renders the service headline and overview issue rows', () => {
    const routeStore = createRouteStore({
      serviceHeadline:
        '99214 - Office visit, established patient, moderate complexity',
      overviewCardIssueItems: [
        buildOverviewIssueItem(),
        buildOverviewIssueItem({
          code: 'M-76',
          description:
            'Missing or incomplete information. Provider documentation does not support visit level'
        }),
        buildOverviewIssueItem({
          code: 'N130',
          description: 'This is a neutral informational code'
        })
      ]
    })

    render(<ClaimFlowServiceOverviewCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.getByTestId(CardSelectors.container)).toHaveAttribute(
      'data-testid-key',
      ClaimFlowServiceOverviewCardSelectors.containerKey
    )
    expect(
      screen.getByText(
        '99214 - Office visit, established patient, moderate complexity'
      )
    ).toBeInTheDocument()
    expect(screen.getByText('CO-4')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Service billed is inconsistent with the diagnosis code on the claim'
      )
    ).toBeInTheDocument()
    expect(screen.getByText('M-76')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Missing or incomplete information. Provider documentation does not support visit level'
      )
    ).toBeInTheDocument()
    expect(screen.getByText('N130')).toBeInTheDocument()
    expect(
      screen.getByText('This is a neutral informational code')
    ).toBeInTheDocument()

    // DenialCodes maps the code prefix to its colour: CO → error, M → yellow,
    // everything else → outline.
    expect(getTagForCode('CO-4')).toHaveAttribute('data-variant', 'error')
    expect(getTagForCode('M-76')).toHaveAttribute('data-variant', 'yellow')
    expect(getTagForCode('N130')).toHaveAttribute('data-variant', 'outline')
  })

  it('surfaces a "(n)" suffix for grouped duplicate codes and omits it for singletons', () => {
    const routeStore = createRouteStore({
      serviceHeadline: 'G0444 - Annual Depression Screening, 5-15 Min',
      overviewCardIssueItems: [
        buildOverviewIssueItem({ code: 'CO234', count: 2 }),
        buildOverviewIssueItem({ code: 'M15', count: 1 })
      ]
    })

    render(<ClaimFlowServiceOverviewCard routeStore={routeStore} />, {
      wrapper
    })

    // Grouped duplicate code shows the count; the singleton does not.
    expect(getTagForCode('CO234')).toHaveTextContent('CO234 (2)')
    expect(getTagForCode('M15')).toHaveTextContent('M15')
    expect(getTagForCode('M15')).not.toHaveTextContent('(1)')
  })

  it('renders an empty state when no overview issues are available', () => {
    const routeStore = createRouteStore({
      serviceHeadline:
        '99214 - Office visit, established patient, moderate complexity',
      overviewCardIssueItems: []
    })

    render(<ClaimFlowServiceOverviewCard routeStore={routeStore} />, {
      wrapper
    })

    expect(
      screen.getByText(
        'No service-level issues are available for this service line.'
      )
    ).toBeInTheDocument()
  })
})
