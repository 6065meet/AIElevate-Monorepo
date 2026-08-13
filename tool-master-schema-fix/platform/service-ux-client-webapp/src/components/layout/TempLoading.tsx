import { LoadingSpinner } from '@/service-design-system'

export const TempLoading = ({ testId }: { testId: string }) => (
  <div className="flex items-center justify-center h-full" data-testid={testId}>
    <LoadingSpinner block="screen" />
  </div>
)
