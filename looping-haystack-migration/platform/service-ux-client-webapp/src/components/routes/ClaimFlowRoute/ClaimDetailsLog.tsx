import { ExternalLink } from 'lucide-react'
import { DateTime } from 'luxon'
import { useEffect, useState } from 'react'
import type { Schemas } from '@/library-common-resources/schemas'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { isDefined } from '@/library-common-resources/utils/predicates'
import {
  BasicTag,
  BasicTagGroup,
  Button,
  LoadingAnimation
} from '@/service-design-system'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetClaimLogsQuery } from '@/src/queries/useGetClaimLogsQuery'

type ColumnDefinition = {
  key: string
  label: string
}

const columns: ColumnDefinition[] = [
  { key: 'time', label: 'Time' },
  { key: 'message', label: 'Message' },
  { key: 'stage', label: 'Stage' },
  { key: 'status', label: 'Status' },
  { key: 'action', label: '' }
]
const gridTemplate = [
  '160px', // Time
  '338px', // Message
  '260px', // Stage
  '120px', // Status
  '140px' // Action
].join(' ')

const ClaimDetailsLog = ({ id }: { id: string }) => {
  const { t } = useTypedI18n()
  const { error: logError } = useDebugLog()
  const [logEvent, setLogEvent] = useState<Schemas.ClaimLogEvent | null>(null)

  // Fetch claim logs
  const {
    data: logRows = [],
    isLoading: isClaimLogsLoading,
    isError: isClaimLogsError,
    error: claimLogsError
  } = useGetClaimLogsQuery({ id }, isDefined(id))

  useEffect(() => {
    if (isClaimLogsError) {
      logError(`Failed to fetch claim logs: ${claimLogsError.message}`)
      throw claimLogsError
    }
  }, [isClaimLogsError, claimLogsError])

  const styleFailedLog = (status: string) => {
    if (status.toLowerCase() === 'failed') {
      return 'bg-[#FDF6F6] text-[#DC2626] dark:bg-red-900/40 dark:text-[#FF5050]'
    }
    return null
  }

  const styleSuccessLog = (status: string) => {
    if (
      status.toLowerCase() === 'success' ||
      status.toLowerCase() === 'succeeded'
    ) {
      return 'bg-[#DDF8DE] text-[#077D56] dark:bg-green-900/40 dark:text-[#DDF8DE]'
    }
    return null
  }

  const styleRunningLog = (status: string) => {
    if (status.toLowerCase() === 'running') {
      return 'bg-[#FFF6CE] text-[#505050] dark:bg-yellow-900/40 dark:text-[#FDE68A]'
    }
    return null
  }

  const statusRenderer = (status: Schemas.ClaimLogEvent['status']) => {
    const item = {
      id: status,
      name: t(`routes.claimFlow.claim.logs.status.${status}`) || status,
      class:
        styleSuccessLog(status) ||
        styleFailedLog(status) ||
        styleRunningLog(status) ||
        'bg-[#F5F5F5] text-[#252525]'
    }
    return (
      <div
        data-testid={ClaimFlowRouteSelectors.agentLogStatusBadge}
        data-testid-key={status.toLowerCase()}
      >
        <BasicTagGroup items={[item]} className="pill-group inline-block">
          {item => (
            <BasicTag
              key={item.id}
              textValue={item.name}
              className={item.class}
              size="micro"
            >
              {item.name}
            </BasicTag>
          )}
        </BasicTagGroup>
      </div>
    )
  }

  const actionRenderer = (row: Schemas.ClaimLogEvent) => {
    return (
      <div
        data-testid={ClaimFlowRouteSelectors.agentLogViewEventButton}
        data-testid-key={row.id}
      >
        <Button
          variant="outline"
          iconBefore={<ExternalLink size={20} />}
          size="sm"
          style={{ zoom: 0.9 }}
          onClick={() => handleViewEvent(row)}
          aria-label={t('routes.claimFlow.claim.logs.columns.viewEvent')}
        >
          {t('routes.claimFlow.claim.logs.columns.viewEvent')}
        </Button>
      </div>
    )
  }

  const renderElement = (row: Schemas.ClaimLogEvent, col: ColumnDefinition) => {
    switch (col.key) {
      case 'status':
        return statusRenderer(row.status)
      case 'action':
        return actionRenderer(row)
    }
  }

  const renderString = (row: Schemas.ClaimLogEvent, col: ColumnDefinition) => {
    switch (col.key) {
      case 'time':
        return row.started_at
          ? DateTime.fromISO(row.started_at).toFormat('M/d/yyyy, HH:mm:ss')
          : ''
      case 'message':
        return row.error || row.node_type || t('common.labels.notAvailable')
      case 'stage':
        return row.title || t('common.labels.notAvailable')
    }
  }

  const handleViewEvent = (row: Schemas.ClaimLogEvent) => {
    setLogEvent(row)
  }

  useEffect(() => {
    if (logEvent) {
      const jsonStr = JSON.stringify(logEvent, null, 2)
      const blob = new Blob([jsonStr], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
      setLogEvent(null) // Reset logEvent after opening
    }
  }, [logEvent])

  return (
    <div className="relative flex flex-col h-full w-full max-w-[1035px] mx-auto">
      {isClaimLogsLoading && <LoadingAnimation block="parent" />}
      {/* Header using CSS grid */}
      <div
        className="grid bg-dialog-background"
        style={{ gridTemplateColumns: gridTemplate }}
        data-testid={ClaimFlowRouteSelectors.agentLogTableHeader}
        data-testid-key="header"
      >
        {columns.map((col, idx) => (
          <div
            key={col.key}
            className="font-semibold truncate px-3 py-1"
            data-testid={ClaimFlowRouteSelectors.agentLogTableHeaderCell}
            data-testid-key={col.key}
          >
            <span className="truncate block w-full">{col.label}</span>
          </div>
        ))}
      </div>

      {/* Scrollable Rows using CSS grid */}
      <div className="screen:overflow-y-auto">
        {logRows.map(row => (
          <button
            type="button"
            key={row.id}
            className="grid min-h-[40px] my-1 items-center cursor-pointer bg-[#F5F5F5] hover:bg-[#EEE] dark:bg-[#2A2A2A] dark:hover:bg-[#202020] transition-colors duration-150 text-left"
            style={{ gridTemplateColumns: gridTemplate }}
            onClick={() => handleViewEvent(row)}
            data-testid={ClaimFlowRouteSelectors.agentLogTableRow}
            data-testid-key={row.id}
          >
            {columns.map((col, idx) => (
              <div
                key={col.key}
                className={`flex items-center truncate px-3 min-h-[40px] ${idx === 0 ? 'border-l-[4px] border-[#CACACA] dark:border-[#000]' : ''}`}
                data-testid={ClaimFlowRouteSelectors.agentLogTableCell}
                data-testid-key={`${row.id}-${col.key}`}
              >
                {col.key === 'status' || col.key === 'action' ? (
                  renderElement(row, col)
                ) : (
                  <span
                    className="truncate block w-full"
                    title={renderString(row, col)}
                  >
                    {renderString(row, col)}
                  </span>
                )}
              </div>
            ))}
          </button>
        ))}
      </div>
    </div>
  )
}

export default ClaimDetailsLog
