import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.claimFlow.2.columnInfo.daysUntilDue' as const

/**
 * Tooltip body for the Days Until Due column header info icon.
 *
 * Deliberately description-only: the cells now spell out their own state
 * ("Expired 81 days ago" next to a stopped-timer icon), so a styling legend
 * would only restate what the column already shows.
 */
export function ClaimFlowV2DaysUntilDueHeaderInfo() {
  const { t } = useTypedI18n()

  return (
    <span className="flex flex-col gap-2 text-sm font-normal">
      <span>{t(`${TRANS_BASE}.description`)}</span>
    </span>
  )
}
