import { createLazyFileRoute } from '@tanstack/react-router'
import EhrConnectionRoute from '@/src/components/routes/EhrConnectionRoute/EhrConnectionRoute'

export const Route = createLazyFileRoute('/ehr-connection/2')({
  component: EhrConnectionRoute
})
