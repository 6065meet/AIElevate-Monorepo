import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import type { ROUTES } from '@/src/config/routeConstants'
import { FormValidationError } from '@/src/errors/FormValidationError'
import type { UpsertFileShareFormStore } from '@/src/stores/EhrConnectionStore/UpsertFileShareFormStore'
import type {
  FileShareFormField,
  FileShareFormState
} from '@/src/stores/EhrConnectionStore/UpsertFileShareFormStore.schema'
import { confirmDiscardFileShareConnectionEdit } from '../../OrganizationEditPrompt.helpers'

type EditRouteNavigate = UseNavigateResult<typeof ROUTES.EHR_CONNECTION_EDIT>

const TRANS_BASE =
  'routes.ehrConnection.createOrganization.steps.file-share' as const

/**
 * Handler for leaving the form with unsaved changes
 */
export const handleLeave = (formStore: UpsertFileShareFormStore) =>
  action(() => {
    formStore.reset()
  })

/**
 * Generic handler for any field change
 */
export const handleFieldChange = <K extends FileShareFormField>(
  store: UpsertFileShareFormStore,
  field: K
) =>
  action((value: FileShareFormState[K]) => {
    store.form.setValue(field, value)
  })

/**
 * Handler for canceling inline edit and removing the section from the editing URL params
 */
export const handleCancelEdit = (
  formStore: UpsertFileShareFormStore,
  navigateInEditRoute: EditRouteNavigate
) =>
  action(async () => {
    if (formStore.hasChanges) {
      const confirmed = await confirmDiscardFileShareConnectionEdit(formStore)

      if (!confirmed) {
        return
      }

      formStore.reset()
    }

    void navigateInEditRoute({
      search: prev => ({
        ...prev,
        fileShare: undefined
      })
    })
  })

/**
 * Handler for testing the file share connection
 */
export const handleTestConnection = (formStore: UpsertFileShareFormStore) =>
  action(async () => {
    await formStore.testConnection()
  })

/**
 * Handler for resetting the connection test state
 */
export const handleResetConnectionTest = (
  formStore: UpsertFileShareFormStore
) =>
  action(() => {
    formStore.resetConnectionTest()
  })

/**
 * Handler for showing connection error details dialog
 */
export const handleShowConnectionErrorDetails = (
  formStore: UpsertFileShareFormStore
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
 * Handler for testing and saving file share connection in edit mode.
 * Runs connection test first; if successful, immediately saves and navigates.
 */
export const handleTestAndSave = (
  formStore: UpsertFileShareFormStore,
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

      formStore.setConnectionAlertState(true, false)

      void navigateInEditRoute({
        search: prev => ({
          ...prev,
          fileShare: undefined
        })
      })
    } catch (error) {
      if (error instanceof FormValidationError) {
        return
      }

      formStore.setConnectionAlertState(false, true)
    }
  })
