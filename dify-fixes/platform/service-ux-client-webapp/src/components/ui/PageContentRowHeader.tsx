import { observer } from 'mobx-react-lite'
import { PageContentRowHeaderSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <div
        data-testid={PageContentRowHeaderSelectors.container}
        className={cn('flex flex-col gap-1.5 flex-1', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
