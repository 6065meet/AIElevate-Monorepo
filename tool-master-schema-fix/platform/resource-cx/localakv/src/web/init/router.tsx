import { createRouter } from '@tanstack/react-router'
import { rootRoute } from '@/web/routes/__root'
import { indexRoute } from '@/web/routes/index'
import { secretByNameRoute } from '@/web/routes/secret.$name'
import { newSecretRoute } from '@/web/routes/secret.new'

/**
 * Application route tree.
 */
const routeTree = rootRoute.addChildren([
  indexRoute,
  newSecretRoute,
  secretByNameRoute
])

/**
 * TanStack router instance.
 */
export const router = createRouter({
  routeTree
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
