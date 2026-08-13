import { Skeleton } from '@/service-design-system'

export default function DatastoreConnectionLoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-full rounded-md" />
      <Skeleton className="h-32 w-full rounded-md" />
      <Skeleton className="h-24 w-full rounded-md" />
    </div>
  )
}
