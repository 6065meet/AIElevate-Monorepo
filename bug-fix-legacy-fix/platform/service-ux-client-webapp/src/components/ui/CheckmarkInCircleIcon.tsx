import { CheckCircle2, CircleIcon } from 'lucide-react'
import { cn } from '@/src/libs/utils'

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
      <div
        data-testid={dataTestId}
        className={cn(
          'flex items-center justify-center p-2 rounded-full border border-current',
          checked
            ? 'bg-[#DDF8DE] text-[#077D56]'
            : 'bg-gray-100 text-[#A0A0A0]',
          className
        )}
      >
        {checked && <CheckCircle2 className={cn('w-5 h-5 text-[#077D56]')} />}
        {!checked && <CircleIcon className={cn('w-5 h-5 text-[#A0A0A0]')} />}
      </div>
    </div>
  )
}
