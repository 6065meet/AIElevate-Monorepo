import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import type { ROUTES } from '@/src/config/routeConstants'
import type { UpsertDatabaseConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'
import {
  confirmDiscardDatabaseConnectionEdit,
  confirmDiscardOrganizationDetailsEdit
} from '../OrganizationEditPrompt.helpers'
import type { EditableSection } from '../OrganizationSummary.types'

type EditRouteNavigate = UseNavigateResult<typeof ROUTES.EHR_CONNECTION_EDIT>

/**
 * Handler for toggling a section into/out of edit mode via URL search params
 */
export const handleEditSection = (
  navigate: EditRouteNavigate,
  section: EditableSection,
  isEditing: boolean,
  detailsFormStore: UpsertOrganizationDetailsFormStore | undefined,
  databaseFormStore: UpsertDatabaseConnectionFormStore | undefined
) =>
  action(async () => {
    const otherSection: EditableSection =
      section === 'details' ? 'database' : 'details'

    if (otherSection === 'details' && detailsFormStore?.hasChanges) {
      const confirmed =
        await confirmDiscardOrganizationDetailsEdit(detailsFormStore)

      if (!confirmed) {
        return
      }

      detailsFormStore.reset()
    }

    if (otherSection === 'database' && databaseFormStore?.hasChanges) {
      const confirmed =
        await confirmDiscardDatabaseConnectionEdit(databaseFormStore)

      if (!confirmed) {
        return
      }

      databaseFormStore.reset()
    }

    void navigate({
      search: prev => ({
        ...prev,
        [section]: isEditing ? undefined : true,
        [otherSection]: undefined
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
