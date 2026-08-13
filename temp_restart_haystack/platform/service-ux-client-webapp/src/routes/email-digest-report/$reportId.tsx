import { createFileRoute } from '@tanstack/react-router'
import z from 'zod'
import { ValidationError } from '@/library-common-resources/errors/exceptions'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { ROUTES } from '@/src/config/routeConstants'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'

// Extend public query schema to support `?print=true` for the image/PDF capture mode.
// `print` is UI-only and is never forwarded to the backend validation endpoint.
const SearchSchema =
  EmailDigestDomain.validators.EmailDigestReportsPublicQuerySchema.extend({
    print: z.boolean().optional()
  })

export const Route = createFileRoute(ROUTES.EMAIL_DIGEST_REPORT)({
  validateSearch: search => SearchSchema.parse(search),
  beforeLoad: async ({ params, search }) => {
    const validationUrl = getApiUrl(
      Endpoint.GET_EMAIL_DIGEST_PUBLIC_REPORT_VALIDATE,
      { reportId: params.reportId }
    )
    const query = new URLSearchParams({ access_token: search.access_token })
    const response = await fetch(`${validationUrl}?${query.toString()}`)

    if (!response.ok) {
      throw new ValidationError('Access token invalid')
    }
  }
})
