import { observer } from 'mobx-react-lite'
import { PageInstructionsSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { cn } from '@/src/libs/utils'
export interface PageInstructionsProps
  extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  maxWidth?: string | number | null
  testIdKey?: string
}
export default observer(
  ({
    children,
    className,
    size,
    maxWidth = '40rem',
    testIdKey,
    ...props
  }: PageInstructionsProps) => {
    const maxWidthStyle =
      maxWidth === null
        ? {}
        : {
            maxWidth: typeof maxWidth === 'number' ? `${maxWidth}px` : maxWidth
          }

    return (
      <p
        data-testid={PageInstructionsSelectors.container}
        data-testid-key={testIdKey}
        className={cn(
          'text-[var(--text-muted)]',
          {
            'text-sm': size === 'sm',
            'text-base': size === 'md' || !size,
            'text-lg': size === 'lg',
            'text-xl': size === 'xl'
          },
          className
        )}
        style={{ ...maxWidthStyle, ...props.style }}
        {...props}
      >
        {children}
      </p>
    )
  }
)
