import { Outlet, useLocation } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { ContractsRoute } from './ContractsRoute'

export const ContractsRouteRouter = observer(() => {
  // Check if we're on the exact contracts route (not a child route)
  const location = useLocation()
  const isExactRoute = location.pathname === ROUTES.TRUE_PAY_CONTRACTS
  if (!isExactRoute) {
    return <Outlet />
  }
  return <ContractsRoute />
})
