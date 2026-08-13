import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import type { ROUTES } from '@/src/config/routeConstants'
import type { UpsertDatabaseConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'

type EditableSection = 'details' | 'database'
type EditRouteNavigate = UseNavigateResult<typeof ROUTES.EHR_CONNECTION_EDIT>

/**
 * Handler for toggling a section into/out of edit mode via URL search params
 */
export const handleEditSection = (
  navigate: EditRouteNavigate,
  section: EditableSection,
  isEditing: boolean
) =>
  action(() => {
    void navigate({
      search: prev => ({
        ...prev,
        [section]: isEditing ? undefined : true
      })
    })
  })

/**
 * Handler for leaving the summary with unsaved changes
 * Resets all editing forms that have unsaved changes
 */
export const handleLeave = (
  detailsFormStore: UpsertOrganizationDetailsFormStore | undefined,
  databaseFormStore: UpsertDatabaseConnectionFormStore | undefined
) =>
  action(() => {
    if (detailsFormStore?.hasChanges) {
      detailsFormStore.reset()
    }
    if (databaseFormStore?.hasChanges) {
      databaseFormStore.reset()
    }
  })
