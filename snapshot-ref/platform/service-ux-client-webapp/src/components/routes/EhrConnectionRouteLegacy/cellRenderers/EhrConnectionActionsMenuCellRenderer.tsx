import type { ICellRendererParams } from 'ag-grid-community'
import {
  ClipboardCheck,
  ClipboardX,
  Pencil,
  ServerIcon,
  Trash2Icon
} from 'lucide-react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { EhrConnectionRowDataLegacy } from '@/src/stores/EhrConnectionStoreLegacy'
import {
  handleDelete,
  handleEdit,
  handleEhrNoteToggle,
  handleTestConnection
} from '../EhrConnectionRoute.handlers.Legacy'

/**
 * Cell renderer for the EHR connection actions menu
 */
export const EhrConnectionActionsMenuCellRenderer = (
  params: ICellRendererParams<EhrConnectionRowDataLegacy> & {
    isOnboarding?: boolean
  }
) => {
  const { t } = useTypedI18n()
  const { ehrConnectionStoreLegacy, rbacStore } = useStores()
  const isOnboarding = params.isOnboarding ?? false

  if (!params.data) return null

  const canEnableEhrNoteUpload = rbacStore.userCan('ENABLE_EHR_NOTE_UPLOAD')

  const menuItems: ActionsMenuItem<EhrConnectionRowDataLegacy>[] = [
    {
      id: EhrConnectionRouteSelectors.rowActions.edit,
      label: t('common.labels.edit'),
      icon: Pencil,
      onAction: handleEdit(ehrConnectionStoreLegacy, isOnboarding)
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.ehrNoteToggle,
      label: t('routes.ehrConnection.ehrNoteUpdates.label', {
        action: params.data.notes
          ? t('common.labels.disable')
          : t('common.labels.enable')
      }),
      icon: params.data.notes ? ClipboardX : ClipboardCheck,
      onAction: handleEhrNoteToggle(ehrConnectionStoreLegacy),
      show: canEnableEhrNoteUpload,
      tooltip: t('routes.ehrConnection.ehrNoteUpdates.tooltip')
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.testConnection,
      label: t('common.labels.testConnection'),
      icon: ServerIcon,
      onAction: handleTestConnection(ehrConnectionStoreLegacy, isOnboarding)
    },
    {
      id: EhrConnectionRouteSelectors.rowActions.delete,
      label: t('common.labels.delete'),
      icon: Trash2Icon,
      onAction: handleDelete(ehrConnectionStoreLegacy)
    }
  ]

  return (
    <ActionsMenuCellRenderer
      params={params}
      menuItems={menuItems}
      testId={EhrConnectionRouteSelectors.rowActionsMenuContainer}
      menuTestIdKey={EhrConnectionRouteSelectors.rowActionsMenu}
    />
  )
}
