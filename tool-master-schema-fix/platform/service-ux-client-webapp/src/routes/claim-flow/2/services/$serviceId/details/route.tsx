import { createFileRoute } from '@tanstack/react-router'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'

export const Route = createFileRoute(
  '/claim-flow/2/services/$serviceId/details'
)({
  validateSearch: CommonDomain.validators.ServiceScopedByIdQuerySchema
})
