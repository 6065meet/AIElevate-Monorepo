import { observer } from 'mobx-react-lite'
import { PageContentSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'

export const DEFAULT_X_PADDING_CLASS = 'screen:px-6'
export const DEFAULT_Y_PADDING_CLASS = 'screen:pt-4'

interface PageContentProps extends React.HTMLAttributes<HTMLDivElement> {
  testIdKey?: string
}

export default observer(
  ({ children, className, testIdKey, ...props }: PageContentProps) => {
    return (
      <div
        data-testid={PageContentSelectors.container}
        data-testid-key={testIdKey}
        className={cn(
          'relative flex-1 screen:overflow-auto flex flex-col',
          DEFAULT_X_PADDING_CLASS,
          DEFAULT_Y_PADDING_CLASS,
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)
