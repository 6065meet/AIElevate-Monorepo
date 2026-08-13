import { createFileRoute, redirect } from '@tanstack/react-router'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { emailDigestReportRenderModeSearchParamSchema } from '@/src/utils/emailDigestReportRenderMode'
import { printSearchParamSchema } from '@/src/utils/printSearchParamSchema'

const SearchSchema =
  EmailDigestDomain.validators.EmailDigestReportsPublicQuerySchema.extend({
    print: printSearchParamSchema.optional(),
    renderMode: emailDigestReportRenderModeSearchParamSchema.optional()
  })

export const Route = createFileRoute('/email-digest-report/$reportId')({
  validateSearch: search => SearchSchema.parse(search),
  beforeLoad: ({ params, search }) => {
    throw redirect({
      to: '/public/email-digest-report/$reportId',
      params: { reportId: params.reportId },
      search,
      replace: true
    })
  }
})
