import { observer } from 'mobx-react-lite'
import { cn } from '@/src/libs/utils'
export const DEFAULT_X_PADDING_CLASS = 'screen:px-6'
export const DEFAULT_Y_PADDING_CLASS = 'screen:pt-4'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <div
        data-testid="page-content"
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
