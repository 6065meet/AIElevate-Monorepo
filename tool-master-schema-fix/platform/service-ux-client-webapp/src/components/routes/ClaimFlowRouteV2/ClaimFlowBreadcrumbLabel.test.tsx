import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import ContextStores from '@/src/contexts/ContextStores'
import { LoaderStore } from '@/src/stores/LoaderStore'
import { createTestContext } from '@/src/test/createTestContext'
import ClaimFlowBreadcrumbLabel from './ClaimFlowBreadcrumbLabel'

describe('ClaimFlowBreadcrumbLabel', () => {
  const testContext = createTestContext()

  function getBreadcrumbIdDisplay(kind: 'claim' | 'encounter' | 'serviceLine') {
    const key = formatTestIdKey(ClaimFlowRouteSelectors.breadcrumbIdKeyFormat, {
      kind
    })

    const element = document.querySelector(
      `[data-testid="${ClaimFlowRouteSelectors.breadcrumbId}"][data-testid-key="${key}"]`
    )

    if (!(element instanceof HTMLElement)) {
      throw new Error(`Expected breadcrumb id display for ${kind}`)
    }

    return element
  }

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('renders the claim-flow loading label while the loader is active', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: 'CLM-123'
    }

    store.loader.setIsLoading(true)

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <ClaimFlowBreadcrumbLabel
          kind="claim"
          store={store}
          fallbackLabel="Claim not found"
          minLoadTime={0}
        />
      </ContextStores.Provider>
    )

    const prefixDisplay = screen.getByText('CLM-')
    const breadcrumbIdDisplay = getBreadcrumbIdDisplay('claim')
    const skeleton = within(breadcrumbIdDisplay).getByTestId('skeleton--root')

    expect(prefixDisplay).toBeInTheDocument()
    expect(prefixDisplay.parentElement).toHaveClass(
      'ailevate-stack',
      'items-center',
      'flex'
    )
    expect(breadcrumbIdDisplay).toHaveClass(
      'ailevate-stack',
      'items-center',
      'flex'
    )
    expect(skeleton).toHaveClass('h-6', 'w-[70px]', 'shrink-0')
    expect(
      screen.getByText(content => content.includes('Loading'))
    ).toBeInTheDocument()
  })

  it('renders the fallback label for not-found errors', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: 'ENC-123'
    }

    store.loader.setError(new NotFoundError('Encounter not found'))

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <ClaimFlowBreadcrumbLabel
          kind="encounter"
          store={store}
          fallbackLabel="Encounter not found"
          minLoadTime={0}
        />
      </ContextStores.Provider>
    )

    expect(screen.getByText('Encounter not found')).toBeInTheDocument()
  })

  it('renders the formatted service label when resolved', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: 'SVC-123'
    }

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <ClaimFlowBreadcrumbLabel
          kind="serviceLine"
          store={store}
          fallbackLabel="Service line not found"
          minLoadTime={0}
        />
      </ContextStores.Provider>
    )

    const prefixDisplay = screen.getByText('SL-')
    const breadcrumbIdDisplay = getBreadcrumbIdDisplay('serviceLine')

    expect(prefixDisplay).toBeInTheDocument()
    expect(prefixDisplay.parentElement).toHaveClass(
      'ailevate-stack',
      'items-baseline',
      'flex'
    )
    expect(breadcrumbIdDisplay).toHaveTextContent('123')
    expect(breadcrumbIdDisplay).toHaveClass(
      'ailevate-stack',
      'items-baseline',
      'flex'
    )
  })

  it('uses an explicit displayId override when provided', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: undefined
    }

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <ClaimFlowBreadcrumbLabel
          kind="encounter"
          store={store}
          displayId="ENC-456"
          minLoadTime={0}
        />
      </ContextStores.Provider>
    )

    expect(screen.getByText('ENC-')).toBeInTheDocument()
    expect(getBreadcrumbIdDisplay('encounter')).toHaveTextContent('456')
  })
})
