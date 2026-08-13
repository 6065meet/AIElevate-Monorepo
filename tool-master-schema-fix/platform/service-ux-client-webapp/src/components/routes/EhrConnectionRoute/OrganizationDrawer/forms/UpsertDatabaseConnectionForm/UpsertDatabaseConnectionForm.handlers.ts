import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import { FormValidationError } from '@/src/errors/FormValidationError'
import type { CreateOrganizationStore } from '@/src/stores/EhrConnectionStore/CreateOrganizationStore'
import type { UpsertDatabaseConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore'
import type {
  DatabaseConnectionFormField,
  DatabaseConnectionFormState
} from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore.schema'
import { confirmDiscardDatabaseConnectionEdit } from '../../OrganizationEditPrompt.helpers'

type EditRouteNavigate =
  UseNavigateResult<'/ehr-connection/2/organization/$organizationId/edit'>

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.connect' as const

/**
 * Handler for leaving the form with unsaved changes
 * Called by UnsavedChangesPrompt when user confirms discarding changes
 */
export const handleLeave = (
  formStore: UpsertDatabaseConnectionFormStore,
  createStore?: CreateOrganizationStore
) =>
  action(() => {
    if (createStore) {
      // In create mode, reset ALL wizard forms and completion state
      createStore.reset()
      createStore.resetCompletion()
    } else {
      // In edit mode, reset only this form
      formStore.reset()
    }
  })

/**
 * Generic handler for any field change
 * Uses generics to ensure type-safe field access
 */
export const handleFieldChange = <K extends DatabaseConnectionFormField>(
  store: UpsertDatabaseConnectionFormStore,
  field: K
) =>
  action((value: DatabaseConnectionFormState[K]) => {
    store.form.setValue(field, value)
  })

/**
 * Handler for canceling edit and returning to summary
 * Navigates back - form reset is handled by UnsavedChangesPrompt if needed
 */
export const handleCancel = (formStore: UpsertDatabaseConnectionFormStore) =>
  action(() => {
    if (!formStore.organizationId) {
      throw new Error('Organization ID not set')
    }

    // Navigate back to summary
    formStore.ui.navigate({
      to: '/ehr-connection/2/organization/$organizationId/edit',
      params: { organizationId: formStore.organizationId }
    })
  })

/**
 * Handler for canceling inline edit and removing the section from the editing URL params
 * Prompts for confirmation if there are unsaved changes, then resets and navigates
 */
export const handleCancelEdit = (
  formStore: UpsertDatabaseConnectionFormStore,
  navigateInEditRoute: EditRouteNavigate
) =>
  action(async () => {
    if (formStore.hasChanges) {
      const confirmed = await confirmDiscardDatabaseConnectionEdit(formStore)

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
        database: undefined
      })
    })
  })

/**
 * Handler for testing database connection
 * Validates form and tests connection, focusing first invalid field on validation failure
 */
export const handleTestConnection = (
  formStore: UpsertDatabaseConnectionFormStore
) =>
  action(async () => {
    await formStore.testConnection()
  })

/**
 * Handler for resetting the connection test state
 */
export const handleResetConnectionTest = (
  formStore: UpsertDatabaseConnectionFormStore
) =>
  action(() => {
    formStore.resetConnectionTest()
  })

/**
 * Handler for showing connection error details dialog
 */
export const handleShowConnectionErrorDetails = (
  formStore: UpsertDatabaseConnectionFormStore
) =>
  action(() => {
    const connectionErrorDetails =
      formStore.connectionTestErrorMessage ||
      formStore.t('common.errors.errorTestingConnection')

    formStore.ui.showErrorInDialog(connectionErrorDetails, {
      title: formStore.t(`${TRANS_BASE}.failure.detailsModalTitle`),
      description: formStore.t(`${TRANS_BASE}.failure.detailsModalDescription`)
    })
  })

/**
 * Handler for testing and saving database connection in edit mode
 * Runs connection test first; if successful, immediately saves and navigates.
 * If the test fails, the connection error alert is shown and no save is attempted.
 */
export const handleTestAndSave = (
  formStore: UpsertDatabaseConnectionFormStore,
  navigateInEditRoute: EditRouteNavigate
) =>
  action(async () => {
    const testSuccess = await formStore.testConnection()

    // Connection test failed (server-side) – show error alert, stop here
    if (!testSuccess) {
      return
    }

    // Test passed – proceed to save
    if (!formStore.organizationId) {
      throw new Error('Organization ID not set')
    }

    try {
      await formStore.save()

      // Show inline local success alert in summary section after save
      formStore.setSessionConnectionAlertState(true, false)

      void navigateInEditRoute({
        search: prev => ({
          ...prev,
          database: undefined
        })
      })
    } catch (error) {
      if (error instanceof FormValidationError) {
        return
      }

      // Show inline local error alert for save failures
      formStore.setSessionConnectionAlertState(false, true)
    }
  })

/**
 * Handler for saving database connection
 * Calls store's save method and shows toast on success/failure
 */
export const handleSave = (formStore: UpsertDatabaseConnectionFormStore) =>
  action(async () => {
    if (!formStore.organizationId) {
      throw new Error('Organization ID not set')
    }

    try {
      // Call store's save method
      await formStore.save()

      // Show local inline success alert
      formStore.setSessionConnectionAlertState(true, false)

      // Return success - navigation handled by component
      return true
    } catch (error) {
      // If validation error, don't show toast (field errors already visible)
      if (error instanceof FormValidationError) {
        return
      }

      // Show local inline error alert for server errors
      formStore.setSessionConnectionAlertState(false, true)
      return false
    }
  })
