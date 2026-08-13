import { observer } from 'mobx-react-lite'
import { PageContentRowHeaderSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export interface PageContentRowHeaderProps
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
  }: PageContentRowHeaderProps) => {
    return (
      <div
        data-testid={testId ?? PageContentRowHeaderSelectors.container}
        data-testid-key={testIdKey ?? props.id}
        className={cn('flex flex-col gap-1.5 flex-1', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
