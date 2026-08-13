import { createLazyFileRoute } from '@tanstack/react-router'
import ConfigRoute from '@/src/components/routes/ConfigRoute'

export const Route = createLazyFileRoute('/config')({
  component: ConfigRoute
})
