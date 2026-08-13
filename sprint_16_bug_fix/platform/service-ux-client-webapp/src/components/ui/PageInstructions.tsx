import { observer } from 'mobx-react-lite'
import { cn } from '@/src/libs/utils'
export interface PageInstructionsProps
  extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  maxWidth?: string | number | null
}
export default observer(
  ({
    children,
    className,
    size,
    maxWidth = '40rem',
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
        data-testid="page-instructions"
        className={cn(
          'pt-2',
          'text-[var(--primitives-neutrals-60)] dark:text-[var(--primitives-neutrals-20)]',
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
