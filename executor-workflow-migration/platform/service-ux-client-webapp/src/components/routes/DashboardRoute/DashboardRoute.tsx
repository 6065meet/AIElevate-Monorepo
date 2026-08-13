import { useMatches, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import DashboardRouteRenderer from '@/src/components/ui/Dashboard/DashboardRouteRenderer'
import { useStores } from '@/src/hooks/useStores'

export default observer(() => {
  const { dashboardStore } = useStores()
  const navigate = useNavigate()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]
  const route = dashboardStore.getRouteConfig()

  // Handle print detection
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const searchParams = new URLSearchParams(window.location.search)
      const isPrintMode = searchParams.get('print') === 'true'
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
  }, [window.location, navigate])
  return <DashboardRouteRenderer route={route} />
})
