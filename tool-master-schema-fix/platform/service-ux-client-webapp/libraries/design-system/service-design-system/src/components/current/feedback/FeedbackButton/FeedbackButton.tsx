import { ThumbsDown, ThumbsUp } from 'lucide-react'
import {
  Button,
  ButtonVariant
} from '@/service-design-system/components/current/buttons/Button/Button'
import { cn } from '@/service-design-system/lib/utils'
import { FeedbackButtonSelectors } from '@/service-design-system/selectors/components/FeedbackButton'

export interface FeedbackButtonProps {
  /** The variant determines which icon to display */
  variant: 'thumbs-up' | 'thumbs-down'
  /** Whether the button is in an active state */
  active?: boolean
  /** Whether the button is disabled */
  isDisabled?: boolean
  /** Handler called when the button is pressed */
  onPress?: () => void
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute (defaults to variant value) */
  testIdKey?: string
  /** Additional CSS classes to apply */
  className?: string
  /** Aria label for accessibility (defaults based on variant) */
  'aria-label'?: string
}

/**
 * FeedbackButton - An atomic component for collecting user feedback with thumbs up/down
 *
 * @example
 * ```tsx
 * <FeedbackButton variant="thumbs-up" active={true} onPress={handleThumbsUp} />
 * <FeedbackButton variant="thumbs-down" onPress={handleThumbsDown} />
 * ```
 */
export const FeedbackButton = ({
  variant,
  active = false,
  isDisabled,
  onPress,
  testId = FeedbackButtonSelectors.container,
  testIdKey,
  className,
  'aria-label': ariaLabel,
  ...props
}: FeedbackButtonProps) => {
  // Determine icon based on variant
  const Icon = variant === 'thumbs-up' ? ThumbsUp : ThumbsDown

  // Default aria-label based on variant if not provided
  const defaultAriaLabel = variant === 'thumbs-up' ? 'Thumbs up' : 'Thumbs down'
  const buttonLabel = ariaLabel || defaultAriaLabel

  // Use variant as testIdKey if not explicitly provided
  const effectiveTestIdKey = testIdKey ?? variant
  const buttonVariant = active ? ButtonVariant.DEFAULT : ButtonVariant.OUTLINE
  const compactButtonClassName = 'h-6 min-h-6 gap-1 px-2 py-1'

  return (
    <Button
      variant={buttonVariant}
      size="sm"
      onPress={onPress}
      isDisabled={isDisabled}
      testId={testId}
      testIdKey={effectiveTestIdKey}
      aria-label={buttonLabel}
      aria-pressed={active}
      className={cn(compactButtonClassName, className)}
      iconBefore={
        <Icon
          size={14}
          data-testid={FeedbackButtonSelectors.icon}
          className="transition-colors"
        />
      }
      {...props}
    />
  )
}
