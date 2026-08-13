import { PageTitle } from '@/service-design-system'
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
  /** Optional testIdKey for data-testid-key attribute */
  testIdKey?: string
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
  className = '',
  testIdKey
}: PageHeaderProps) {
  return (
    <div
      className={cn('flex flex-row gap-2 items-stretch', className)}
      data-testid-key={testIdKey}
    >
      <div className="flex flex-col flex-1 min-w-0 gap-2">
        <div className="flex-1 min-w-0">
          <PageTitle
            className={subHeader ? 'text-[20px]' : ''}
            data-testid-key={testIdKey}
          >
            {title}
          </PageTitle>
        </div>
        {instructions && (
          <PageInstructions maxWidth="100%" size="sm" testIdKey={testIdKey}>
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
