import { observer } from 'mobx-react-lite'
import { PageContentRowSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <div
        data-testid={PageContentRowSelectors.container}
        className={cn('flex gap-4', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
