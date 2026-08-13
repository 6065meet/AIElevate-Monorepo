import { observer } from 'mobx-react-lite'
import { cn } from '@/src/libs/utils'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <div
        data-testid="page-content-header"
        className={cn('pb-2', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
