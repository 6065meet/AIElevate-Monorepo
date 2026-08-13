import { observer } from 'mobx-react-lite'
import { cn } from '@/src/libs/utils'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <div
        data-testid="page-content-row"
        className={cn('flex gap-4', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
