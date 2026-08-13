import * as React from 'react'
import { Suspense } from 'react'
import type { Environment } from '../environment/createEnvironment'
import type { AppRouter } from './router'

export interface IRouterDevtoolsProps {
  appRouter: AppRouter
  environment: Environment
}

// Lazy load TanStack Router Devtools only in development
const TanStackRouterDevtools = React.lazy(() =>
  import('@tanstack/react-router-devtools').then(module => ({
    default: module.TanStackRouterDevtools
    // For Embedded Mode
    // default: module.TanStackRouterDevtoolsPanel,
  }))
)

export default function RouterDevtools(props: IRouterDevtoolsProps) {
  const { environment } = props

  if (
    environment.config.PROD ||
    !environment.config.TANSTACK_ROUTER_DEV_TOOLS
  ) {
    return null
  }

  return (
    <Suspense fallback={null}>
      <TanStackRouterDevtools
        router={props.appRouter}
        position="bottom-right"
        toggleButtonProps={{ style: { transform: 'translateX(-80px)' } }}
      />
    </Suspense>
  )
}
