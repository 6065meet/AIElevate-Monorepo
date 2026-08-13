import {
  ClipboardCheck,
  ClipboardX,
  HardDriveIcon,
  Pencil,
  ServerIcon,
  Trash2Icon
} from 'lucide-react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import type {
  EhrConnectionRowData,
  EhrConnectionStore
} from '@/src/stores/EhrConnectionStore'
import {
  handleDelete,
  handleEdit,
  handleEhrNoteToggle,
  handleTestConnection,
  handleTestFileShareConnection
} from './EhrConnectionRoute.handlers'

const TRANS_BASE = 'routes.ehrConnection' as const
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
      show: canEnableEhrNoteUpload,
      tooltip: t(`${TRANS_BASE_EHR_NOTES}.tooltip`)
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.testConnection,
      label: t(`${TRANS_BASE_ACTIONS}.testDatabaseConnection.label`),
      icon: ServerIcon,
      onAction: handleTestConnection(ehrConnectionStore, isOnboarding)
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.testFileShareConnection,
      label: t(`${TRANS_BASE_ACTIONS}.testFileShareConnection.label`),
      icon: HardDriveIcon,
      onAction: handleTestFileShareConnection(ehrConnectionStore),
      show: rowData?.smbConnectionId !== undefined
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
