import { action } from 'mobx'
import type { EhrConnectionStore } from '@/src/stores/EhrConnectionStore'
import {
  confirmDiscardForSection,
  handleConfirmUpdate
} from './CreateOrganizationConfirm.handlers'

type CreateMode = 'create' | 'connect' | 'file-share' | 'confirm'

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.confirm' as const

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
  action(async () => {
    if (mode === 'connect') {
      store.ui.navigate({
        to: '/ehr-connection/2/organization/create',
        replace: false
      })
    } else if (mode === 'file-share') {
      store.ui.navigate({
        to: '/ehr-connection/2/organization/create/connect',
        replace: false
      })
    } else if (mode === 'confirm') {
      const createStore = store.createOrganizationStore

      // If a section is being inline-edited, clean it up before going back
      if (createStore.confirmEditingSection) {
        if (createStore.confirmHasUnsavedChanges) {
          const confirmed = await confirmDiscardForSection(
            createStore,
            createStore.confirmEditingSection
          )
          if (!confirmed) return
        }
        createStore.cancelConfirmEdit()
      }

      if (createStore.requiresFileShareStep) {
        store.ui.navigate({
          to: '/ehr-connection/2/organization/create/file-share',
          replace: false
        })
      } else {
        store.ui.navigate({
          to: '/ehr-connection/2/organization/create/connect',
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

      const isNameUnique = createStore.detailsFormStore.validateNameUnique()
      if (!isNameUnique) {
        return
      }

      // If the vendor changed since the last successful advance, clear the
      // downstream connection forms so vendor-specific fields entered under
      // the previous vendor do not carry over. Done only on Next (not on
      // every vendor field change) so users can flip the vendor and flip it
      // back within one step-1 edit without losing input.
      createStore.commitVendorFromDetailsStep()

      store.ui.navigate({
        to: '/ehr-connection/2/organization/create/connect',
        replace: false
      })
      return
    }

    if (mode === 'connect') {
      if (createStore.requiresFileShareStep) {
        store.ui.navigate({
          to: '/ehr-connection/2/organization/create/file-share',
          replace: false
        })
      } else {
        store.ui.navigate({
          to: '/ehr-connection/2/organization/create/confirm',
          replace: false
        })
      }
      return
    }

    if (mode === 'file-share') {
      store.ui.navigate({
        to: '/ehr-connection/2/organization/create/confirm',
        replace: false
      })
      return
    }

    try {
      const organizationName = createStore.organizationData?.name || ''

      await createStore.submit()

      store.ui.toast({
        title: createStore.t(`${TRANS_BASE}.success.title`),
        description: createStore.ui.tReact(
          `${TRANS_BASE}.success.description`,
          {
            name: organizationName
          }
        ),
        variant: 'success',
        testIdKey: 'ehr-org-saved'
      })

      store.createDrawerStore.close()
      store.ui.navigate({
        to: '/ehr-connection/2',
        replace: false
      })
    } catch (error) {
      store.logger.error('Failed to create organization', {
        error
      })
      store.ui.toast({
        title: createStore.t(`${TRANS_BASE}.failure.title`),
        description: createStore.t(`${TRANS_BASE}.failure.description`),
        variant: 'destructive',
        testIdKey: 'ehr-org-save-failed'
      })
    }
  })

export const handleTestConnection = (
  store: EhrConnectionStore,
  mode: CreateMode
) =>
  action(async () => {
    const createStore = store.createOrganizationStore
    if (mode === 'file-share') {
      await createStore.fileShareFormStore.testConnection()
    } else if (createStore.requiresApiConnectionStep) {
      await createStore.apiFormStore.testConnection()
    } else {
      await createStore.databaseFormStore.testConnection()
    }
  })

/**
 * Variant for the footer primary button — drives icon and styling in the component
 */
export type FooterButtonVariant =
  | 'next'
  | 'test-connection'
  | 'test-retry'
  | 'complete-setup'
  | 'update'
  | 'updating'

/**
 * Unified config for the footer primary button
 * Encapsulates label, variant, disabled state, and press handler for all wizard steps
 */
export interface FooterButtonConfig {
  label: string
  variant: FooterButtonVariant
  isDisabled: boolean
  onPress: () => void
}

/**
 * Derive the unified footer button config for the current wizard step and store state
 */
export const getFooterButtonConfig = (
  store: EhrConnectionStore,
  mode: CreateMode
): FooterButtonConfig => {
  const createStore = store.createOrganizationStore

  // Confirm step — inline editing active (explicit or auto-expanded due to validation errors)
  if (mode === 'confirm' && createStore.effectiveConfirmEditingSection) {
    const section = createStore.effectiveConfirmEditingSection
    const isTesting =
      section === 'apiConnection'
        ? createStore.apiFormStore.isTesting
        : section === 'database'
          ? createStore.databaseFormStore.isTesting
          : section === 'fileShare'
            ? createStore.fileShareFormStore.isTesting
            : false

    return {
      label: isTesting
        ? createStore.t('common.labels.testing')
        : createStore.t('common.labels.update'),
      variant: isTesting ? 'updating' : 'update',
      isDisabled: isTesting,
      onPress: handleConfirmUpdate(store)
    }
  }

  // Connect step — connection test not yet successful
  if (mode === 'connect' && !createStore.connectionTestSuccess) {
    return {
      label: createStore.connectionTestError
        ? createStore.t('common.labels.tryAgain')
        : createStore.t('common.labels.testConnection'),
      variant: createStore.connectionTestError
        ? 'test-retry'
        : 'test-connection',
      isDisabled:
        createStore.isSubmitting ||
        (createStore.requiresApiConnectionStep
          ? createStore.apiFormStore.isTesting
          : createStore.databaseFormStore.isTesting),
      onPress: handleTestConnection(store, mode)
    }
  }

  // File-share step — connection test not yet successful
  if (mode === 'file-share' && !createStore.fileShareConnectionTestSuccess) {
    return {
      label: createStore.fileShareFormStore.connectionTestError
        ? createStore.t('common.labels.tryAgain')
        : createStore.t('common.labels.testConnection'),
      variant: createStore.fileShareFormStore.connectionTestError
        ? 'test-retry'
        : 'test-connection',
      isDisabled:
        createStore.isSubmitting || createStore.fileShareFormStore.isTesting,
      onPress: handleTestConnection(store, mode)
    }
  }

  // Confirm step — read-only (complete setup)
  if (mode === 'confirm') {
    return {
      label: createStore.t('common.labels.completeSetup'),
      variant: 'complete-setup',
      isDisabled: createStore.isSubmitting,
      onPress: handleNext(store, mode)
    }
  }

  // Default: proceed to next step
  return {
    label: createStore.t('common.labels.next'),
    variant: 'next',
    isDisabled: createStore.isSubmitting,
    onPress: handleNext(store, mode)
  }
}

export const handleLeave = (store: EhrConnectionStore) =>
  action(() => {
    const createStore = store.createOrganizationStore
    createStore.reset()
    createStore.resetCompletion()
  })
