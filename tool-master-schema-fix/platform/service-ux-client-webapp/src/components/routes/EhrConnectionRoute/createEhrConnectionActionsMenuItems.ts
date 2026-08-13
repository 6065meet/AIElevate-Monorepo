import {
  ClipboardCheck,
  ClipboardX,
  CloudIcon,
  HardDriveIcon,
  Pencil,
  ServerIcon,
  Trash2Icon
} from 'lucide-react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import type { ActionsMenuItem } from '@/service-design-system'
import type {
  EhrConnectionRowData,
  EhrConnectionStore
} from '@/src/stores/EhrConnectionStore'
import {
  vendorRequiresApiConnection,
  vendorRequiresDatabase,
  vendorRequiresFileShare,
  vendorSupportsAiNoteWorkflows
} from '@/src/utils/ehrVendors'
import {
  handleDelete,
  handleEdit,
  handleEhrNoteToggle,
  handleTestApiConnection,
  handleTestConnection,
  handleTestFileShareConnection
} from './EhrConnectionRoute.handlers'

const TRANS_BASE = 'routes.ehrConnection.2' as const
const TRANS_BASE_EHR_NOTES = `${TRANS_BASE}.ehrNoteUpdates` as const
const TRANS_BASE_ACTIONS = `${TRANS_BASE}.actionsMenu` as const

interface CreateEhrConnectionActionsMenuItemsOptions {
  ehrConnectionStore: EhrConnectionStore
  rowData?: EhrConnectionRowData
  isOnboarding?: boolean
  includeEdit?: boolean
}

export function createEhrConnectionActionsMenuItems({
  ehrConnectionStore,
  rowData,
  isOnboarding = false,
  includeEdit = true
}: CreateEhrConnectionActionsMenuItemsOptions): ActionsMenuItem<EhrConnectionRowData>[] {
  const { rbacStore } = ehrConnectionStore.stores
  const { t } = ehrConnectionStore
  const canEnableEhrNoteUpload = rbacStore.userCan('ENABLE_EHR_NOTE_UPLOAD')
  const supportsAiNoteWorkflows = vendorSupportsAiNoteWorkflows(
    rowData?.ehrVendorId
  )

  // Test actions are shown based on what the org's vendor requires, not on whether the
  // connection record happens to exist. An org that is missing a connection it should have
  // is exactly the case an operator needs to be told about, so the action stays visible and
  // the handler reports the missing connection instead of hiding itself. Connections that
  // exist for a vendor we have no requirements mapping for still get their action.
  const showTestDatabaseConnection =
    vendorRequiresDatabase(rowData?.ehrVendorId) ||
    rowData?.connectionId !== undefined
  const showTestApiConnection =
    vendorRequiresApiConnection(rowData?.ehrVendorId) ||
    rowData?.apiConnectionId !== undefined
  const showTestFileShareConnection =
    vendorRequiresFileShare(rowData?.ehrVendorId) ||
    rowData?.smbConnectionId !== undefined

  const menuItems: ActionsMenuItem<EhrConnectionRowData>[] = [
    {
      id: EhrConnectionRouteSelectors.rowActions.ehrNoteToggle,
      label: t(`${TRANS_BASE_EHR_NOTES}.label`, {
        action: rowData?.notes
          ? t('common.labels.disable')
          : t('common.labels.enable')
      }),
      icon: rowData?.notes ? ClipboardX : ClipboardCheck,
      onAction: handleEhrNoteToggle(ehrConnectionStore),
      show: canEnableEhrNoteUpload && supportsAiNoteWorkflows,
      tooltip: t(`${TRANS_BASE_EHR_NOTES}.tooltip`)
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.testConnection,
      label: t(`${TRANS_BASE_ACTIONS}.testDatabaseConnection.label`),
      icon: ServerIcon,
      onAction: handleTestConnection(ehrConnectionStore, isOnboarding),
      show: showTestDatabaseConnection
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.testApiConnection,
      label: t(`${TRANS_BASE_ACTIONS}.testApiConnection.label`),
      icon: CloudIcon,
      onAction: handleTestApiConnection(ehrConnectionStore),
      show: showTestApiConnection
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.testFileShareConnection,
      label: t(`${TRANS_BASE_ACTIONS}.testFileShareConnection.label`),
      icon: HardDriveIcon,
      onAction: handleTestFileShareConnection(ehrConnectionStore),
      show: showTestFileShareConnection
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.delete,
      label: t('common.labels.delete'),
      icon: Trash2Icon,
      onAction: handleDelete(ehrConnectionStore)
    }
  ]

  if (includeEdit) {
    menuItems.unshift({
      id: EhrConnectionRouteSelectors.rowActions.edit,
      label: t('common.labels.edit'),
      icon: Pencil,
      onAction: handleEdit(ehrConnectionStore, isOnboarding)
    })
  }

  return menuItems
}
