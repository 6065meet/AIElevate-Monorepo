import { LoadingAnimation } from '@/service-design-system'

/**
 * Loading state component for the modifier drawer
 */
export function GeneralModifierLoadingState() {
  return (
    <div className="flex items-center justify-center h-full">
      <LoadingAnimation ariaLabel="Loading modifier" />
    </div>
  )
}
