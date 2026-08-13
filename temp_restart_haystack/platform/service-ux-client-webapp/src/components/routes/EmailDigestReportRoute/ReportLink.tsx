import type React from 'react'
import { handleViewClaims } from './EmailDigestReportRoute.handlers'

interface ReportLinkProps {
  href: string
  /** data-testid value */
  testId?: string
  children: React.ReactNode
  /**
   * 'header' — inline link in widget header rows (no top margin push).
   * 'panel'  — link pushed to the bottom of a flex-column card panel (mt-auto + pt-3).
   */
  variant?: 'header' | 'panel'
  /**
   * Override the default onClick handler. Defaults to handleViewClaims(href),
   * which opens the link in a new tab (falling back to same-tab full-page
   * navigation when the popup is blocked) to bypass the unauthenticated SPA context.
   */
  onClick?: (e: React.MouseEvent) => void
}

/**
 * Reusable navigation link for the public email digest report page.
 * All links open in a new tab (window.open), falling back to same-tab full-page
 * navigation when the popup is blocked, to avoid mixing the unauthenticated SPA
 * context with protected routes.
 */
export function ReportLink({
  href,
  testId,
  children,
  variant = 'header',
  onClick
}: ReportLinkProps) {
  const panelClass = variant === 'panel' ? 'mt-auto pt-3 ' : ''
  return (
    <a
      data-testid={testId}
      href={href}
      onClick={onClick ?? handleViewClaims(href)}
      className={`${panelClass}flex items-center gap-1 text-sm font-medium text-gray-700 underline`}
    >
      {children}
      <span aria-hidden="true">›</span>
    </a>
  )
}
