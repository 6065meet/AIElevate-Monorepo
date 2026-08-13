import { observer } from 'mobx-react-lite'
import { PageContentSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'

export const DEFAULT_X_PADDING_CLASS = 'screen:px-6'
export const DEFAULT_Y_PADDING_CLASS = 'screen:pt-4'
export const DEFAULT_BOTTOM_PADDING_CLASS = 'pb-8'
export const SMALL_BOTTOM_PADDING_CLASS = 'pb-2'

type PageContentBottomPadding = 'none' | 'sm' | 'md'

const BOTTOM_PADDING_CLASS_BY_SIZE: Record<PageContentBottomPadding, string> = {
  none: '',
  sm: SMALL_BOTTOM_PADDING_CLASS,
  md: DEFAULT_BOTTOM_PADDING_CLASS
}

interface PageContentProps extends React.HTMLAttributes<HTMLDivElement> {
  testIdKey?: string
  withBottomPadding?: boolean
  bottomPadding?: PageContentBottomPadding
  fullHeight?: boolean
  allowShrink?: boolean
}

export default observer(
  ({
    children,
    className,
    testIdKey,
    bottomPadding,
    fullHeight = false,
    allowShrink = false,
    withBottomPadding = false,
    ...props
  }: PageContentProps) => {
    const resolvedBottomPadding =
      bottomPadding ?? (withBottomPadding ? 'md' : 'none')

    return (
      <div
        data-testid={PageContentSelectors.container}
        data-testid-key={testIdKey}
        className={cn(
          'relative flex-1 screen:overflow-auto flex flex-col',
          DEFAULT_X_PADDING_CLASS,
          DEFAULT_Y_PADDING_CLASS,
          fullHeight && 'h-full',
          allowShrink && 'min-h-0',
          BOTTOM_PADDING_CLASS_BY_SIZE[resolvedBottomPadding],
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)
