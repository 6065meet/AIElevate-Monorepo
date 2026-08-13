import { createLazyFileRoute } from '@tanstack/react-router'
import CloseRoute from '@/src/components/routes/CloseRoute'

export const Route = createLazyFileRoute('/close')({
  component: CloseRoute
})
