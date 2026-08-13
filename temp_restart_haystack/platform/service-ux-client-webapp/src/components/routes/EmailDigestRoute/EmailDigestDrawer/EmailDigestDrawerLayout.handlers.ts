import { action } from 'mobx'
import type React from 'react'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { ROUTES } from '@/src/config/routeConstants'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { handleSchedulerDeletion } from '../EmailDigestRoute.handlers'
import type { EmailDigestDrawerTabConfig } from './EmailDigestDrawerLayout.constants'

const TRANS_BASE = 'routes.emailDigest.messages' as const

interface SaveHandlerOptions {
  closeOnSuccess?: boolean
  onSuccess?: () => void
}

export function handleDrawerOnLoad(
  emailDigestStore: EmailDigestStore,
  schedulerId: string
) {
  return action((): void => {
    const logger = emailDigestStore.logger

    emailDigestStore.drawerStore.setData(null)
    emailDigestStore.initializeDrawerForm()

    emailDigestStore.loadSchedulerForEdit(schedulerId).catch(
      action((error: unknown) => {
        logger.error('Failed to load scheduler for edit:', error)
        emailDigestStore.ui.toast({
          title: emailDigestStore.t(`${TRANS_BASE}.loadError`),
          description: emailDigestStore.t(`${TRANS_BASE}.loadErrorDescription`),
          variant: 'destructive'
        })
      })
    )
  })
}

export function handleDrawerOnUnload(emailDigestStore: EmailDigestStore) {
  return action(() => {
    emailDigestStore.drawerStore.setData(null)
    emailDigestStore.resetDrawerForm()
    emailDigestStore.clearAllReportsStores()
  })
}

export function handleSave(
  store: EmailDigestStore,
  isEditMode: boolean,
  options: SaveHandlerOptions = {}
) {
  const { closeOnSuccess = true, onSuccess } = options

  return action((): void => {
    if (!store.validateDrawerForm()) return

    store
      .saveDrawerScheduler()
      .then(
        action(() => {
          store.ui.toast({
            title: store.t(
              isEditMode
                ? `${TRANS_BASE}.updateSuccess`
                : `${TRANS_BASE}.createSuccess`
            ),
            description: isEditMode
              ? store.t(`${TRANS_BASE}.updateDescription`)
              : store.drawerFormStore.getValue('status') === 'inactive'
                ? store.ui.tReact(`${TRANS_BASE}.createDescriptionInactive`)
                : store.ui.tReact(`${TRANS_BASE}.createDescription`),
            variant: 'success'
          })

          if (closeOnSuccess) {
            store.drawerStore.close()
          } else {
            onSuccess?.()
          }
        })
      )
      .catch(
        action((err: unknown) => {
          store.rootStore.logger.error('Failed to save scheduler:', err)
          store.ui.toast({
            title: store.t(
              isEditMode
                ? `${TRANS_BASE}.updateError`
                : `${TRANS_BASE}.createError`
            ),
            description: isEditMode
              ? getExceptionMessage(
                  err,
                  store.t(`${TRANS_BASE}.updateErrorDescription`)
                )
              : store.t(`${TRANS_BASE}.createErrorDescription`),
            variant: 'destructive'
          })
        })
      )
  })
}

/**
 * Closes the drawer; the `useUnsavedChangesBlocker` hook intercepts if there are
 * unsaved changes. Used by both the Cancel button and the X close button.
 */
export function handleCancel(store: EmailDigestStore) {
  return action((): void => {
    store.drawerStore.close()
  })
}

// Alias for semantic clarity when used with the X close button
export const handleClose = handleCancel

/**
 * Called by `useUnsavedChangesBlocker` when the user confirms they want to discard changes.
 */
export function handleLeave(store: EmailDigestStore) {
  return action((): void => {
    store.restoreDrawerFormFromInitialState()
  })
}

/**
 * Cancel handler for an existing scheduler in edit mode.
 * Navigates back to the read-only view; `useUnsavedChangesBlocker` intercepts if there
 * are unsaved changes and prompts the user to confirm before allowing the navigation.
 */
export function handleCancelEdit(store: EmailDigestStore, schedulerId: string) {
  return action((): void => {
    store.ui.navigate({
      to: ROUTES.EMAIL_DIGEST_EDIT_DETAILS,
      params: { schedulerId },
      search: {},
      replace: true
    })
  })
}

export function handleEnterEditMode(
  store: EmailDigestStore,
  schedulerId: string
) {
  return action((): void => {
    store.ui.navigate({
      to: ROUTES.EMAIL_DIGEST_EDIT_DETAILS,
      params: { schedulerId },
      search: { mode: 'edit' },
      replace: true
    })
  })
}

export function handleDelete(store: EmailDigestStore) {
  return action((): void => {
    const scheduler = store.drawerStore.data
    if (!scheduler) return

    handleSchedulerDeletion(store)(scheduler)
  })
}

export function handleTabChange(
  store: EmailDigestStore,
  schedulerId: string,
  tabs: readonly EmailDigestDrawerTabConfig[]
) {
  return action((key: React.Key) => {
    const selectedTab = tabs.find(tab => tab.id === key)
    if (!selectedTab) return

    store.ui.navigate({
      to: selectedTab.route,
      params: { schedulerId }
    })
  })
}

export function handlePreview(store: EmailDigestStore) {
  return action((): void => {
    store.previewDrawerScheduler().catch(
      action((error: unknown) => {
        store.logger.error('Failed to create scheduler preview:', error)
        store.ui.toast({
          title: store.t(`${TRANS_BASE}.previewError`),
          description: store.t(`${TRANS_BASE}.previewErrorDescription`),
          variant: 'destructive'
        })
      })
    )
  })
}
