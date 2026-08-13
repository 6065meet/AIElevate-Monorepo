import type { UseNavigateResult } from '@tanstack/react-router'
import { action } from 'mobx'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { FormValidationError } from '@/src/errors/FormValidationError'
import type { CreateOrganizationStore } from '@/src/stores/EhrConnectionStore/CreateOrganizationStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'
import type {
  OrganizationDetailsFormField,
  OrganizationDetailsFormState
} from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore.schema'
import { confirmDiscardOrganizationDetailsEdit } from '../../OrganizationEditPrompt.helpers'

type EditRouteNavigate =
  UseNavigateResult<'/ehr-connection/2/organization/$organizationId/edit'>

const TRANS_BASE = 'routes.ehrConnection.2.editOrganization' as const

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
      to: '/ehr-connection/2/organization/$organizationId/edit',
      params: { organizationId: formStore.organizationId }
    })
  })

/**
 * Handler for canceling inline edit and removing the section from the editing URL params
 * Prompts for confirmation if there are unsaved changes, then resets and navigates
 */
export const handleCancelEdit = (
  formStore: UpsertOrganizationDetailsFormStore,
  navigateInEditRoute: EditRouteNavigate
) =>
  action(async () => {
    if (formStore.hasChanges) {
      const confirmed = await confirmDiscardOrganizationDetailsEdit(formStore)

      if (!confirmed) {
        return
      }

      formStore.reset()
    }

    void navigateInEditRoute({
      search: prev => ({
        ...prev,
        details: undefined
      })
    })
  })

/**
 * Handler for the AdminsSelect known-email callback.
 * Passes the updated email set to the store and shows a destructive toast if
 * any previously-selected admins were removed as invalid.
 */
export const handleKnownAdminEmailsChanged = (
  formStore: UpsertOrganizationDetailsFormStore
) =>
  action((emails: string[]) => {
    const removedEmails = formStore.setKnownAdminEmails(emails)
    if (removedEmails.length > 0) {
      formStore.ui.toast({
        title: formStore.t(`${TRANS_BASE}.invalidAdmins.title`),
        description: formStore.t(`${TRANS_BASE}.invalidAdmins.description`, {
          emails: removedEmails.join(', ')
        }),
        variant: 'destructive'
      })
    }
  })

/**
 * Handler for surfacing a destructive toast when an organization is opened
 * without any administrators assigned (backend `missing_administrators` error).
 * The caller is responsible for ensuring this is only invoked once per drawer
 * session per organization to avoid spam on background refetches.
 */
export const handleNotifyMissingAdministrators = (
  formStore: UpsertOrganizationDetailsFormStore
) =>
  action(() => {
    formStore.ui.toast({
      title: formStore.t(`${TRANS_BASE}.missingAdmins.title`),
      description: formStore.t(`${TRANS_BASE}.missingAdmins.description`),
      variant: 'destructive'
    })
  })

/**
 * Handler for saving organization details
 * Calls store's save method and shows toast on success/failure
 */
export const handleSave = (
  formStore: UpsertOrganizationDetailsFormStore,
  navigateInEditRoute: EditRouteNavigate
) =>
  action(async () => {
    if (!formStore.organizationId) {
      throw new Error('Organization ID not set')
    }

    try {
      // Call store's save method (returns null when no fields changed after transforms)
      await formStore.save()

      // Name is read from the form (already trimmed by applyTransforms) rather than the
      // API response so it is correct in both the saved and no-change paths.
      formStore.ui.toast({
        title: formStore.t(`${TRANS_BASE}.success.title`),
        description: formStore.ui.tReact(`${TRANS_BASE}.success.description`, {
          name: formStore.form.getParsedValues().name ?? EMPTY_VALUE_DISPLAY
        }),
        variant: 'success'
      })

      // Remove only the 'details' editing flag from URL
      void navigateInEditRoute({
        search: prev => ({
          ...prev,
          details: undefined
        })
      })

      return true
    } catch (error) {
      // If validation error, don't show toast (field errors already visible)
      if (error instanceof FormValidationError) {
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
