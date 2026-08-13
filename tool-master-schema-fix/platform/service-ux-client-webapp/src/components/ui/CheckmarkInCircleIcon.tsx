import { CheckCircle2, CircleIcon } from 'lucide-react'
import { StyledIcon } from '@/service-design-system'

interface CheckmarkIconProps {
  checked: boolean
  className?: string
  'data-testid'?: string
}

export default function CheckmarkInCircleIcon({
  checked,
  className,
  'data-testid': dataTestId = 'checkmark-icon'
}: CheckmarkIconProps) {
  return (
    <div>
      {/* outline/small matches the previous hand-rolled chip: border-current
          circle with a 1.25rem (w-5 h-5) icon */}
      <StyledIcon
        variant="outline"
        size="small"
        color={checked ? 'success' : 'disabled'}
        testId={dataTestId}
        className={className}
      >
        {checked ? <CheckCircle2 /> : <CircleIcon />}
      </StyledIcon>
    </div>
  )
}
