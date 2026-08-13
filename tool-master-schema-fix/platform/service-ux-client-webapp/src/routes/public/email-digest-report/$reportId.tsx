import { createFileRoute } from '@tanstack/react-router'
import { ValidationError } from '@/library-common-resources/errors/exceptions'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'
import { emailDigestReportRenderModeSearchParamSchema } from '@/src/utils/emailDigestReportRenderMode'
import { printSearchParamSchema } from '@/src/utils/printSearchParamSchema'

// Extend public query schema to support non-screen email digest renders.
// `print` and `renderMode` are UI-only and are never forwarded to the backend
// validation endpoint.
const SearchSchema =
  EmailDigestDomain.validators.EmailDigestReportsPublicQuerySchema.extend({
    print: printSearchParamSchema.optional(),
    renderMode: emailDigestReportRenderModeSearchParamSchema.optional()
  })

export const Route = createFileRoute('/public/email-digest-report/$reportId')({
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
