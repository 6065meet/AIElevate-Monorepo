import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import type { UpsertApiConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertApiConnectionFormStore'
import type { UpsertDatabaseConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore'
import type { UpsertFileShareFormStore } from '@/src/stores/EhrConnectionStore/UpsertFileShareFormStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'
import {
  confirmDiscardApiConnectionEdit,
  confirmDiscardDatabaseConnectionEdit,
  confirmDiscardFileShareConnectionEdit,
  confirmDiscardOrganizationDetailsEdit
} from '../OrganizationEditPrompt.helpers'
import type { EditableSection } from '../OrganizationSummary.types'

type EditRouteNavigate =
  UseNavigateResult<'/ehr-connection/2/organization/$organizationId/edit'>

/**
 * Handler for toggling a section into/out of edit mode via URL search params.
 * Checks all other sections for unsaved changes and prompts to discard if needed.
 */
export const handleEditSection = (
  navigate: EditRouteNavigate,
  section: EditableSection,
  isEditing: boolean,
  explicitlyEditingSections: Readonly<Record<EditableSection, boolean>>,
  sectionsWithValidationErrors: Readonly<Record<EditableSection, boolean>>,
  detailsFormStore: UpsertOrganizationDetailsFormStore | undefined,
  databaseFormStore: UpsertDatabaseConnectionFormStore | undefined,
  fileShareFormStore: UpsertFileShareFormStore | undefined,
  apiConnectionFormStore: UpsertApiConnectionFormStore | undefined
) =>
  action(async () => {
    if (
      section !== 'details' &&
      explicitlyEditingSections.details &&
      !sectionsWithValidationErrors.details &&
      detailsFormStore?.hasChanges
    ) {
      const confirmed =
        await confirmDiscardOrganizationDetailsEdit(detailsFormStore)
      if (!confirmed) return
      detailsFormStore.reset()
    }

    if (
      section !== 'database' &&
      explicitlyEditingSections.database &&
      !sectionsWithValidationErrors.database &&
      databaseFormStore?.hasChanges
    ) {
      const confirmed =
        await confirmDiscardDatabaseConnectionEdit(databaseFormStore)
      if (!confirmed) return
      databaseFormStore.reset()
    }

    if (
      section !== 'fileShare' &&
      explicitlyEditingSections.fileShare &&
      !sectionsWithValidationErrors.fileShare &&
      fileShareFormStore?.hasChanges
    ) {
      const confirmed =
        await confirmDiscardFileShareConnectionEdit(fileShareFormStore)
      if (!confirmed) return
      fileShareFormStore.reset()
    }

    if (
      section !== 'apiConnection' &&
      explicitlyEditingSections.apiConnection &&
      !sectionsWithValidationErrors.apiConnection &&
      apiConnectionFormStore?.hasChanges
    ) {
      const confirmed = await confirmDiscardApiConnectionEdit(
        apiConnectionFormStore
      )
      if (!confirmed) return
      apiConnectionFormStore.reset()
    }

    // Reset database connection test state when the database section enters OR exits edit mode.
    // - Entering: gives the user a clean test session with no stale success/error UI.
    // - Exiting: prevents a session-level error (user-driven test) from persisting in the
    //   read-only summary banner after the user switches to a different section.
    //   The persisted backend error ($persistedConnectionTestErrorMessage) is unaffected.
    if (
      (section === 'database' && !isEditing) ||
      (section !== 'database' && explicitlyEditingSections.database)
    ) {
      databaseFormStore?.resetConnectionTest()
    }

    // Mirror the same enter/exit reset behavior for the file share section.
    if (
      (section === 'fileShare' && !isEditing) ||
      (section !== 'fileShare' && explicitlyEditingSections.fileShare)
    ) {
      fileShareFormStore?.resetConnectionTest()
    }

    // Mirror the same enter/exit reset behavior for the API connection section.
    if (
      (section === 'apiConnection' && !isEditing) ||
      (section !== 'apiConnection' && explicitlyEditingSections.apiConnection)
    ) {
      apiConnectionFormStore?.resetConnectionTest()
    }

    void navigate({
      search: prev => ({
        ...prev,
        [section]: isEditing ? undefined : true,
        ...(section !== 'details' ? { details: undefined } : {}),
        ...(section !== 'database' ? { database: undefined } : {}),
        ...(section !== 'fileShare' ? { fileShare: undefined } : {}),
        ...(section !== 'apiConnection' ? { apiConnection: undefined } : {})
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
  fileShareFormStore: UpsertFileShareFormStore | undefined,
  apiConnectionFormStore: UpsertApiConnectionFormStore | undefined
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
    if (apiConnectionFormStore?.hasChanges) {
      apiConnectionFormStore.reset()
    }
  })
