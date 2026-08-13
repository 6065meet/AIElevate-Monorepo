import { Skeleton } from '@/service-design-system'

/**
 * DataGridSkeleton - Loading skeleton for DataGrid
 *
 * This component displays a skeleton while the grid data is loading.
 * It mimics the layout of AG Grid with a header row and several data rows.
 */
export function DataGridSkeleton() {
  return (
    <div className="flex flex-col h-full flex-1 min-h-0 border rounded-md overflow-hidden">
      {/* Grid header skeleton */}
      <div className="flex items-center gap-2 border-b p-3 bg-muted/30">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-5 flex-1" />
      </div>

      {/* Grid rows skeleton */}
      <div className="flex-1 flex flex-col gap-px">
        {Array.from({ length: 10 }, (_, i) => `skeleton-row-${i}`).map(key => (
          <div key={key} className="flex items-center gap-2 p-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 flex-1" />
          </div>
        ))}
      </div>
    </div>
  )
}
