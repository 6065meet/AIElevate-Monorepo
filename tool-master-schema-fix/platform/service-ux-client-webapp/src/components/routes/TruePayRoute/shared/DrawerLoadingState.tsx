import { LoadingSpinner } from '@/service-design-system'

interface DrawerLoadingStateProps {
  ariaLabel: string
}

/**
 * Shared loading state component for drawers
 */
export function DrawerLoadingState({ ariaLabel }: DrawerLoadingStateProps) {
  return (
    <div className="flex items-center justify-center h-full">
      <LoadingSpinner ariaLabel={ariaLabel} />
    </div>
  )
}
