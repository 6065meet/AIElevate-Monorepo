import { isPrintRoute } from '@/src/libs/helpers/isPrintRoute'
import {
  EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE,
  type EmailDigestReportPrintRenderMode,
  type EmailDigestReportRenderMode,
  resolveEmailDigestReportRenderMode
} from '@/src/utils/emailDigestReportRenderMode'

type ResolveEmailDigestReportRouteStateOptions = {
  pathname: string
  search: string
  isPrintMedia: boolean
  print?: boolean
  renderMode?: EmailDigestReportPrintRenderMode
}

type EmailDigestReportRouteState = {
  reportRenderMode: EmailDigestReportRenderMode
  isPrintMode: boolean
  pageClassName: string
  contentWidthClassName: string
}

/**
 * Resolves the public email digest report route state from URL and print-media inputs.
 */
export function resolveEmailDigestReportRouteState({
  pathname,
  search,
  isPrintMedia,
  print,
  renderMode
}: ResolveEmailDigestReportRouteStateOptions): EmailDigestReportRouteState {
  const routeIsPrintMode =
    print === true || isPrintRoute(pathname, search) || isPrintMedia

  const reportRenderMode = resolveEmailDigestReportRenderMode({
    isPrintMode: routeIsPrintMode,
    isPrintMedia,
    renderMode
  })

  const isPrintMode = reportRenderMode !== EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE

  return {
    reportRenderMode,
    isPrintMode,
    pageClassName: isPrintMode
      ? 'email-digest-report-page light bg-white px-0 pt-0'
      : 'email-digest-report-page light min-h-screen bg-gray-200 px-8 pt-8',
    contentWidthClassName: isPrintMode
      ? 'mx-auto max-w-2xl'
      : 'mx-auto max-w-4xl'
  }
}
