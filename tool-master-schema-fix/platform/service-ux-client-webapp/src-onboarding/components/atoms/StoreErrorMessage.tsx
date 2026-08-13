import { CircleAlert } from 'lucide-react'
import { Paragraph } from '@/service-design-system'
import type { FlagsStore } from '@/src-onboarding/stores/FlagsStore'

/**
 * Displays the error message from a FlagsStore in red with an alert icon.
 * Renders nothing when the store has no error.
 */
export function StoreErrorMessage({
  flag
}: {
  flag: FlagsStore
}): React.ReactElement | null {
  if (!flag.isError || !flag.errorMessage) {
    return null
  }

  return (
    <div className="flex items-center gap-2">
      <CircleAlert className="h-5 w-5 shrink-0 text-destructive" />
      <Paragraph variant="body" tone="error">
        {flag.errorMessage}
      </Paragraph>
    </div>
  )
}
