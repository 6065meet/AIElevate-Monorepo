import { PageTitle } from '@ailevate/design-system'
import { cn } from '@/src/libs/utils'
import PageInstructions from './PageInstructions'

interface PageHeaderProps {
  /** Main title for the page */
  title: React.ReactNode
  /** Optional heading level for the page */
  subHeader?: boolean
  /** Optional instructions or description below the title */
  instructions?: React.ReactNode
  /** Slot for right-aligned content (e.g., menu, buttons) */
  rightSlot?: React.ReactNode
  /** Optional className for the root element */
  className?: string
}

/**
 * PageHeader component for consistent page titles and instructions, with an optional right slot.
 * Uses PageTitle and PageInstructions.
 */
export function PageHeader({
  title,
  subHeader,
  instructions,
  rightSlot,
  className = ''
}: PageHeaderProps) {
  return (
    <div className={cn('flex flex-row gap-2 items-stretch', className)}>
      <div className="flex flex-col flex-1 min-w-0 gap-2">
        <div className="flex-1 min-w-0">
          <PageTitle className={subHeader ? 'text-[20px]' : ''}>
            {title}
          </PageTitle>
        </div>
        {instructions && (
          <PageInstructions maxWidth="100%" size="sm">
            {instructions}
          </PageInstructions>
        )}
      </div>
      {rightSlot ? (
        <div className="flex-shrink-0 flex items-stretch">{rightSlot}</div>
      ) : null}
    </div>
  )
}

export default PageHeader
