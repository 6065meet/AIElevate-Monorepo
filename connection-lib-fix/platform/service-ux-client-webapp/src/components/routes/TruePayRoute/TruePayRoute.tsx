import { Alert, Tab, TabList, TabPanel, Tabs } from '@ailevate/design-system'
import {
  Outlet,
  useLocation,
  useMatches,
  useNavigate
} from '@tanstack/react-router'
import { AlertTriangleIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import type { ValidRoutePath } from '@/src/types/router'
import PageContent from '../../ui/PageContent'
import PageContentHeader from '../../ui/PageContentHeader'
import PageHeader from '../../ui/PageHeader'

interface TruePayTab {
  labelKey: TranslationKeysWithoutInterpolations
  route: ValidRoutePath
}

/** All possible tabs with their configuration */
const ALL_TABS: TruePayTab[] = [
  {
    labelKey: 'routes.truePay.serviceList.title',
    route: '/true-pay/service-list'
  },
  {
    labelKey: 'routes.truePay.contracts.title',
    route: '/true-pay/contracts'
  },
  {
    labelKey: 'routes.truePay.payers.title',
    route: '/true-pay/payers'
  }
] as const

export default observer(function TruePayRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTypedI18n()
  const { userStore } = useStores()

  // Filter tabs based on user permissions
  const visibleTabs = useMemo(
    () =>
      ALL_TABS.filter(tab => userStore.currentUserCanAccessRoute(tab.route)),
    [userStore]
  )

  // Determine the active tab based on current route
  const activeTabId = useMemo(() => {
    const currentPath = location.pathname
    const matchingTab = visibleTabs.find(tab =>
      currentPath.startsWith(tab.route)
    )
    return matchingTab?.route ?? visibleTabs[0]?.route
  }, [location.pathname, visibleTabs])

  // Check if we're on a deeper nested route (not just the tab routes)
  const isNestedChildRoute = useMemo(() => {
    const currentPath = location.pathname
    // Check if the path is deeper than the main tab routes
    return visibleTabs.some(
      tab => currentPath.startsWith(tab.route) && currentPath !== tab.route
    )
  }, [location.pathname, visibleTabs])

  useEffect(() => {
    // if this is /true-pay, redirect to the first visible subroute
    const lastMatch = routeMatches[routeMatches.length - 1]
    const parentRouteId = '/true-pay'
    const isParentRoute = lastMatch?.routeId === parentRouteId

    if (isParentRoute && visibleTabs.length > 0) {
      const defaultSubRoute = visibleTabs[0].route
      navigate({
        to: defaultSubRoute,
        replace: true
      })
    }
  }, [routeMatches, navigate, visibleTabs])

  const handleTabChange = (key: React.Key) => {
    const selectedTab = visibleTabs.find(tab => tab.route === key)
    if (selectedTab) {
      navigate({ to: selectedTab.route })
    }
  }

  // If no tabs are visible, show an alert indicating misconfiguration
  if (visibleTabs.length === 0) {
    return (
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
        >
          {t('common.errors.noAccessDescription')}
        </Alert>
      </PageContent>
    )
  }

  // If we're on a nested child route, just render the outlet without tabs
  if (isNestedChildRoute) {
    return <Outlet />
  }

  return (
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
        className="flex-1 screen:overflow-auto pt-2"
      >
        <TabList aria-label={t('routes.truePay.title')} variant="underlined">
          {visibleTabs.map(tab => (
            <Tab key={tab.route} id={tab.route} variant="underlined">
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
  )
})
