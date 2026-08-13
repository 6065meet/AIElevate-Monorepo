import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import { FormValidationError } from '@/src/errors/FormValidationError'
import type { UpsertApiConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertApiConnectionFormStore'
import type {
  ApiConnectionFormField,
  ApiConnectionFormState
} from '@/src/stores/EhrConnectionStore/UpsertApiConnectionFormStore.schema'
import { confirmDiscardApiConnectionEdit } from '../../OrganizationEditPrompt.helpers'

type EditRouteNavigate =
  UseNavigateResult<'/ehr-connection/2/organization/$organizationId/edit'>

/**
 * Generic handler for any field change on the API connection form.
 */
export const handleApiFieldChange = <K extends ApiConnectionFormField>(
  store: UpsertApiConnectionFormStore,
  field: K
) =>
  action((value: ApiConnectionFormState[K]) => {
    store.form.setValue(field, value)
  })

/**
 * Handler for resetting the connection test state so the form becomes editable again.
 */
export const handleResetApiConnectionTest = (
  store: UpsertApiConnectionFormStore
) =>
  action(() => {
    store.resetConnectionTest()
  })

/**
 * Handler for showing connection error details dialog.
 */
export const handleShowApiConnectionErrorDetails = (
  store: UpsertApiConnectionFormStore
) =>
  action(() => {
    store.showConnectionErrorDetails()
  })

/**
 * Handler for canceling inline edit and removing the section from the editing URL params.
 * Prompts for confirmation if there are unsaved changes, then resets and navigates.
 */
export const handleCancelEdit = (
  formStore: UpsertApiConnectionFormStore,
  navigateInEditRoute: EditRouteNavigate
) =>
  action(async () => {
    if (formStore.hasChanges) {
      const confirmed = await confirmDiscardApiConnectionEdit(formStore)

      if (!confirmed) {
        return
      }

      formStore.reset()
    }

    // Clear session-level test state on section cancel while preserving persisted
    // backend error state used by the read-only summary banner.
    formStore.resetConnectionTest()

    void navigateInEditRoute({
      search: prev => ({
        ...prev,
        apiConnection: undefined
      })
    })
  })

/**
 * Handler for testing the API connection and then saving on success.
 * Mirrors the database and file share test-and-save pattern.
 */
export const handleTestAndSave = (
  formStore: UpsertApiConnectionFormStore,
  navigateInEditRoute: EditRouteNavigate
) =>
  action(async () => {
    const testSuccess = await formStore.testConnection()

    if (!testSuccess) {
      return
    }

    if (!formStore.organizationId) {
      throw new Error('Organization ID not set')
    }

    try {
      await formStore.save()

      formStore.setSessionConnectionAlertState(true, false)

      void navigateInEditRoute({
        search: prev => ({
          ...prev,
          apiConnection: undefined
        })
      })
    } catch (error) {
      if (error instanceof FormValidationError) {
        return
      }

      formStore.setSessionConnectionAlertState(false, true)
    }
  })
