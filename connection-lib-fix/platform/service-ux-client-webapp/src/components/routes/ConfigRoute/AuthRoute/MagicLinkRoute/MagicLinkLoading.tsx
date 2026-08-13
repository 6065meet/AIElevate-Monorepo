import { Skeleton } from '@ailevate/design-system'

export const MagicLinkLoading = () => (
  <div
    className="flex flex-col w-[720px] space-y-8"
    role="presentation"
    aria-hidden="true"
  >
    {/* Header section */}
    <div className="flex flex-col space-y-4">
      {/* Title and description */}
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>

      {/* Status and Protocol section */}
      <div className="flex justify-between items-center pt-2">
        <div className="flex items-center gap-3">
          <Skeleton className="h-5 w-14" />
          <Skeleton className="h-5 w-20" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-5 w-14" />
          <Skeleton className="h-5 w-14" />
        </div>
      </div>
    </div>

    {/* Main content sections */}
    <div className="space-y-8">
      {/* General section */}
      <section className="space-y-6">
        <Skeleton className="h-5 w-20" />
        {/* Toggle rows */}
        {[
          { id: 'signup', width: '40' },
          { id: 'activate', width: '38' }
        ].map(item => (
          <div key={item.id} className="flex justify-between items-start py-2">
            <div className="space-y-1">
              <Skeleton className={`h-4 w-${item.width}`} />
              <Skeleton className="h-3.5 w-[420px]" />
            </div>
            <Skeleton className="h-5 w-10" />
          </div>
        ))}
      </section>

      {/* Magic Link Expiry Time section */}
      <section className="space-y-3">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-3.5 w-[460px]" />
        <div className="pt-1">
          <Skeleton className="h-9 w-44" />
        </div>
      </section>

      {/* Email Subject section */}
      <section className="space-y-3">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-3.5 w-[460px]" />
        <div className="pt-1 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-9" />
          </div>
        </div>
        <div className="pt-1">
          <Skeleton className="h-9 w-32" />
        </div>
      </section>

      {/* Default Role for Magic Link Registration section */}
      <section className="space-y-3">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-3.5 w-[460px]" />
        <div className="pt-1 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-9" />
          </div>
        </div>
        <div className="pt-1">
          <Skeleton className="h-9 w-32" />
        </div>
      </section>
    </div>
  </div>
)
