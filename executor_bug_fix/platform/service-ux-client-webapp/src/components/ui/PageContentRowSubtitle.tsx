import { observer } from 'mobx-react-lite'
import { PageContentRowSubtitleSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <div
        data-testid={PageContentRowSubtitleSelectors.container}
        className={cn('font-bold leading-[150%]', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
