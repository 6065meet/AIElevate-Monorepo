import { observer } from 'mobx-react-lite'
import { SectionSubtitleSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export interface SectionSubtitleProps
  extends React.HTMLAttributes<HTMLDivElement> {
  testId?: string
  testIdKey?: string
}
export default observer(
  ({
    children,
    className,
    testId,
    testIdKey,
    ...props
  }: SectionSubtitleProps) => {
    return (
      <p
        data-testid={testId ?? SectionSubtitleSelectors.container}
        data-testid-key={testIdKey ?? props.id}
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
