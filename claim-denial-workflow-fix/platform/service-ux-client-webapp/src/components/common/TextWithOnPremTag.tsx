import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useStores } from '@/src/hooks/useStores'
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
}

/**
 * A helper component that displays text with an OnPrem tag automatically
 * appended when the deployment is on-premise. Uses the onboarding store
 * to determine whether to show the tag.
 */
const TextWithOnPremTag = observer(
  ({ children, className, tagSize = 'micro' }: TextWithOnPremTagProps) => {
    const { onboardingStore } = useStores()

    return (
      <div className={cn('flex items-center', className)}>
        {children}
        {onboardingStore.isOnPrem && <OnPremTag size={tagSize} />}
      </div>
    )
  }
)

export default TextWithOnPremTag
