import { observer } from 'mobx-react-lite'
import { PageContentRowSubtitleSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'

export interface PageContentRowSubtitleProps
  extends React.HTMLAttributes<HTMLDivElement> {
  testIdKey?: string
}

export default observer(
  ({
    children,
    className,
    testIdKey,
    ...props
  }: PageContentRowSubtitleProps) => {
    return (
      <div
        data-testid={PageContentRowSubtitleSelectors.container}
        data-testid-key={testIdKey}
        className={cn('font-bold leading-[150%]', className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)
