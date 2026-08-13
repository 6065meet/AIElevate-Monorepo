import { createLazyFileRoute } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { EmailDigestDrawerLayout } from '@/src/components/routes/EmailDigestRoute/EmailDigestDrawer'

const EmailDigestCreateDrawer = observer(function EmailDigestCreateDrawer() {
  return <EmailDigestDrawerLayout />
})

export const Route = createLazyFileRoute('/email-digest/create')({
  component: EmailDigestCreateDrawer
})
