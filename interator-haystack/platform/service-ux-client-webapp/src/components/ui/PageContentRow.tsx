import { observer } from 'mobx-react-lite'
import { PageContentRowSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export interface PageContentRowProps
  extends React.HTMLAttributes<HTMLDivElement> {
  testId?: string
  testIdKey?: string
}
export default observer(
  ({
    children,
    className,
    testId,
    testIdKey,
    ...props
  }: PageContentRowProps) => {
    return (
      <div
        data-testid={testId ?? PageContentRowSelectors.container}
        data-testid-key={testIdKey ?? props.id}
        className={cn('flex gap-4', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
