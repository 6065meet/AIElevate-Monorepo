import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { LoadingAnimation } from '@/service-design-system'
import PageContent from '../../ui/PageContent'
export default observer(function IndexRoute() {
  // redirect to dashboard
  const navigate = useNavigate()

  useEffect(() => {
    navigate({
      to: '/dashboard',
      replace: true
    })
  }, [])

  return (
    <PageContent>
      <LoadingAnimation />
    </PageContent>
  )
})
