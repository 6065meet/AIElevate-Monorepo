import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { ROUTES } from '@/src/config/routeConstants'
import { FormValidationError } from '@/src/errors/FormValidationError'
import type { CreateOrganizationStore } from '@/src/stores/EhrConnectionStore/CreateOrganizationStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'
import type {
  OrganizationDetailsFormField,
  OrganizationDetailsFormState
} from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore.schema'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'

type EditRouteNavigate = UseNavigateResult<typeof ROUTES.EHR_CONNECTION_EDIT>

const TRANS_BASE = 'routes.ehrConnection.editOrganization' as const

/**
 * Handler for leaving the form with unsaved changes
 * Called by UnsavedChangesPrompt when user confirms discarding changes
 */
export const handleLeave = (
  formStore: UpsertOrganizationDetailsFormStore,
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
export const handleFieldChange = <K extends OrganizationDetailsFormField>(
  store: UpsertOrganizationDetailsFormStore,
  field: K
) =>
  action((value: OrganizationDetailsFormState[K]) => {
    store.form.setValue(field, value)
  })

/**
 * Handler for canceling edit and returning to summary
 * Navigates back - form reset is handled by UnsavedChangesPrompt if needed
 */
export const handleCancel = (formStore: UpsertOrganizationDetailsFormStore) =>
  action(() => {
    if (!formStore.organizationId) {
      throw new Error('Organization ID not set')
    }

    // Navigate back to summary
    formStore.ui.navigate({
      to: ROUTES.EHR_CONNECTION_EDIT,
      params: { organizationId: formStore.organizationId }
    })
  })

/**
 * Handler for canceling inline edit and removing the section from the editing URL params
 * Prompts for confirmation if there are unsaved changes, then resets and navigates
 */
export const handleCancelEdit = (
  formStore: UpsertOrganizationDetailsFormStore,
  navigate: EditRouteNavigate
) =>
  action(async () => {
    if (formStore.hasChanges) {
      const confirmed = await formStore.ui.showConfirm(
        formStore.t(
          'routes.ehrConnection.editOrganization.unsavedChanges.message'
        ),
        {
          title: formStore.t(
            'routes.ehrConnection.editOrganization.unsavedChanges.title'
          ),
          confirmLabel: formStore.t(
            'routes.ehrConnection.editOrganization.unsavedChanges.discard'
          ),
          cancelLabel: formStore.t('common.labels.cancel')
        }
      )

      if (!confirmed) {
        return
      }

      formStore.reset()
    }

    void navigate({
      search: prev => ({
        ...prev,
        details: undefined
      })
    })
  })

/**
 * Handler for saving organization details
 * Calls store's save method and shows toast on success/failure
 */
export const handleSave = (
  formStore: UpsertOrganizationDetailsFormStore,
  formId: string
) =>
  action(async () => {
    if (!formStore.organizationId) {
      throw new Error('Organization ID not set')
    }

    try {
      // Call store's save method
      const response = await formStore.save()

      // Show success toast
      formStore.ui.toast({
        title: formStore.t(`${TRANS_BASE}.success.title`),
        description: formStore.t(`${TRANS_BASE}.success.description`, {
          name: response.name ?? EMPTY_VALUE_DISPLAY
        }),
        variant: 'success'
      })

      // Return success - navigation handled by component
      return true
    } catch (error) {
      // If validation error, don't show toast (field errors already visible)
      if (error instanceof FormValidationError) {
        // Focus the first invalid control after a microtask delay,
        // allowing React to flush state updates to the DOM first
        queueMicrotask(() => {
          focusOnFirstInvalidControl(`#${CSS.escape(formId)}`)
        })
        return
      }

      // Show error toast only for server errors
      formStore.ui.toast({
        title: formStore.t(`${TRANS_BASE}.failure.title`),
        description: formStore.t(`${TRANS_BASE}.failure.description`),
        variant: 'destructive'
      })
      return false
    }
  })
