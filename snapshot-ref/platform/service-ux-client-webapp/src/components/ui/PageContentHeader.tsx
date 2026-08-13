import { observer } from 'mobx-react-lite'
import { PageContentHeaderSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'

export interface PageContentHeaderProps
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
  }: PageContentHeaderProps) => {
    return (
      <div
        data-testid={testId ?? PageContentHeaderSelectors.container}
        data-testid-key={testIdKey}
        className={cn('pb-2', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
