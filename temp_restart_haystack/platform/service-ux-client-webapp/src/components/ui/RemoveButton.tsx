import { Button } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { StandardIcon } from './StandardIcon'

export const RemoveButton = ({
  onClick,
  isDisabled,
  ariaLabel,
  testIdKey
}: {
  onClick?: () => void
  isDisabled?: boolean
  ariaLabel?: string
  testIdKey?: string
}) => {
  const { t } = useTypedI18n()
  const ariaLabelValue = ariaLabel ?? t('common.labels.remove')
  return (
    <Button
      variant="ghost"
      iconAfter={<StandardIcon type="delete" />}
      size="sm"
      onClick={onClick}
      isDisabled={isDisabled}
      aria-label={ariaLabelValue}
      className="flex-shrink-0 -mr-3 mt-0"
      testIdKey={testIdKey ?? ariaLabelValue}
    />
  )
}
