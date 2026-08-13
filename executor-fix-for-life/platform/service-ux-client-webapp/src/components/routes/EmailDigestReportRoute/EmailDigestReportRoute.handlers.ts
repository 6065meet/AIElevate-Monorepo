import { action } from 'mobx'
import type React from 'react'
import { ROUTES } from '@/src/config/routeConstants'

/**
 * Handlers for EmailDigestReportRoute component
 */

/**
 * Handles navigation to the main dashboard
 */
export const handleViewDashboard = action(() => {
  window.location.href = ROUTES.ROOT
})

/**
 * Handles navigation to email digest preferences
 * Currently disabled as it requires authentication
 */
export const handleManagePreferences = action((e: React.MouseEvent) => {
  e.preventDefault()
  // TODO: Navigate to email digest preferences when auth flow is implemented
})

/**
 * Handles navigation to support
 * Currently disabled as it requires authentication
 */
export const handleContactSupport = action((e: React.MouseEvent) => {
  e.preventDefault()
  // TODO: Navigate to support when auth flow is implemented
})
