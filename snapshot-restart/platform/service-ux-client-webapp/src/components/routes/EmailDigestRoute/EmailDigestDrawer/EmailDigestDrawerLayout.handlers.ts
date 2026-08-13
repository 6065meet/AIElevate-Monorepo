import { action } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import { handleSchedulerDeletion } from '../EmailDigestRoute.handlers'

const TRANS_BASE = 'routes.emailDigest.messages' as const

/**
 * Loads scheduler data into the drawer for editing
 */
export function handleDrawerOnLoad(
  emailDigestStore: EmailDigestStore,
  schedulerId: string
) {
  return action(async () => {
    const logger = emailDigestStore.logger

    emailDigestStore.drawerStore.setData(null)
    emailDigestStore.initializeDrawerForm()

    try {
      await emailDigestStore.loadSchedulerForEdit(schedulerId)
    } catch (error) {
      logger.error('Failed to load scheduler for edit:', error)

      emailDigestStore.ui.toast({
        title: emailDigestStore.t(`${TRANS_BASE}.loadError`),
        description: emailDigestStore.t(`${TRANS_BASE}.loadErrorDescription`),
        variant: 'destructive'
      })
    }
  })
}

/**
 * Unloads scheduler data from the drawer on unmount
 */
export function handleDrawerOnUnload(emailDigestStore: EmailDigestStore) {
  return action(() => {
    emailDigestStore.drawerStore.setData(null)
    emailDigestStore.resetDrawerForm()
  })
}

/**
 * Creates a stateless save handler
 */
export function handleSave(
  store: EmailDigestStore,
  isEditMode: boolean,
  formId: string
) {
  return action(async (): Promise<void> => {
    const isValid = store.validateDrawerForm()

    if (!isValid) {
      // focusOnFirstInvalidControl executes after React batches state updates,
      // allowing it to find invalid controls in the updated DOM
      focusOnFirstInvalidControl(`#${CSS.escape(formId)}`)
      return
    }

    try {
      await store.saveDrawerScheduler()

      // Show success toast
      store.ui.toast({
        title: store.t(
          isEditMode
            ? `${TRANS_BASE}.updateSuccess`
            : `${TRANS_BASE}.createSuccess`
        ),
        description: isEditMode
          ? store.t(`${TRANS_BASE}.updateDescription`)
          : store.drawerStatus === 'inactive'
            ? store.ui.tReact(`${TRANS_BASE}.createDescriptionInactive`)
            : store.ui.tReact(`${TRANS_BASE}.createDescription`),
        variant: 'success'
      })

      // Success! Navigate away (drawer will close via route sync, form cleanup in unmount)
      store.drawerStore.close()
    } catch (err) {
      store.rootStore.logger.error('Failed to save scheduler:', err)

      // Show error toast and keep drawer open so user can fix errors or manually close
      store.ui.toast({
        title: store.t(
          isEditMode ? `${TRANS_BASE}.updateError` : `${TRANS_BASE}.createError`
        ),
        description: getExceptionMessage(
          err,
          store.t(
            isEditMode
              ? `${TRANS_BASE}.updateErrorDescription`
              : `${TRANS_BASE}.createErrorDescription`
          )
        ),
        variant: 'destructive'
      })
      // Keep drawer open on error
      return
    }
  })
}

/**
 * Creates a stateless cancel/close handler
 * Closes the drawer, letting the UnsavedChangesPrompt blocker handle the prompt
 * Used by both the Cancel button and the X close button
 */
export function handleCancel(store: EmailDigestStore) {
  return action((): void => {
    store.drawerStore.close()
  })
}

// Alias for semantic clarity when used with the X close button
export const handleClose = handleCancel

/**
 * Creates a stateless leave handler for unsaved changes prompt
 */
export function handleLeave(store: EmailDigestStore) {
  return action((): void => {
    store.resetDrawerForm()
  })
}

/**
 * Triggers the delete confirmation modal for the currently-loaded scheduler.
 * Only available in edit mode when drawerStore.data is populated.
 */
export function handleDelete(store: EmailDigestStore) {
  return action((): void => {
    const scheduler = store.drawerStore.data
    if (!scheduler) return

    handleSchedulerDeletion(store)(scheduler)
  })
}
