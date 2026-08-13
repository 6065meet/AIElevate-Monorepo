import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import {
  BasicPicker,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Switch,
  Text
} from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import { usePrefersColorSchemeDark } from '@/src/hooks/usePrefersColorSchemeDark'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { LoaderStore } from '@/src/stores/LoaderStore'
import { ClaimFlowRecoveryTimelineCardSkeleton } from './ClaimFlowRecoveryTimelineCardSkeleton'
import { RecoveryTimelineChart } from './RecoveryTimelineChart'
import { RecoveryTimelineEmptyState } from './RecoveryTimelineEmptyState'
import { TRANS_BASE } from './recoveryTimelineConstants'
import {
  buildPaletteIndexMap,
  paletteStrokeVarForSlot
} from './recoveryTimelinePalette'
import type { ServiceLinePickerOption } from './recoveryTimelineTypes'
import {
  buildAggregateDataPoints,
  buildStackedDataPoints,
  formatCompactCurrency,
  sortServiceLinesByRecovery,
  totalRecoveredForLine
} from './recoveryTimelineUtils'

export interface ClaimFlowRecoveryTimelineCardProps {
  timeline: RecoveryTimelineDomain.RecoveryTimelineResponse | null
  timelineLoader: LoaderStore
  /**
   * Whether to render the service-line controls (show/hide toggle + picker).
   * The encounter detail page sets this so the controls appear whenever the
   * encounter has service lines — even a single one. The service detail page
   * leaves it off: it is inherently single-service, so the controls add nothing.
   */
  showServiceLineControls?: boolean
}

