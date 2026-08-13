import { createLazyFileRoute } from '@tanstack/react-router'
import DatastoreConnectionRoute from '@/src/components/routes/DatastoreConnectionRoute/DatastoreConnectionRoute'
import { ROUTES } from '@/src/routes/config/routeConstants'

export const Route = createLazyFileRoute(ROUTES.DATASTORE_CONNECTION)({
  component: () => <DatastoreConnectionRoute isOnboarding={false} />
})
