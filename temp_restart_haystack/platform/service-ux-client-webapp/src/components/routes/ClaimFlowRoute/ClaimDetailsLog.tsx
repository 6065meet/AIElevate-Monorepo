import { ExternalLink } from 'lucide-react'
import { DateTime } from 'luxon'
import { useEffect, useState } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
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

type ClaimDetailsLogProps = {
  id: string
}

const columns: ColumnDefinition[] = [
  { key: 'time', label: 'Time' },
  { key: 'description', label: 'Message' },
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

const TRANS_BASE = 'routes.claimFlow.1.claim' as const

const ClaimDetailsLog = ({ id }: ClaimDetailsLogProps) => {
  const { t } = useTypedI18n()
  const { error: logError } = useDebugLog()
  const [logEvent, setLogEvent] =
    useState<ClaimDomain.ClaimExecutionsSteps | null>(null)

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

  const statusRenderer = (
    status: ClaimDomain.ClaimExecutionsSteps['status']
  ) => {
    const translationKey = `${TRANS_BASE}.logs.status.${status}` as const
    // Fall back to the raw status value when no translation exists for a new/unknown status
    const label = t(translationKey)
    const item = {
      id: status,
      name: label,
      class:
        styleSuccessLog(status) ||
        styleFailedLog(status) ||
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

  const actionRenderer = (row: ClaimDomain.ClaimExecutionsSteps) => {
    return (
      <div
        data-testid={ClaimFlowRouteSelectors.agentLogViewEventButton}
        data-testid-key={row.id ?? row.step_uuid}
      >
        <Button
          variant="outline"
          iconBefore={<ExternalLink size={20} />}
          size="sm"
          style={{ zoom: 0.9 }}
          onClick={() => handleViewEvent(row)}
          aria-label={t('routes.claimFlow.1.claim.logs.columns.viewEvent')}
        >
          {t('routes.claimFlow.1.claim.logs.columns.viewEvent')}
        </Button>
      </div>
    )
  }

  const renderElement = (
    row: ClaimDomain.ClaimExecutionsSteps,
    col: ColumnDefinition
  ) => {
    switch (col.key) {
      case 'status':
        return statusRenderer(row.status)
      case 'action':
        return actionRenderer(row)
    }
  }

  const renderString = (
    row: ClaimDomain.ClaimExecutionsSteps,
    col: ColumnDefinition
  ) => {
    switch (col.key) {
      case 'time':
        return row.timestamp
          ? DateTime.fromISO(row.timestamp).toFormat('M/d/yyyy, HH:mm:ss')
          : ''
      case 'description':
        return row.description || t('common.labels.notAvailable')
      case 'stage':
        return row.pipeline_name || t('common.labels.notAvailable')
    }
  }

  const handleViewEvent = (row: ClaimDomain.ClaimExecutionsSteps) => {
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

  if (isClaimLogsLoading) {
    return (
      <div className="relative flex flex-col h-full w-full max-w-[1035px] mx-auto">
        <LoadingAnimation block="parent" />
      </div>
    )
  }

  if (!logRows.length) {
    return (
      <div className="relative flex flex-col h-full w-full max-w-[1035px] mx-auto">
        <div>{t('routes.claimFlow.1.claim.logs.noLogs')}</div>
      </div>
    )
  }

  return (
    <div className="relative flex flex-col h-full w-full max-w-[1035px] mx-auto">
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
        {logRows.map(row => {
          const rowKey = row.id ?? row.step_uuid
          return (
            // biome-ignore lint/a11y/useSemanticElements: CSS grid layout requires div; semantic table elements are incompatible with grid-based column sizing
            <div
              role="row"
              key={rowKey}
              className="grid min-h-[40px] my-1 items-center cursor-pointer bg-[#F5F5F5] hover:bg-[#EEE] dark:bg-[#2A2A2A] dark:hover:bg-[#202020] transition-colors duration-150 text-left"
              style={{ gridTemplateColumns: gridTemplate }}
              onClick={() => handleViewEvent(row)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') handleViewEvent(row)
              }}
              tabIndex={0}
              data-testid={ClaimFlowRouteSelectors.agentLogTableRow}
              data-testid-key={rowKey}
            >
              {columns.map((col, idx) => (
                // biome-ignore lint/a11y/useSemanticElements: CSS grid layout requires div; semantic table elements are incompatible with grid-based column sizing
                <div
                  role="cell"
                  key={col.key}
                  className={`flex items-center truncate px-3 min-h-[40px] ${idx === 0 ? 'border-l-[4px] border-[#CACACA] dark:border-[#000]' : ''}`}
                  data-testid={ClaimFlowRouteSelectors.agentLogTableCell}
                  data-testid-key={`${rowKey}-${col.key}`}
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
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default ClaimDetailsLog
