import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

export const Route = createFileRoute('/claim-flow/$id/$tab')({
  validateSearch: z.object({
    print: z.boolean().optional()
  })
})
