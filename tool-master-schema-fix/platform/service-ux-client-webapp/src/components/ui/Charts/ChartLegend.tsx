import { TestSelectors } from '@/library-common-resources/testing'

/**
 * Custom legend component for charts
 */
export const ChartLegend = ({
  dataKeys,
  colorMap
}: {
  dataKeys: string[]
  colorMap: Map<string, string>
}) => {
  return (
    <div
      className="flex items-center justify-center gap-4 pt-3"
      data-testid={TestSelectors.webapp.ChartLegendSelectors.container}
    >
      {dataKeys.map(dataKey => {
        const color = colorMap.get(dataKey)
        return (
          <div
            key={dataKey}
            className="flex items-center gap-1.5"
            data-testid={TestSelectors.webapp.ChartLegendSelectors.item}
          >
            <div
              className="h-2 w-2 shrink-0 rounded-[2px]"
              style={{
                backgroundColor: color
              }}
              data-testid={
                TestSelectors.webapp.ChartLegendSelectors.colorIndicator
              }
            />
            <span
              className="text-xs text-token-base-text-50"
              data-testid={TestSelectors.webapp.ChartLegendSelectors.label}
            >
              {dataKey}
            </span>
          </div>
        )
      })}
    </div>
  )
}
