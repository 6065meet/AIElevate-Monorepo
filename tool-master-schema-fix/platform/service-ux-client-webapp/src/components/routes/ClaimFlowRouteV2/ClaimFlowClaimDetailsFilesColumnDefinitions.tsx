import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { FileDown } from 'lucide-react'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import { DateCellRenderer } from '@/src/components/ui/DateCellRenderer'
import type { ClaimFlowV2ClaimFileEntity } from '@/src/entities/ClaimFlowV2ClaimFileEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ClaimFlowClaimDetailsFilesTabStore } from '@/src/stores/ClaimFlowClaimDetailsFilesTabStore'
import { actionsColumn } from '@/src/utils/agGridActionsColumn'
import { cellTextMode } from '@/src/utils/agGridCellTextMode'
import { ClaimFlowClaimDetailsFilesActionsMenuCell } from './ClaimFlowClaimDetailsFilesActionsMenuCell'

const TRANS_BASE = 'routes.claimFlow.2.claimDetails.tabs.files' as const

function renderFileTypeTag(
  params: ICellRendererParams<ClaimFlowV2ClaimFileEntity>
) {
  const file = params.data

  if (!file) {
    return null
  }

  return (
    <div className="flex items-center h-full">
      <BasicTagGroup
        items={[
          {
            id: file.type,
            name: file.fileTypeLabel
          }
        ]}
        aria-label={file.fileTypeLabel}
      >
        {item => (
          <BasicTag
            key={item.id}
            textValue={item.name}
            variant="light"
            size="micro"
            shape="pill"
          >
            {item.name}
          </BasicTag>
        )}
      </BasicTagGroup>
    </div>
  )
}

function renderUploadedAt(
  params: ICellRendererParams<ClaimFlowV2ClaimFileEntity>
) {
  return (
    <div className="inline-flex items-center w-full">
      <span aria-hidden="true">
        <FileDown size={16} className="mr-2 shrink-0" focusable="false" />
      </span>
      <span className="truncate flex-1">
        <DateCellRenderer params={params} />
      </span>
    </div>
  )
}

/**
 * Creates column definitions for the claim-details files grid.
 */
export function createColumnDefinitions(
  t: UseTypedI18n['t'],
  store: ClaimFlowClaimDetailsFilesTabStore
): ColDef<ClaimFlowV2ClaimFileEntity>[] {
  return [
    {
      field: 'filename',
      headerName: t(`${TRANS_BASE}.table.fileName`),
      flex: 1,
      minWidth: 320,
      ...cellTextMode('ellipsis'),
      tooltipField: 'filename'
    },
    {
      field: 'fileTypeLabel',
      headerName: t(`${TRANS_BASE}.table.fileType`),
      width: 120,
      maxWidth: 140,
      cellRenderer: renderFileTypeTag,
      tooltipField: 'fileTypeLabel'
    },
    {
      field: 'uploadedAt',
      headerName: t(`${TRANS_BASE}.table.dateUploaded`),
      width: 210,
      minWidth: 210,
      sort: 'desc',
      cellRenderer: renderUploadedAt,
      tooltipValueGetter: params => params.data?.uploadedAtLabel ?? ''
    },
    {
      ...actionsColumn<ClaimFlowV2ClaimFileEntity>({
        t,
        cellRenderer: (
          params: ICellRendererParams<ClaimFlowV2ClaimFileEntity>
        ) => (
          <ClaimFlowClaimDetailsFilesActionsMenuCell
            params={params}
            store={store}
          />
        )
      })
    }
  ]
}
