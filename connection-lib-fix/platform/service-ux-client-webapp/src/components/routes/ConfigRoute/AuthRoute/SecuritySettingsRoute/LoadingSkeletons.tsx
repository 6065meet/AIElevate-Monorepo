import { Skeleton } from '@ailevate/design-system'

export const LoadingSkeletons = () => (
  <div
    className="flex flex-col w-[640px] pt-4 space-y-8"
    role="presentation"
    aria-hidden="true"
  >
    {/* Page Title and Description */}
    <div className="w-full mb-0">
      <Skeleton className="h-8 w-64 mb-2" />
      <Skeleton className="h-4 w-96" />
    </div>

    {/* Card: IP Allow List */}
    <div className="w-full bg-white border border-neutral-300 rounded-xl p-6 shadow-sm space-y-6 dark:bg-neutral-900 dark:border-neutral-800 dark:shadow">
      {/* Card header with toggle */}
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-6 w-40 mb-1" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-6 w-12 rounded-full" />
      </div>
      {/* Table header (no border for top panel) */}
      <div className="flex w-full pb-2">
        <Skeleton className="h-4 w-40 mr-4" />
        <Skeleton className="h-4 w-40" />
      </div>
      {/* Input row */}
      <div className="flex items-center w-full py-2">
        <Skeleton className="h-9 w-48 mr-4" />
        <Skeleton className="h-9 w-64 mr-4" />
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>
      {/* Add button */}
      <div className="pt-2">
        <Skeleton className="h-9 w-40 rounded" />
      </div>
    </div>

    {/* Card: Trusted Domain List */}
    <div className="w-full bg-white border border-neutral-300 rounded-xl p-6 shadow-sm space-y-6 dark:bg-neutral-900 dark:border-neutral-800 dark:shadow">
      {/* Card header with toggle */}
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-6 w-40 mb-1" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-6 w-12 rounded-full" />
      </div>
      {/* Table header (no border for bottom panel) */}
      <div className="flex w-full pb-2">
        <Skeleton className="h-4 w-40 mr-4" />
        <Skeleton className="h-4 w-40" />
      </div>
      {/* Input row */}
      <div className="flex items-center w-full py-2">
        <Skeleton className="h-9 w-48 mr-4" />
        <Skeleton className="h-9 w-64 mr-4" />
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>
      {/* Add button */}
      <div className="pt-2">
        <Skeleton className="h-9 w-40 rounded" />
      </div>
    </div>
  </div>
)
