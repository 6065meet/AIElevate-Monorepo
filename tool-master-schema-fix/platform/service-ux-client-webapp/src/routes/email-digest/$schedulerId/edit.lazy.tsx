import {
  createLazyFileRoute,
  useMatches,
  useNavigate,
  useSearch
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { EmailDigestDrawerLayout } from '@/src/components/routes/EmailDigestRoute/EmailDigestDrawer'
import type { EmailDigestDrawerTab } from '@/src/components/routes/EmailDigestRoute/EmailDigestDrawer/EmailDigestDrawerLayout.constants'

export const Route = createLazyFileRoute('/email-digest/$schedulerId/edit')({
  component: EditSchedulerRoute
})

function EditSchedulerRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { schedulerId } = Route.useParams()
  const search = useSearch({ strict: false })

  const activeRouteId = routeMatches[routeMatches.length - 1]?.routeId

  useEffect(() => {
    if (activeRouteId === '/email-digest/$schedulerId/edit') {
      navigate({
        to: '/email-digest/$schedulerId/edit/details',
        params: { schedulerId },
        replace: true
      })
    }
  }, [activeRouteId, navigate, schedulerId])

  const tabByRouteId: Partial<Record<string, EmailDigestDrawerTab>> = {
    '/email-digest/$schedulerId/edit': 'details',
    '/email-digest/$schedulerId/edit/details': 'details',
    '/email-digest/$schedulerId/edit/reports': 'reports'
  }

  const tab: EmailDigestDrawerTab = tabByRouteId[activeRouteId] ?? 'details'
  const initialEditMode =
    activeRouteId === '/email-digest/$schedulerId/edit/details' &&
    search.mode === 'edit'

  return (
    <EmailDigestDrawerLayout
      schedulerId={schedulerId}
      tab={tab}
      initialEditMode={initialEditMode}
    />
  )
}
