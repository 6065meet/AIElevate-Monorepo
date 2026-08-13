import type { ReactNode } from 'react'
import { cn } from '@/src/libs/utils'
import OnPremTag from './OnPremTag'

interface TextWithOnPremTagProps {
  /**
   * The text content to display
   */
  children: ReactNode
  /**
   * Additional CSS classes to apply to the container
   */
  className?: string
  /**
   * Size variant for the OnPrem tag
   * @default "micro"
   */
  tagSize?: 'micro' | 'small' | 'medium' | 'large'
  /**
   * Controls whether the OnPrem tag is rendered.
   * @default false
   */
  showOnPremTag?: boolean
}

/**
 * A helper component that displays text with an optional OnPrem tag.
 */
const TextWithOnPremTag = ({
  children,
  className,
  tagSize = 'micro',
  showOnPremTag = false
}: TextWithOnPremTagProps) => {
  return (
    <div className={cn('flex items-center', className)}>
      {children}
      {showOnPremTag && <OnPremTag size={tagSize} />}
    </div>
  )
}

export default TextWithOnPremTag
