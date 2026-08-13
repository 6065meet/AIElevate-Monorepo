import { Skeleton } from '@/service-design-system'

interface DataGridFiltersSkeletonProps {
  showFilters?: boolean
  showSearch?: boolean
  showCustomActions?: boolean
}

/**
 * Skeleton loading state for the filters bar
 * Displays placeholder elements that match the layout of DataGridFilters
 */
export function DataGridFiltersSkeleton({
  showFilters = true,
  showSearch = true,
  showCustomActions = false
}: DataGridFiltersSkeletonProps) {
  return (
    <div className="flex w-full flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-4">
        {/* Matches the max-w-[20rem] search box in DataGridFilters, so the
            skeleton doesn't shift width once data loads. */}
        {showSearch && <Skeleton className="h-9 w-[20rem] rounded" />}

        {showFilters && <Skeleton className="h-8 w-24 rounded" />}

        <Skeleton className="h-5 w-20 rounded" />
      </div>

      {showCustomActions && (
        <div className="flex justify-end sm:flex-none">
          <Skeleton className="h-9 w-28 rounded" />
        </div>
      )}
    </div>
  )
}
