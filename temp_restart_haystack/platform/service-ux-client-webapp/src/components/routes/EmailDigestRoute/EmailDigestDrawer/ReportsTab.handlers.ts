import type { useRouter } from '@tanstack/react-router'
import type { RowClickedEvent } from 'ag-grid-community'
import type { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import { buildReportUrl } from './ReportActionsCell'

/**
 * Handles row click events on the Generated Reports grid.
 * Opens the report page in a new tab.
 */
export function handleRowClick(router: ReturnType<typeof useRouter>) {
  return (event: RowClickedEvent<EmailDigestReportEntity>): void => {
    if (event.data) {
      window.open(buildReportUrl(event.data, router), '_blank')
    }
  }
}
