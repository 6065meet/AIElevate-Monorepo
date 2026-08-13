import {
  Outlet,
  useLocation,
  useMatches,
  useNavigate
} from '@tanstack/react-router'
import { AlertTriangleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Alert, Tab, TabList, TabPanel, Tabs } from '@/service-design-system'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import type { ValidRoutePath } from '@/src/types/router'
import Page from '../../ui/Page'
import PageContent from '../../ui/PageContent'
import PageContentHeader from '../../ui/PageContentHeader'
import PageHeader from '../../ui/PageHeader'

const TruePayRouteSelectors = TestSelectors.pages.TruePayRouteSelectors

const TAB_SELECTOR_KEYS: Partial<Record<ValidRoutePath, string>> = {
  [ROUTES.TRUE_PAY_STANDARD_CHARGES]:
    TruePayRouteSelectors.tabs.standardChargesTabKey,
  [ROUTES.TRUE_PAY_CONTRACTS]: TruePayRouteSelectors.tabs.contractsTabKey,
  [ROUTES.TRUE_PAY_PAYERS]: TruePayRouteSelectors.tabs.payersTabKey
}

interface TruePayTab {
  labelKey: TranslationKeysWithoutInterpolations
  route: ValidRoutePath
}

/** All possible tabs with their configuration */
const ALL_TABS: TruePayTab[] = [
  {
    labelKey: 'routes.truePay.standardCharges.title',
    route: ROUTES.TRUE_PAY_STANDARD_CHARGES
  },
  {
    labelKey: 'routes.truePay.contracts.title',
    route: ROUTES.TRUE_PAY_CONTRACTS
  },
  {
    labelKey: 'routes.truePay.payers.title',
    route: ROUTES.TRUE_PAY_PAYERS
  }
] as const

export default observer(function TruePayRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTypedI18n()
  const { rbacStore } = useStores()

  // Filter tabs based on user permissions
  const visibleTabs = useMemo(
    () => ALL_TABS.filter(tab => rbacStore.userCanAccessRoute(tab.route)),
    [rbacStore]
  )

  // Determine the active tab based on current route
  const activeTabId = useMemo(() => {
    const currentPath = location.pathname
    const matchingTab = visibleTabs.find(tab =>
      currentPath.startsWith(tab.route)
    )
    return matchingTab?.route ?? visibleTabs[0]?.route
  }, [location.pathname, visibleTabs])

  useEffect(() => {
    // if this is /true-pay, redirect to the first visible subroute
    const lastMatch = routeMatches[routeMatches.length - 1]
    const parentRouteId: ValidRoutePath = ROUTES.TRUE_PAY
    const isParentRoute = lastMatch?.routeId === parentRouteId

    if (isParentRoute && visibleTabs.length > 0) {
      const defaultSubRoute = visibleTabs[0].route
      navigate({
        to: defaultSubRoute,
        replace: true
      })
    }
  }, [routeMatches, navigate, visibleTabs])

  // Check if we're on a tab route or a child of a tab route (like a drawer)
  const lastMatch = routeMatches[routeMatches.length - 1]
  const isTab = ALL_TABS.some(tab => tab.route === lastMatch.routeId)
  const isChildOfTab = ALL_TABS.some(tab =>
    lastMatch.routeId.startsWith(`${tab.route}/`)
  )

  // If we're not on a tab route or a child of a tab, render the child route directly
  // but still wrap with Page to provide parent breadcrumb
  if (!isTab && !isChildOfTab) {
    return (
      <Page
        breadcrumb={{
          label: t('routes.truePay.title'),
          navigation: ROUTES.TRUE_PAY,
          order: -1
        }}
      >
        <PageContent className="p-0 screen:p-0">
          <Outlet />
        </PageContent>
      </Page>
    )
  }

  const handleTabChange = (key: React.Key) => {
    const selectedTab = visibleTabs.find(tab => tab.route === key)
    if (selectedTab) {
      navigate({ to: selectedTab.route })
    }
  }

  // If no tabs are visible, show an alert indicating misconfiguration
  if (visibleTabs.length === 0) {
    return (
      <Page
        breadcrumb={{
          label: t('routes.truePay.title'),
          navigation: ROUTES.TRUE_PAY
        }}
      >
        <PageContent>
          <PageContentHeader>
            <PageHeader
              title={t('routes.truePay.title')}
              instructions={t('routes.truePay.description')}
            />
          </PageContentHeader>
          <Alert
            variant="warn"
            icon={<AlertTriangleIcon className="w-4 h-4" />}
            header={t('common.errors.noAccessTitle')}
            data-testid={TruePayRouteSelectors.noAccess.containerKey}
          >
            {t('common.errors.noAccessDescription')}
          </Alert>
        </PageContent>
      </Page>
    )
  }

  return (
    <Page
      breadcrumb={{
        label: t('routes.truePay.title'),
        navigation: ROUTES.TRUE_PAY
      }}
    >
      <PageContent>
        <PageContentHeader>
          <PageHeader
            title={t('routes.truePay.title')}
            instructions={t('routes.truePay.description')}
          />
        </PageContentHeader>
        <Tabs
          selectedKey={activeTabId}
          onSelectionChange={handleTabChange}
          className="flex-1 screen:overflow-auto py-2"
        >
          <TabList
            aria-label={t('routes.truePay.title')}
            variant="underlined"
            testIdKey={TruePayRouteSelectors.tabs.tabListKey}
          >
            {visibleTabs.map(tab => (
              <Tab
                key={tab.route}
                id={tab.route}
                variant="underlined"
                testIdKey={TAB_SELECTOR_KEYS[tab.route]}
              >
                {t(tab.labelKey)}
              </Tab>
            ))}
          </TabList>
          {visibleTabs.map(tab => (
            <TabPanel
              key={tab.route}
              id={tab.route}
              className="flex-1 screen:overflow-auto"
            >
              <Outlet />
            </TabPanel>
          ))}
        </Tabs>
      </PageContent>
    </Page>
  )
})
