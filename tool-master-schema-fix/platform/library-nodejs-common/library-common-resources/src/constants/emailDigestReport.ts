/**
 * Runtime readiness marker contract for email digest report screenshots.
 *
 * The client webapp renders this hidden data attribute only when the
 * email-digest-report page is fully mounted and ready to be captured.
 * The report-generator service waits for the corresponding selector in
 * Puppeteer before taking the screenshot, which prevents flaky captures
 * caused by racing React render/hydration.
 */
export const EMAIL_DIGEST_REPORT_READY_DATA_ATTRIBUTE =
  'data-email-digest-report-ready' as const

export const EMAIL_DIGEST_REPORT_READY_VALUE = 'true' as const

export const EMAIL_DIGEST_REPORT_READY_SELECTOR =
  `[${EMAIL_DIGEST_REPORT_READY_DATA_ATTRIBUTE}="${EMAIL_DIGEST_REPORT_READY_VALUE}"]` as const

export const EMAIL_DIGEST_REPORT_READY_MARKER_PROPS = {
  [EMAIL_DIGEST_REPORT_READY_DATA_ATTRIBUTE]: EMAIL_DIGEST_REPORT_READY_VALUE
} as const
