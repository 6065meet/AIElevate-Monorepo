import { createFileRoute } from '@tanstack/react-router'
import z from 'zod'

export const Route = createFileRoute('/dashboard-print')({
  component: RouteComponent,
  validateSearch: z.object({
    autoPrint: z.boolean().optional()
  })
})

function RouteComponent() {
  return <div>...</div>
}
