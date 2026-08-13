import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'

const TRANS_BASE = 'routes.emailDigest.deleteScheduler' as const

/**
 * Handler for clicking the create button
 * Navigates to the create route to open the drawer
 */
export function handleCreate(store: EmailDigestStore) {
  return action((): void => {
    if (store.hasNoOrganizationsAvailable) {
      store.ui.toast({
        title: store.t('common.error'),
        description: store.t(
          'routes.emailDigest.drawer.fields.organizations.noOrganizationsAvailable'
        ),
        variant: 'destructive'
      })
      return
    }

    store.ui.navigate({ to: '/email-digest/create' })
  })
}

/**
 * Handles row click events on the email digest schedulers grid
 * Navigates to the scheduler edit drawer
 */
export function handleRowClick(store: EmailDigestStore) {
  const editHandler = handleSchedulerEdition(store)
  return action((event: RowClickedEvent<EmailDigestSchedulerEntity>) => {
    const scheduler = event.data
    if (!scheduler) return

    editHandler(scheduler)
  })
}

/**
 * Handler for editing an email digest scheduler
 * Opens the drawer in edit mode
 */
export function handleSchedulerEdition(store: EmailDigestStore) {
  return action((scheduler: EmailDigestSchedulerEntity): void => {
    store.ui.navigate({
      to: '/email-digest/$schedulerId/edit',
      params: {
        schedulerId: scheduler.id
      }
    })
  })
}

/**
 * Handler for opening an email digest scheduler directly in edit mode
 * Navigates to the details tab with ?mode=edit to activate the edit form
 */
export function handleSchedulerDirectEdit(store: EmailDigestStore) {
  return action((scheduler: EmailDigestSchedulerEntity): void => {
    store.ui.navigate({
      to: '/email-digest/$schedulerId/edit/details',
      params: {
        schedulerId: scheduler.id
      },
      search: { mode: 'edit' }
    })
  })
}

/**
 * Handler for navigating directly to generated reports tab for a scheduler
 */
export function handleViewGeneratedReports(store: EmailDigestStore) {
  return action((scheduler: EmailDigestSchedulerEntity): void => {
    store.ui.navigate({
      to: '/email-digest/$schedulerId/edit/reports',
      params: {
        schedulerId: scheduler.id
      }
    })
  })
}

/**
 * Handler for deleting an email digest scheduler
 * Opens the delete confirmation modal
 */
export function handleSchedulerDeletion(store: EmailDigestStore) {
  return action((scheduler: EmailDigestSchedulerEntity): void => {
    const { deleteConfirmationStore } = store.stores

    deleteConfirmationStore.open({
      itemName: store.t(`${TRANS_BASE}.itemName`),
      suppressConfirmationInput: true,
      warningMessage: store.ui.tReact(`${TRANS_BASE}.warningMessage`, {
        schedulerName: scheduler.description
      }),
      confirmButtonLabel: store.t(`${TRANS_BASE}.confirmButtonLabel`),
      onConfirm: async () => {
        await store.deleteScheduler(scheduler.id)
      },
      onSuccess: () => {
        // Close the drawer if it's open (success toast is handled by deleteConfirmationStore)
        if (store.drawerStore.isOpen) {
          store.drawerStore.close()
        }
      },
      errorTitle: store.t(`${TRANS_BASE}.failure.title`),
      errorMessage: store.t(`${TRANS_BASE}.failure.description`),
      successTitle: store.t(`${TRANS_BASE}.successTitle`),
      successDescription: store.ui.tReact(`${TRANS_BASE}.successDescription`, {
        schedulerName: scheduler.description
      })
    })
  })
}
