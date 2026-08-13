import { createRouter } from '@tanstack/react-router'
import PageNotFound from '@/src/components/ui/PageNotFound'
import type { RouterContext } from '@/src/types/router'
import { routeTree } from './routeTree.gen'

export type AppRouter = typeof router

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter
  }
}

// Create a new router instance
export const router = createRouter({
  routeTree,
  context: {
    // Assertion required: TanStack Router's documented pattern — the real
    // rootStore is injected via RouterProvider context at render time, but the
    // context type cannot be nullable without polluting every route.
    rootStore: undefined as unknown as RouterContext['rootStore']
  },
  defaultNotFoundComponent: () => {
    return <PageNotFound />
  }
})
