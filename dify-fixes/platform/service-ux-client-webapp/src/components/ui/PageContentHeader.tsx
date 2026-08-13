import { observer } from 'mobx-react-lite'
import { PageContentHeaderSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <div
        data-testid={PageContentHeaderSelectors.container}
        className={cn('pb-2', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
