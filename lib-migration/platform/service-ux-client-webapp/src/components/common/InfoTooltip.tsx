import {
  Button,
  Popover,
  PopoverDialog,
  PopoverTrigger
} from '@ailevate/design-system'
import { InfoIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export interface InfoTooltipProps {
  children: ReactNode
  buttonLabel?: ReactNode
  testId?: string
  icon?: ReactNode
}

export const InfoTooltip = ({
  children,
  buttonLabel,
  testId = 'info-tooltip',
  icon = <InfoIcon size={16} />
}: InfoTooltipProps) => {
  return (
    <PopoverTrigger>
      <Button
        size="icon"
        variant="ghost"
        iconAfter={icon}
        className="p-0 w-fit h-auto print:hidden"
        data-testid={testId}
      >
        {buttonLabel || children}
      </Button>
      <Popover>
        <PopoverDialog className="max-w-sm">{children}</PopoverDialog>
      </Popover>
    </PopoverTrigger>
  )
}
