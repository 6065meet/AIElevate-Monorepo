import type { CalendarDate } from '@internationalized/date'
import { action } from 'mobx'
import type React from 'react'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { handleSchedulerDeletion } from '../EmailDigestRoute.handlers'
import type {
  EmailDigestDrawerTab,
  EmailDigestDrawerTabConfig
} from './EmailDigestDrawerLayout.constants'

const TRANS_BASE = 'routes.emailDigest.messages' as const
const TRANS_BASE_DRAWER_UNSAVED =
  'routes.emailDigest.drawer.unsavedChanges' as const

/**
 * Enters edit mode (via URL navigation) and sets the pending-focus flag.
 * Extracted to eliminate duplication between the on-load validation path and
 * the Preview-in-view-mode path.
 */
function enterEditModeWithValidationErrors(
  store: EmailDigestStore,
  schedulerId: string
): void {
  store.ui.navigate({
    to: '/email-digest/$schedulerId/edit/details',
    params: { schedulerId },
    search: { mode: 'edit' },
    replace: true
  })
  store.setPendingEditModeValidationFocus(true)
}

/** ms of inactivity after which the Start On date is committed to display calculations */
const DEBOUNCE_START_ON_MS = 500

interface SaveHandlerOptions {
  closeOnSuccess?: boolean
  onSuccess?: () => void
}

const DUPLICATE_SCHEDULER_DESCRIPTION_ERROR_PATTERN =
  /^A scheduler with the description "(.+)" already exists\.$/

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getNestedRecord(
  source: Record<string, unknown>,
  key: string
): Record<string, unknown> | null {
  const value = source[key]
  return isObjectRecord(value) ? value : null
}

function getStringValue(
  source: Record<string, unknown>,
  key: string
): string | null {
  const value = source[key]
  return typeof value === 'string' ? value : null
}

function getDuplicateSchedulerDescriptionError(error: unknown): string | null {
  if (!isObjectRecord(error)) return null

  const response = getNestedRecord(error, 'response')
  if (!response) return null

  const data = getNestedRecord(response, 'data')
  if (!data) return null

  const errorType = getStringValue(data, 'type')
  const errorMessage = getStringValue(data, 'error')

  if (
    errorType !== 'ValidationError' ||
    !errorMessage ||
    !DUPLICATE_SCHEDULER_DESCRIPTION_ERROR_PATTERN.test(errorMessage)
  ) {
    return null
  }

  return errorMessage
}

