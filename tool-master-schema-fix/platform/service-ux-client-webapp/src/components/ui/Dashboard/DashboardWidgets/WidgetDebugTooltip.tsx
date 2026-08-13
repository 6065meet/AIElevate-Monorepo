import type { DashboardKPIWidgetStore } from '@/src/stores/DashboardStore'

export const WidgetDebugTooltip = ({
  widgetStore: widget
}: {
  widgetStore: DashboardKPIWidgetStore
}) => {
  return (
    <div className="absolute bg-black text-white p-2 rounded top-0 left-0 opacity-0 hover:opacity-100">
      {widget.loadAttempts < 1 ? (
        <p>(unloaded)</p>
      ) : (
        <p className="text-gray-500">Loaded {widget.loadAttempts} times</p>
      )}
      <h2>{widget.isLoading ? 'Loading...' : null}</h2>
      {widget.errorAsString && (
        <p className="text-token-error-text">{widget.errorAsString}</p>
      )}
      <dl className="grid grid-cols-2 gap-1">
        <dt>Current value</dt>
        <dd>
          {widget.entity?.currentValue?.value === undefined ? (
            <span className="text-gray-500">undefined</span>
          ) : (
            widget.entity.currentValue.value
          )}
        </dd>

        <dt>Current value units</dt>
        <dd>
          {widget.entity?.currentValue?.unit === undefined ? (
            <span className="text-gray-500">undefined</span>
          ) : (
            widget.entity.currentValue.unit
          )}
        </dd>

        <dt>Comparison value</dt>
        <dd>
          {widget.entity?.comparisonValue?.value === undefined ? (
            <span className="text-gray-500">undefined</span>
          ) : (
            widget.entity.comparisonValue.value
          )}
        </dd>

        <dt>Comparison value units</dt>
        <dd>
          {widget.entity?.comparisonValue?.unit === undefined ? (
            <span className="text-gray-500">undefined</span>
          ) : (
            widget.entity.comparisonValue.unit
          )}
        </dd>
      </dl>
    </div>
  )
}
