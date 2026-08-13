import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { LoadingAnimation } from '@/service-design-system'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import PageContent from '../../ui/PageContent'
export default observer(function IndexRoute() {
  // redirect to dashboard
  const navigate = useNavigate()
  const { userStore } = useStores()

  useEffect(() => {
    // Only redirect authenticated users. Unauthenticated renders of this
    // component are a transitional side-effect of RootLayout switching from
    // <LoginRoute /> to <Outlet /> mid-navigation — RootLayout handles auth.
    if (userStore.user) {
      navigate({
        to: ROUTES.DASHBOARD,
        replace: true
      })
    }
  }, [])

  return (
    <PageContent>
      <LoadingAnimation />
    </PageContent>
  )
})
