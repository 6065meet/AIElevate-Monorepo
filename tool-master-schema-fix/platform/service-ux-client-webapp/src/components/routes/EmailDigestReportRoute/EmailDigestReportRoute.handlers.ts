import type React from 'react'
import { ExportType, type UsePageExportReturn } from '@/src/hooks/usePageExport'
import {
  applyEmailDigestReportPrintSearchParams,
  EmailDigestReportPrintRenderModes
} from '@/src/utils/emailDigestReportRenderMode'

/**
 * Handlers for EmailDigestReportRoute component
 *
 * NOTE: All navigation from this public/unauthenticated route to protected routes
 * MUST use full-page navigation (window.open in a new tab, falling back to
 * window.location.href when the popup is blocked), never TanStack Router's
 * `navigate`. In-app SPA navigation to protected routes from this unauthenticated
 * context causes the router to attempt rendering the auth-gated layout, which
 * crashes the app and shows the "please refresh" error boundary.
 */

/**
 * Handles navigation to the main dashboard.
 * Curried: accepts the target URL and returns an event handler.
 */
export const handleViewDashboard =
  (dashboardUrl: string) => (e?: React.MouseEvent) => {
    e?.preventDefault()
    const newTab = window.open(dashboardUrl, '_blank')
    if (!newTab) {
      window.location.href = dashboardUrl
    }
  }

/**
 * Triggers a PDF export of the current page, always in PDF render mode.
 */
export const handleExportPdf = (
  exportPage: UsePageExportReturn['exportPage'],
  fileName: string | null | undefined
) => {
  const url = new URL(window.location.href)

  applyEmailDigestReportPrintSearchParams(
    url,
    EmailDigestReportPrintRenderModes.pdf
  )

  exportPage({
    url: url.toString(),
    type: ExportType.PDF,
    fileName: fileName ?? undefined
  })
}

/**
 * Handles navigation to email digest preferences
 * Currently disabled as it requires authentication
 */
export const handleManagePreferences = (e: React.MouseEvent) => {
  e.preventDefault()
  // TODO: Navigate to email digest preferences when auth flow is implemented
}

/**
 * Handles navigation to support
 * Currently disabled as it requires authentication
 */
export const handleContactSupport = (e: React.MouseEvent) => {
  e.preventDefault()
  // TODO: Navigate to support when auth flow is implemented
}

/**
 * Handles row-level claim navigation from email digest report widgets.
 * Opens the protected claim flow route in a new tab; falls back to same-tab
 * full-page navigation when the popup is blocked.
 */
export const handleViewClaims = (claimUrl: string) => (e: React.MouseEvent) => {
  e.preventDefault()
  const newTab = window.open(claimUrl, '_blank')
  if (!newTab) {
    window.location.href = claimUrl
  }
}
