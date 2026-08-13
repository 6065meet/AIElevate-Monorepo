import { createFileRoute } from '@tanstack/react-router'
import z from 'zod'

export const Route = createFileRoute('/dashboard')({
  component: RouteComponent,
  validateSearch: z.object({
    print: z.boolean().or(z.literal('preview')).optional(),
    autoPrint: z.boolean().optional()
  })
})

function RouteComponent() {
  return <div>...</div>
}
