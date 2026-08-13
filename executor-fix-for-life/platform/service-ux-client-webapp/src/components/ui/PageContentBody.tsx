import { observer } from 'mobx-react-lite'
import { PageContentBodySelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'

interface PageContentBodyProps extends React.HTMLAttributes<HTMLDivElement> {
  testIdKey?: string
}

export default observer(
  ({ children, className, testIdKey, ...props }: PageContentBodyProps) => {
    return (
      <div
        data-testid={PageContentBodySelectors.container}
        data-testid-key={testIdKey}
        className={cn(
          'relative flex-1 screen:overflow-auto flex flex-col pt-2 pb-4',
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)