export const ClaimFlowRecoveryTimelineCard = observer(
  function ClaimFlowRecoveryTimelineCard({
    timeline,
    timelineLoader,
    showServiceLineControls = false
  }: ClaimFlowRecoveryTimelineCardProps) {
    const { t } = useTypedI18n()
    const isDark = usePrefersColorSchemeDark()
    const allowedTagVariant = isDark ? 'outline' : 'light'

    const [showServiceLines, setShowServiceLines] = useState(false)
    const [selectedServiceLineIds, setSelectedServiceLineIds] = useState<
      string[] | null
    >(null)

    // Reset service-line selection whenever the timeline changes (e.g. the user
    // navigates to a different encounter or service).
    useEffect(() => {
      setSelectedServiceLineIds(null)
    }, [timeline])

    const serviceLines = useMemo(
      () => sortServiceLinesByRecovery(timeline?.serviceLines ?? []),
      [timeline?.serviceLines]
    )

    const paletteIndexMap = useMemo(
      () => buildPaletteIndexMap(serviceLines.map(line => line.id)),
      [serviceLines]
    )

    const serviceLineOptions = useMemo<ServiceLinePickerOption[]>(
      () =>
        serviceLines.map(line => {
          const colorSlot = paletteIndexMap.get(line.id) ?? 0
          const color = paletteStrokeVarForSlot(colorSlot)
          const total = totalRecoveredForLine(line)
          const totalLabel = formatCompactCurrency(total)
          const displayLabel = `${line.label} (${totalLabel})`
          return {
            id: line.id,
            name: line.label,
            stringLabel: displayLabel,
            colorSlot,
            nameWithSwatch: (
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: color }}
                />
                <Text variant="normal" className="flex-1">
                  {line.label}
                </Text>
                <Text variant="normal">{`(${totalLabel})`}</Text>
              </span>
            )
          }
        }),
      [serviceLines, paletteIndexMap]
    )

    // When the user has not made an explicit selection yet, default to "all visible".
    const effectiveSelectedIds = useMemo(
      () => selectedServiceLineIds ?? serviceLines.map(line => line.id),
      [selectedServiceLineIds, serviceLines]
    )

    const effectiveSelectedIdSet = useMemo(
      () => new Set(effectiveSelectedIds),
      [effectiveSelectedIds]
    )

    const aggregateData = useMemo(
      () => buildAggregateDataPoints(serviceLines),
      [serviceLines]
    )

    // Stacked data is substantially more expensive than the aggregate chart,
    // and is not displayed until the user explicitly enables service lines.
    // Avoid constructing it during the default encounter-details render.
    const visibleStackedSeries = useMemo(
      () =>
        showServiceLines
          ? serviceLines.filter(line => effectiveSelectedIdSet.has(line.id))
          : [],
      [serviceLines, effectiveSelectedIdSet, showServiceLines]
    )

    const showStacked = visibleStackedSeries.length > 0

    const stackedData = useMemo(
      () =>
        showStacked
          ? buildStackedDataPoints(serviceLines, effectiveSelectedIdSet)
          : [],
      [serviceLines, effectiveSelectedIdSet, showStacked]
    )

    const currencyFormatter = useCallback(
      (amount: number): string => t('common.currency', { amount }),
      [t]
    )

    // Show the timeline and its controls whenever the encounter has service
    // lines, even if nothing has been recovered yet. A fully denied / $0-paid
    // encounter still has services worth charting (a flat-at-zero line with the
    // claim markers and the allowed guide), so we must not gate on recovery
    // data: at $0 paid the API returns service lines with no recovery points, so
    // requiring aggregateData here hid both the chart and the services toggle.
    const hasData = timeline !== null && serviceLines.length > 0

    const chartData = showStacked ? stackedData : aggregateData

    const hasSelectedServices =
      showServiceLines && effectiveSelectedIds.length > 0

    // Show the service-line controls (toggle + picker) when the host opts in
    // (the encounter detail page) and there are service lines to control. The
    // service detail page leaves them off — it is inherently single-service.
    const canShowServiceLineControls = showServiceLineControls && hasData

    return (
      <Card fullWidth>
        <CardHeader>
          <div className="flex w-full items-center justify-between gap-4">
            <CardTitle>{t(`${TRANS_BASE}.title`)}</CardTitle>
            {canShowServiceLineControls ? (
              <div className="flex items-center gap-2">
                <Switch
                  isSelected={showServiceLines}
                  onChange={setShowServiceLines}
                  label={t(`${TRANS_BASE}.controls.showServiceLines`)}
                  labelPosition="inline-before"
                  size="sm"
                />
                <BasicPicker<ServiceLinePickerOption>
                  options={serviceLineOptions}
                  optionKey="id"
                  optionLabel="nameWithSwatch"
                  aria-label={t(`${TRANS_BASE}.controls.servicesPickerLabel`)}
                  placeholder={t(
                    `${TRANS_BASE}.controls.servicesPickerPlaceholder`
                  )}
                  selectedIds={effectiveSelectedIds}
                  onChange={items =>
                    setSelectedServiceLineIds(items.map(item => item.id))
                  }
                  isDisabled={!showServiceLines}
                  isHighlighted={hasSelectedServices}
                  size="sm"
                  triggerLabelMode="text"
                  triggerTextMode="summary"
                  renderTriggerLabel={({ totalSelected }) => (
                    <span className="flex items-center gap-2">
                      {t(`${TRANS_BASE}.controls.servicesPickerPlaceholder`)}
                      {showServiceLines && totalSelected > 0 ? (
                        <span
                          className="flex h-6 items-center gap-1 rounded-[0.125rem] px-2 py-0.5 font-semibold"
                          style={{
                            background: 'var(--tokens-nav-active-bg)'
                          }}
                        >
                          {totalSelected}
                        </span>
                      ) : null}
                    </span>
                  )}
                />
              </div>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          <Loader
            stores={timelineLoader}
            loadingComponent={<ClaimFlowRecoveryTimelineCardSkeleton />}
          >
            {hasData && timeline ? (
              <RecoveryTimelineChart
                timeline={timeline}
                chartData={chartData}
                showStacked={showStacked}
                visibleStackedSeries={visibleStackedSeries}
                paletteIndexMap={paletteIndexMap}
                currencyFormatter={currencyFormatter}
                t={t}
                allowedTagVariant={allowedTagVariant}
              />
            ) : (
              <RecoveryTimelineEmptyState />
            )}
          </Loader>
        </CardContent>
      </Card>
    )
  }
)
