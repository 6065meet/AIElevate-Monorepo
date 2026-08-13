import { Trash2Icon } from 'lucide-react'
import { Button } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const RemoveButton = ({
  onClick,
  isDisabled,
  ariaLabel,
  testId
}: {
  onClick?: () => void
  isDisabled?: boolean
  ariaLabel?: string
  testId?: string
}) => {
  const { t } = useTypedI18n()
  return (
    <Button
      variant="ghost"
      iconAfter={<Trash2Icon />}
      size="sm"
      onClick={onClick}
      isDisabled={isDisabled}
      aria-label={ariaLabel || t('common.labels.remove')}
      className="flex-shrink-0 -mr-3 mt-0"
      data-testid={testId || 'remove-button'}
    />
  )
}
