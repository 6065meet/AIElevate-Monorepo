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
    <div className="flex items-center justify-center gap-4 pt-3">
      {dataKeys.map(dataKey => {
        const color = colorMap.get(dataKey)
        return (
          <div key={dataKey} className="flex items-center gap-1.5">
            <div
              className="h-2 w-2 shrink-0 rounded-[2px]"
              style={{
                backgroundColor: color
              }}
            />
            <span className="text-xs text-muted-foreground">{dataKey}</span>
          </div>
        )
      })}
    </div>
  )
}
