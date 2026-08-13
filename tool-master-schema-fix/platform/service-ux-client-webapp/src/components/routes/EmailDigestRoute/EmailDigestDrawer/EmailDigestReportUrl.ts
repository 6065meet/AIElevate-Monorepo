import type { RegisteredRouter } from '@tanstack/react-router'
import type { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import {
  buildEmailDigestReportPrintSearch,
  type EmailDigestReportPrintRenderMode
} from '@/src/utils/emailDigestReportRenderMode'

type BuildReportUrlOptions = {
  renderMode?: EmailDigestReportPrintRenderMode
}

export function buildReportUrl(
  entity: EmailDigestReportEntity,
  router: RegisteredRouter,
  options?: BuildReportUrlOptions
): string {
  const printSearch = options?.renderMode
    ? buildEmailDigestReportPrintSearch(options.renderMode)
    : {}

  const location = router.buildLocation({
    to: '/public/email-digest-report/$reportId',
    params: { reportId: entity.id },
    search: {
      access_token: entity.accessToken,
      ...printSearch
    }
  })

  return `${window.location.origin}${location.href}`
}
