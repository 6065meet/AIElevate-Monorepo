import z from 'zod'

export const EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE = 'view' as const

export const EmailDigestReportPrintRenderModes = {
  capture: 'capture',
  pdf: 'pdf'
} as const

export type EmailDigestReportPrintRenderMode =
  (typeof EmailDigestReportPrintRenderModes)[keyof typeof EmailDigestReportPrintRenderModes]

export type EmailDigestReportRenderMode =
  | typeof EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE
  | EmailDigestReportPrintRenderMode

export const emailDigestReportRenderModeSearchParamSchema = z.enum([
  EmailDigestReportPrintRenderModes.capture,
  EmailDigestReportPrintRenderModes.pdf
])

type ResolveEmailDigestReportRenderModeOptions = {
  isPrintMode: boolean
  isPrintMedia: boolean
  renderMode?: EmailDigestReportPrintRenderMode
}

/**
 * Builds the route search payload required for non-screen email digest renders.
 * `print=true` keeps the existing layout contract, while `renderMode` distinguishes
 * email-image capture from PDF export.
 */
export function buildEmailDigestReportPrintSearch(
  renderMode: EmailDigestReportPrintRenderMode
): {
  print: true
  renderMode: EmailDigestReportPrintRenderMode
} {
  return {
    print: true,
    renderMode
  }
}

/**
 * Applies the non-screen email digest search params to an existing URL.
 */
export function applyEmailDigestReportPrintSearchParams(
  url: URL,
  renderMode: EmailDigestReportPrintRenderMode
): void {
  const printSearch = buildEmailDigestReportPrintSearch(renderMode)

  url.searchParams.set('print', String(printSearch.print))
  url.searchParams.set('renderMode', printSearch.renderMode)
}

/**
 * Resolves the route render mode from the current URL and print-media state.
 * Existing `?print=true` links continue to mean capture mode so report-image
 * generation remains backward compatible.
 */
export function resolveEmailDigestReportRenderMode({
  isPrintMode,
  isPrintMedia,
  renderMode
}: ResolveEmailDigestReportRenderModeOptions): EmailDigestReportRenderMode {
  if (isPrintMedia) {
    return EmailDigestReportPrintRenderModes.pdf
  }

  if (!isPrintMode) {
    return EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE
  }

  return renderMode ?? EmailDigestReportPrintRenderModes.capture
}