export function handleDrawerOnLoad(
  emailDigestStore: EmailDigestStore,
  schedulerId: string,
  isViewMode: boolean,
  requestedTab: EmailDigestDrawerTab = 'details'
) {
  return action((): void => {
    const logger = emailDigestStore.logger

    emailDigestStore.drawerStore.setData(null)
    emailDigestStore.initializeDrawerForm()
    // Keep the skeleton visible until post-load validation and any resulting
    // navigation complete. This prevents the read-only form from flashing
    // between drawerLoader becoming idle and the handler's .then() running
    // (the two steps are separated by a microtask boundary).
    emailDigestStore.setDrawerPostLoadValidating(true)

    emailDigestStore
      .loadSchedulerForEdit(schedulerId)
      .then(
        action(() => {
          // Guard: if the load was canceled or superseded, drawerStore.data is
          // null — skip validation to avoid spurious navigation or toasts.
          if (!emailDigestStore.drawerStore.data) {
            emailDigestStore.setDrawerPostLoadValidating(false)
            return
          }

          const shouldPreserveReportsTab =
            requestedTab === 'reports' && emailDigestStore.drawerShowErrorAlert
          const shouldSkipValidationFocus = shouldPreserveReportsTab

          const isValid = emailDigestStore.validateDrawerForm(
            false,
            shouldSkipValidationFocus
          )

          if (!isValid && isViewMode && !shouldPreserveReportsTab) {
            // Leave $drawerIsPostLoadValidating = true intentionally here.
            // navigate() (called inside enterEditModeWithValidationErrors) is a
            // separate state system from MobX — TanStack Router fires its own
            // React update cycle independently. Clearing the flag here would
            // cause a frame where isDetailsLoading=false but isReadOnlyMode is
            // still true (URL not yet applied), flashing the read-only form.
            // The focus useEffect clears the flag after isInteractiveEditMode
            // becomes true, keeping the skeleton visible through the full transition.
            enterEditModeWithValidationErrors(emailDigestStore, schedulerId)
          } else {
            // All other paths: no navigation pending, safe to lift the skeleton
            // in the same action batch.
            if (isViewMode && requestedTab === 'details') {
              // Signal the component to focus the Edit button once the
              // view-mode DOM is committed — keeps focus out of locked fields.
              emailDigestStore.setPendingViewModeFocus(true)
            }
            emailDigestStore.setDrawerPostLoadValidating(false)
          }
        })
      )
      .catch(
        action((error: unknown) => {
          emailDigestStore.setDrawerPostLoadValidating(false)
          logger.error('Failed to load scheduler for edit:', error)
          emailDigestStore.ui.toast({
            title: emailDigestStore.t(`${TRANS_BASE}.loadError`),
            description: emailDigestStore.t(
              `${TRANS_BASE}.loadErrorDescription`
            ),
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
  options: SaveHandlerOptions = {}
) {
  const { closeOnSuccess = true, onSuccess } = options

  return action((): void => {
    if (store.hasNoOrganizationsAvailable) return

    const isEditMode = store.drawerIsEditMode
    // Past date/time is only a constraint for new schedules; existing ones may
    // have a start_on that is already in the past and that is expected.
    if (!store.validateDrawerForm(!isEditMode)) return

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

          const duplicateDescriptionError =
            getDuplicateSchedulerDescriptionError(err)

          if (duplicateDescriptionError) {
            store.drawerFormStore.setCustomError(
              'description',
              duplicateDescriptionError
            )
            // Defer focus by one extra microtask so React has committed
            // the `isInvalid` state for the description control before the
            // form-level invalid-control focus query runs.
            queueMicrotask(() => {
              store.drawerFormStore.focusFirstInvalidControl()
            })
            return
          }

          store.ui.toast({
            title: store.t(
              isEditMode
                ? `${TRANS_BASE}.updateError`
                : `${TRANS_BASE}.createError`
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
      to: '/email-digest/$schedulerId/edit/details',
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
      to: '/email-digest/$schedulerId/edit/details',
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

    if (store.drawerIsEditMode && store.shouldBlockNavigation) {
      // Unsaved changes exist — prompt the user to discard before proceeding with deletion
      store.ui
        .showConfirm(store.t(`${TRANS_BASE_DRAWER_UNSAVED}.message`), {
          title: store.t(`${TRANS_BASE_DRAWER_UNSAVED}.editTitle`),
          confirmLabel: store.t(`${TRANS_BASE_DRAWER_UNSAVED}.discard`),
          cancelLabel: store.t('common.labels.cancel')
        })
        .then(
          action((confirmed: boolean) => {
            if (!confirmed) return
            store.restoreDrawerFormFromInitialState()
            handleSchedulerDeletion(store)(scheduler)
          })
        )
    } else {
      handleSchedulerDeletion(store)(scheduler)
    }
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

/**
 * @param viewModeSchedulerId - Pass the scheduler ID only when the drawer is
 *   in read-only (view) mode. When provided and the form is invalid, the handler
 *   navigates to edit mode and surfaces validation errors instead of silently
 *   failing (the default behaviour of previewDrawerScheduler).
 */
export function handlePreview(
  store: EmailDigestStore,
  viewModeSchedulerId?: string
) {
  return action((): void => {
    if (viewModeSchedulerId) {
      // Suppress automatic focus: the view-mode DOM has read-only/disabled
      // controls that should not receive focus. The pendingEditModeValidationFocus
      // flag (set inside enterEditModeWithValidationErrors) defers focus until
      // after the edit-mode DOM is committed.
      const isValid = store.validateDrawerForm(false, true)
      if (!isValid) {
        enterEditModeWithValidationErrors(store, viewModeSchedulerId)
        return
      }
    }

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

/**
 * Handles date-picker onChange for the Start On field.
 * Updates the form value immediately (for correct picker rendering on each
 * keystroke) and schedules the expensive display recalculations
 * (drawerNextSendDate, drawerScheduleSummary) to run only after the user
 * pauses typing for DEBOUNCE_START_ON_MS.
 */
export function handleStartOnDateChange(store: EmailDigestStore) {
  return action((value: CalendarDate | null): void => {
    store.setStartOnDate(value)
    store.cancelStartOnDateDebounce()
    const dateString = value ? value.toString() : null
    const timer = setTimeout(
      action(() => {
        store.setDebouncedStartOnDate(dateString)
      }),
      DEBOUNCE_START_ON_MS
    )
    store.setStartOnDateDebounceTimer(timer)
  })
}
