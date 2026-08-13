import { createLazyFileRoute } from '@tanstack/react-router'
import TruePayRoute from '@/src/components/routes/TruePayRoute/TruePayRoute'

export const Route = createLazyFileRoute('/true-pay')({
  component: TruePayRoute
})
