import { action } from 'mobx'
import { ROUTES } from '@/src/config/routeConstants'
import type { EhrConnectionStore } from '@/src/stores/EhrConnectionStore'

type CreateMode = 'create' | 'connect' | 'file-share' | 'confirm'

const TRANS_BASE =
  'routes.ehrConnection.createOrganization.steps.confirm' as const

export const handleDrawerOpen = (store: EhrConnectionStore) =>
  action(() => {
    const createStore = store.createOrganizationStore
    createStore.reset()
    createStore.resetCompletion()
  })

export const handleModeChange = (
  _store: EhrConnectionStore,
  _mode: CreateMode
) =>
  action(() => {
    // Connection test state is intentionally preserved when navigating between steps
    // so that returning to the connect/file-share step shows the last test result.
    // Resetting the test (to enter editing mode) is handled explicitly by
    // handleEditSection when the user clicks "Edit" from the Confirm step.
  })

export const handleClose = (store: EhrConnectionStore) =>
  action(() => {
    store.createDrawerStore.close()
  })

export const handleBack = (store: EhrConnectionStore, mode: CreateMode) =>
  action(() => {
    if (mode === 'connect') {
      store.ui.navigate({
        to: ROUTES.EHR_CONNECTION_CREATE,
        replace: false
      })
    } else if (mode === 'file-share') {
      store.ui.navigate({
        to: ROUTES.EHR_CONNECTION_CREATE_CONNECT,
        replace: false
      })
    } else if (mode === 'confirm') {
      const createStore = store.createOrganizationStore
      if (createStore.requiresFileShareStep) {
        store.ui.navigate({
          to: ROUTES.EHR_CONNECTION_CREATE_FILE_SHARE,
          replace: false
        })
      } else {
        store.ui.navigate({
          to: ROUTES.EHR_CONNECTION_CREATE_CONNECT,
          replace: false
        })
      }
    }
  })

export const handleNext = (store: EhrConnectionStore, mode: CreateMode) =>
  action(async () => {
    const createStore = store.createOrganizationStore

    if (mode === 'create') {
      const isValid = createStore.detailsFormStore.validateAll()
      if (!isValid) {
        return
      }

      store.ui.navigate({
        to: ROUTES.EHR_CONNECTION_CREATE_CONNECT,
        replace: false
      })
      return
    }

    if (mode === 'connect') {
      if (createStore.requiresFileShareStep) {
        store.ui.navigate({
          to: ROUTES.EHR_CONNECTION_CREATE_FILE_SHARE,
          replace: false
        })
      } else {
        store.ui.navigate({
          to: ROUTES.EHR_CONNECTION_CREATE_CONFIRM,
          replace: false
        })
      }
      return
    }

    if (mode === 'file-share') {
      store.ui.navigate({
        to: ROUTES.EHR_CONNECTION_CREATE_CONFIRM,
        replace: false
      })
      return
    }

    try {
      const organizationName = createStore.organizationData?.name || ''

      await createStore.submit()

      store.ui.toast({
        title: createStore.t(`${TRANS_BASE}.success.title`),
        description: createStore.t(`${TRANS_BASE}.success.description`, {
          name: organizationName
        }),
        variant: 'success',
        testIdKey: 'ehr-org-saved'
      })

      store.createDrawerStore.close()
      store.ui.navigate({
        to: ROUTES.EHR_CONNECTION,
        replace: false
      })
    } catch (error) {
      store.logger.error('Failed to create organization', {
        error
      })
    }
  })

export const handleTestConnection = (
  store: EhrConnectionStore,
  mode: CreateMode
) =>
  action(async () => {
    if (mode === 'file-share') {
      await store.createOrganizationStore.fileShareFormStore.testConnection()
    } else {
      await store.createOrganizationStore.databaseFormStore.testConnection()
    }
  })

export const getNextButtonLabel = (
  store: EhrConnectionStore,
  mode: CreateMode
): string => {
  const createStore = store.createOrganizationStore

  if (mode === 'connect') {
    if (!createStore.connectionTestSuccess) {
      if (createStore.connectionTestError) {
        return createStore.t('common.labels.tryAgain')
      }
      return createStore.t('common.labels.testConnection')
    }

    return createStore.t('common.labels.next')
  }

  if (mode === 'file-share') {
    if (!createStore.fileShareConnectionTestSuccess) {
      if (createStore.fileShareFormStore.connectionTestError) {
        return createStore.t('common.labels.tryAgain')
      }
      return createStore.t('common.labels.testConnection')
    }

    return createStore.t('common.labels.next')
  }

  if (mode === 'confirm') {
    return createStore.t('common.labels.completeSetup')
  }

  return createStore.t('common.labels.next')
}

export const isNextDisabled = (
  store: EhrConnectionStore,
  mode: CreateMode
): boolean => {
  const createStore = store.createOrganizationStore

  if (createStore.isSubmitting) {
    return true
  }

  if (mode === 'connect' && createStore.databaseFormStore.isTesting) {
    return true
  }

  if (mode === 'file-share' && createStore.fileShareFormStore.isTesting) {
    return true
  }

  return false
}

export const handleLeave = (store: EhrConnectionStore) =>
  action(() => {
    const createStore = store.createOrganizationStore
    createStore.reset()
    createStore.resetCompletion()
  })
