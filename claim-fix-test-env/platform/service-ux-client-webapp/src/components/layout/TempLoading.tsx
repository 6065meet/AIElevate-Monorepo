import { LoadingAnimation } from '@/service-design-system'

export const TempLoading = ({ testId }: { testId: string }) => (
  <div className="flex items-center justify-center h-full" data-testid={testId}>
    <LoadingAnimation block="screen" />
  </div>
)
