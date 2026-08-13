import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import type { ROUTES } from '@/src/config/routeConstants'
import type { UpsertDatabaseConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore'
import type { UpsertFileShareFormStore } from '@/src/stores/EhrConnectionStore/UpsertFileShareFormStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'
import {
  confirmDiscardDatabaseConnectionEdit,
  confirmDiscardFileShareConnectionEdit,
  confirmDiscardOrganizationDetailsEdit
} from '../OrganizationEditPrompt.helpers'
import type { EditableSection } from '../OrganizationSummary.types'

type EditRouteNavigate = UseNavigateResult<typeof ROUTES.EHR_CONNECTION_EDIT>

/**
 * Handler for toggling a section into/out of edit mode via URL search params.
 * Checks all other sections for unsaved changes and prompts to discard if needed.
 */
export const handleEditSection = (
  navigate: EditRouteNavigate,
  section: EditableSection,
  isEditing: boolean,
  detailsFormStore: UpsertOrganizationDetailsFormStore | undefined,
  databaseFormStore: UpsertDatabaseConnectionFormStore | undefined,
  fileShareFormStore: UpsertFileShareFormStore | undefined
) =>
  action(async () => {
    if (section !== 'details' && detailsFormStore?.hasChanges) {
      const confirmed =
        await confirmDiscardOrganizationDetailsEdit(detailsFormStore)
      if (!confirmed) return
      detailsFormStore.reset()
    }

    if (section !== 'database' && databaseFormStore?.hasChanges) {
      const confirmed =
        await confirmDiscardDatabaseConnectionEdit(databaseFormStore)
      if (!confirmed) return
      databaseFormStore.reset()
    }

    if (section !== 'fileShare' && fileShareFormStore?.hasChanges) {
      const confirmed =
        await confirmDiscardFileShareConnectionEdit(fileShareFormStore)
      if (!confirmed) return
      fileShareFormStore.reset()
    }

    // Reset database connection test state when opening the database section for editing.
    // This ensures the form starts clean (no stale success/error UI from a previous test).
    if (section === 'database' && !isEditing) {
      databaseFormStore?.resetConnectionTest()
    }

    // Reset file share connection test state when opening the file share section for editing.
    // Mirrors the database behavior to avoid stale success/error UI from a previous test.
    if (section === 'fileShare' && !isEditing) {
      fileShareFormStore?.resetConnectionTest()
    }

    void navigate({
      search: prev => ({
        ...prev,
        [section]: isEditing ? undefined : true,
        ...(section !== 'details' ? { details: undefined } : {}),
        ...(section !== 'database' ? { database: undefined } : {}),
        ...(section !== 'fileShare' ? { fileShare: undefined } : {})
      })
    })
  })

/**
 * Handler for leaving the summary with unsaved changes.
 * Resets all editing forms that have unsaved changes.
 */
export const handleLeave = (
  detailsFormStore: UpsertOrganizationDetailsFormStore | undefined,
  databaseFormStore: UpsertDatabaseConnectionFormStore | undefined,
  fileShareFormStore: UpsertFileShareFormStore | undefined
) =>
  action(() => {
    if (detailsFormStore?.hasChanges) {
      detailsFormStore.reset()
    }
    if (databaseFormStore?.hasChanges) {
      databaseFormStore.reset()
    }
    if (fileShareFormStore?.hasChanges) {
      fileShareFormStore.reset()
    }
  })
