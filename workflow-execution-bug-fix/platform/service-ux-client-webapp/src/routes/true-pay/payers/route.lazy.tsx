import { createLazyFileRoute } from '@tanstack/react-router'
import PayersRoute from '@/src/components/routes/TruePayRoute/PayersRoute/PayersRoute'

export const Route = createLazyFileRoute('/true-pay/payers')({
  component: PayersRoute
})
