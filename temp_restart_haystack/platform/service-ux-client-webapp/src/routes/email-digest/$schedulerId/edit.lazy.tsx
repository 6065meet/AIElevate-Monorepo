import {
  createLazyFileRoute,
  useMatches,
  useNavigate,
  useSearch
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { EmailDigestDrawerLayout } from '@/src/components/routes/EmailDigestRoute/EmailDigestDrawer'
import type { EmailDigestDrawerTab } from '@/src/components/routes/EmailDigestRoute/EmailDigestDrawer/EmailDigestDrawerLayout.constants'
import type { EmailDigestDetailsUrlState } from '@/src/components/routes/EmailDigestRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.EMAIL_DIGEST_EDIT)({
  component: EditSchedulerRoute
})

function EditSchedulerRoute() {
  const routeMatches = useMatches()
  const navigate = useNavigate()
  const { schedulerId } = Route.useParams()
  const search = useSearch({ strict: false }) as EmailDigestDetailsUrlState

  const activeRouteId = routeMatches[routeMatches.length - 1]?.routeId

  useEffect(() => {
    if (activeRouteId === ROUTES.EMAIL_DIGEST_EDIT) {
      navigate({
        to: ROUTES.EMAIL_DIGEST_EDIT_DETAILS,
        params: { schedulerId },
        replace: true
      })
    }
  }, [activeRouteId, navigate, schedulerId])

  const tabByRouteId: Partial<Record<string, EmailDigestDrawerTab>> = {
    [ROUTES.EMAIL_DIGEST_EDIT]: 'details',
    [ROUTES.EMAIL_DIGEST_EDIT_DETAILS]: 'details',
    [ROUTES.EMAIL_DIGEST_EDIT_REPORTS]: 'reports'
  }

  const tab: EmailDigestDrawerTab = tabByRouteId[activeRouteId] ?? 'details'
  const initialEditMode =
    activeRouteId === ROUTES.EMAIL_DIGEST_EDIT_DETAILS && search.mode === 'edit'

  return (
    <EmailDigestDrawerLayout
      schedulerId={schedulerId}
      tab={tab}
      initialEditMode={initialEditMode}
    />
  )
}
