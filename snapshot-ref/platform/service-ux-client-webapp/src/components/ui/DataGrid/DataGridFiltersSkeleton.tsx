import { Skeleton } from '@/service-design-system'

/**
 * Skeleton loading state for the filters bar
 * Displays placeholder elements that match the layout of DataGridFilters
 */
export function DataGridFiltersSkeleton() {
  return (
    <div className="flex flex-wrap gap-2 items-center justify-between print:hidden p-1">
      <div className="flex flex-wrap gap-2 items-center">
        {/* Filter skeleton placeholders */}
        <Skeleton className="h-8 w-32 rounded" />
        <Skeleton className="h-8 w-40 rounded" />
        <Skeleton className="h-8 w-36 rounded" />
        {/* Add filter button skeleton */}
        <Skeleton className="h-8 w-8 rounded" />
      </div>
      <div className="flex gap-2 items-center">
        {/* Search input skeleton */}
        <Skeleton className="h-9 w-[20rem] rounded" />
      </div>
    </div>
  )
}
