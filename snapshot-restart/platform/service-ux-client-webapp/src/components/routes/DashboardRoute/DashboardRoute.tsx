import { useMatches, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import DashboardRouteRenderer from '@/src/components/ui/Dashboard/DashboardRouteRenderer'
import Page from '@/src/components/ui/Page'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'

export default observer(() => {
  const { dashboardStore, rootStore } = useStores()
  const route = dashboardStore.getRouteConfig()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]

  // Handle print shortcut in debug mode
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const searchParams = new URLSearchParams(window.location.search)
      const isPrintMode = searchParams.get('print') === 'true'

      // Handle print shortcut (Ctrl/Cmd + P)
      if (isPrintMode) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
        event.preventDefault()
        // Redirect to the current page with print=true parameter
        const currentPath = lastMatch.pathname
        navigate({
          to: currentPath,
          search: { print: true, autoPrint: true }
        })
      }
    }
    window.addEventListener('keydown', handleKeyDown, { capture: true })

    // Remove event listeners on cleanup
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true })
    }
  }, [navigate, lastMatch])

  return (
    <Page
      breadcrumb={{
        label: t('routes.dashboard.breadcrumb'),
        navigation: ROUTES.ROOT
      }}
    >
      <DashboardRouteRenderer route={route} />
    </Page>
  )
})
