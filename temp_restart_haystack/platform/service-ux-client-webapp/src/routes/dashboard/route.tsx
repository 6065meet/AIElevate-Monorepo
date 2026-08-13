import { createFileRoute } from '@tanstack/react-router'
import z from 'zod'
import { ROUTES } from '../../config/routeConstants'

export const Route = createFileRoute(ROUTES.DASHBOARD)({
  component: RouteComponent,
  validateSearch: z.object({
    print: z.boolean().optional(),
    autoPrint: z.boolean().optional()
  })
})

function RouteComponent() {
  return <div>...</div>
}
