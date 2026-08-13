import { Outlet, useMatches, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import Page from '../../ui/Page'
import PageContent from '../../ui/PageContent'
import ConfigRouteSubmenu from './ConfigRouteSubmenu'

export default observer(function ConfigRoute() {
  const stores = useStores()
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { t } = useTranslation()

  useEffect(() => {
    stores.sidebarStore.setSubpanelContent(ConfigRouteSubmenu)

    // if this is /config, redirect to the first subroute, ROUTES.STATUS
    const lastMatch = routeMatches[routeMatches.length - 1]
    const isConfigRoute = lastMatch.routeId === ROUTES.CONFIG
    if (isConfigRoute) {
      navigate({
        to: ROUTES.STATUS,
        replace: true
      })
    }

    // Clear content when this component is unmounted
    return () => {
      stores.sidebarStore.clearSubpanelContent()
    }
  }, [routeMatches, navigate])

  return (
    <Page
      breadcrumb={{
        label: t('routes.config.title'),
        navigation: ROUTES.CONFIG,
        showLink: false,
        order: -1
      }}
    >
      <PageContent className="p-0 screen:p-0">
        <Outlet />
      </PageContent>
    </Page>
  )
})
