import type { UpsertApiConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertApiConnectionFormStore'
import type { UpsertDatabaseConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore'
import type { UpsertFileShareFormStore } from '@/src/stores/EhrConnectionStore/UpsertFileShareFormStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'

const TRANS_BASE =
  'routes.ehrConnection.2.editOrganization.unsavedChanges' as const

/**
 * Section-specific confirm prompt for discarding unsaved organization details edits
 */
export const confirmDiscardOrganizationDetailsEdit = async (
  formStore: UpsertOrganizationDetailsFormStore
) =>
  formStore.ui.showConfirm(
    formStore.t(`${TRANS_BASE}.organizationDetailsEdit.message`),
    {
      title: formStore.t(`${TRANS_BASE}.organizationDetailsEdit.title`),
      confirmLabel: formStore.t(
        `${TRANS_BASE}.organizationDetailsEdit.discard`
      ),
      cancelLabel: formStore.t('common.labels.cancel')
    }
  )

/**
 * Section-specific confirm prompt for discarding unsaved database connection edits
 */
export const confirmDiscardDatabaseConnectionEdit = async (
  formStore: UpsertDatabaseConnectionFormStore
) =>
  formStore.ui.showConfirm(
    formStore.t(`${TRANS_BASE}.databaseConnectionEdit.message`),
    {
      title: formStore.t(`${TRANS_BASE}.databaseConnectionEdit.title`),
      confirmLabel: formStore.t(`${TRANS_BASE}.databaseConnectionEdit.discard`),
      cancelLabel: formStore.t('common.labels.cancel')
    }
  )

/**
 * Section-specific confirm prompt for discarding unsaved Athena API connection edits
 */
export const confirmDiscardApiConnectionEdit = async (
  formStore: UpsertApiConnectionFormStore
) =>
  formStore.ui.showConfirm(
    formStore.t(`${TRANS_BASE}.apiConnectionEdit.message`),
    {
      title: formStore.t(`${TRANS_BASE}.apiConnectionEdit.title`),
      confirmLabel: formStore.t(`${TRANS_BASE}.apiConnectionEdit.discard`),
      cancelLabel: formStore.t('common.labels.cancel')
    }
  )

/**
 * Section-specific confirm prompt for discarding unsaved file share connection edits
 */
export const confirmDiscardFileShareConnectionEdit = async (
  formStore: UpsertFileShareFormStore
) =>
  formStore.ui.showConfirm(
    formStore.t(`${TRANS_BASE}.fileShareConnectionEdit.message`),
    {
      title: formStore.t(`${TRANS_BASE}.fileShareConnectionEdit.title`),
      confirmLabel: formStore.t(
        `${TRANS_BASE}.fileShareConnectionEdit.discard`
      ),
      cancelLabel: formStore.t('common.labels.cancel')
    }
  )
