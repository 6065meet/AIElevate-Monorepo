import { LoadingAnimation } from '@/service-design-system'

/**
 * Loading state component for the general provision drawer
 */
export function GeneralProvisionLoadingState() {
  return (
    <div className="flex items-center justify-center h-full">
      <LoadingAnimation ariaLabel="Loading provision" />
    </div>
  )
}
