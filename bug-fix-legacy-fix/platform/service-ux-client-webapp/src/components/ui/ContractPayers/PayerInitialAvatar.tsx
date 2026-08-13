import { Avatar } from '@/service-design-system'
import { cn } from '@/src/libs/utils'
import { getPayerInitials } from '@/src/utils/getPayerInitials'

interface PayerInitialAvatarProps {
  payerName?: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Displays a circular avatar with the payer's initials.
 * Falls back to '??' if no payer name is provided.
 *
 * Used in grids and lists to show a compact visual representation of a payer
 * when a logo/icon is not available.
 */
export const PayerInitialAvatar = ({
  payerName,
  className,
  size = 'md'
}: PayerInitialAvatarProps) => {
  const initials = payerName ? getPayerInitials(payerName) : '??'

  // Size mappings for the avatar
  const sizeClasses = {
    sm: 'h-6 w-6 text-xs',
    md: 'h-8 w-8 text-sm',
    lg: 'h-10 w-10 text-base'
  }

  return (
    <Avatar
      src={undefined}
      fallback={initials}
      fallbackDelayMs={0}
      className={cn(sizeClasses[size], className)}
      fallbackClassName="bg-tag-light text-tag-light-foreground text-[0.75rem] font-bold"
    />
  )
}
