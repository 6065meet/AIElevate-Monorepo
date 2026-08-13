import type { UpsertDatabaseConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore'
import type { UpsertOrganizationDetailsFormStore } from '@/src/stores/EhrConnectionStore/UpsertOrganizationDetailsFormStore'

const TRANS_BASE =
  'routes.ehrConnection.editOrganization.unsavedChanges' as const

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
