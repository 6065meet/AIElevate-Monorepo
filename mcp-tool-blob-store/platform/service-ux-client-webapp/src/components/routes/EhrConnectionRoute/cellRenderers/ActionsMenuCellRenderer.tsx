import type { ICellRendererParams } from 'ag-grid-community'
import {
  ClipboardCheck,
  ClipboardX,
  MoreVertical,
  Pencil,
  ServerIcon,
  Trash2Icon
} from 'lucide-react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import {
  BasicMenu,
  MenuItem,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { EhrConnectionRowData } from '@/src/stores/EhrConnectionStore'

/**
 * Cell renderer factory for the actions menu column
 */
export const createActionsMenuCellRenderer = (
  onEdit: (rowData: EhrConnectionRowData) => void,
  onTestConnection: (rowData: EhrConnectionRowData) => void,
  onDelete: (rowData: EhrConnectionRowData) => void,
  onEhrNoteToggle: (rowData: EhrConnectionRowData) => void,
  canEnableEhrNoteUpload: boolean,
  t: UseTypedI18n['t']
) => {
  return (params: ICellRendererParams<EhrConnectionRowData>) => {
    const rowData = params.data
    if (!rowData) return null

    const iconSize = 16
    const iconClass = 'mr-1'
    const menuItemClass = 'mb-2'

    return (
      <div
        className="w-full text-center table"
        data-testid={EhrConnectionRouteSelectors.rowActionsMenuContainer}
        data-testid-key={rowData.id}
      >
        <BasicMenu
          icon={<MoreVertical size={iconSize} />}
          variant="ghost"
          size="sm"
          testIdKey={EhrConnectionRouteSelectors.rowActionsMenu}
          buttonClassName="table-cell align-middle mx-auto"
        >
          {/* Edit */}
          <MenuItem
            onAction={() => onEdit(rowData)}
            className={menuItemClass}
            id={EhrConnectionRouteSelectors.rowActions.edit}
          >
            <Pencil size={iconSize} className={iconClass} />
            {t('common.labels.edit')}
          </MenuItem>

          {/* EHR Note Uploads */}
          {canEnableEhrNoteUpload && (
            <TooltipTrigger>
              <MenuItem
                onAction={() => onEhrNoteToggle(rowData)}
                className={menuItemClass}
                id={EhrConnectionRouteSelectors.rowActions.ehrNoteToggle}
              >
                {rowData.notes ? (
                  <ClipboardX size={iconSize} className={iconClass} />
                ) : (
                  <ClipboardCheck size={iconSize} className={iconClass} />
                )}
                {t('routes.ehrConnection.ehrNoteUpdates.label', {
                  action: rowData.notes
                    ? t('common.labels.disable')
                    : t('common.labels.enable')
                })}
              </MenuItem>
              {/* FIXME Tooltips do not trigger when wrapping MenuItem */}
              <Tooltip>
                <div className="max-w-[400px]">
                  {t('routes.ehrConnection.ehrNoteUpdates.tooltip')}
                </div>
              </Tooltip>
            </TooltipTrigger>
          )}

          {/* Test Connection */}
          <MenuItem
            onAction={() => onTestConnection(rowData)}
            className={menuItemClass}
            id={EhrConnectionRouteSelectors.rowActions.testConnection}
          >
            <ServerIcon size={iconSize} className={iconClass} />
            {t('common.labels.testConnection')}
          </MenuItem>

          {/* Delete */}
          <MenuItem
            onAction={() => onDelete(rowData)}
            id={EhrConnectionRouteSelectors.rowActions.delete}
          >
            <Trash2Icon size={iconSize} className={iconClass} />
            {t('common.labels.delete')}
          </MenuItem>
        </BasicMenu>
      </div>
    )
  }
}
