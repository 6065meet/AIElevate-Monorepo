import { Outlet, useLocation } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { ContractsRoute } from './ContractsRoute'
export const ContractsRouteRouter = observer(() => {
  // Check if we're on the exact contracts route (not a child route)
  const location = useLocation()
  const isExactRoute = location.pathname === '/true-pay/contracts'
  if (!isExactRoute) {
    return <Outlet />
  }
  return <ContractsRoute />
})
