import { observer } from 'mobx-react-lite'
import { cn } from '@/src/libs/utils'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <div
        data-testid="page-content-body"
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
