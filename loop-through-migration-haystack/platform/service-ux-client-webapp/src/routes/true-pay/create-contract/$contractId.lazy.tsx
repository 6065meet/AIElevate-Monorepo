import { createLazyFileRoute } from '@tanstack/react-router'
import { CreateContractRoute } from '@/src/components/routes/TruePayRoute/CreateContractRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(
  ROUTES.TRUE_PAY_CREATE_CONTRACT_WITH_ID
)({
  component: CreateContractRoute
})
