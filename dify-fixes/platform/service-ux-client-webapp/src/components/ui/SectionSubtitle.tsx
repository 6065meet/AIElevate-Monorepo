import { observer } from 'mobx-react-lite'
import { SectionSubtitleSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export default observer(
  ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
    return (
      <p
        data-testid={SectionSubtitleSelectors.container}
        className={cn(
          'text-sm font-medium text-[var(--primitives-neutrals-70)] dark:text-[var(--primitives-neutrals-20)]',
          className
        )}
        {...props}
      >
        {children}
      </p>
    )
  }
)
