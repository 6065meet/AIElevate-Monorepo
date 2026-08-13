import { createLazyFileRoute } from '@tanstack/react-router'
import DatastoreConnectionRoute from '@/src/components/routes/DatastoreConnectionRoute/DatastoreConnectionRoute'

export const Route = createLazyFileRoute('/config/datastore-connection')({
  component: () => <DatastoreConnectionRoute isOnboarding={false} />
})
