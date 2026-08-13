import type { ComponentProps, ReactNode } from 'react'
import { MenuItem } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { StandardIcon } from './StandardIcon'

interface ShareLinkMenuItemProps
  extends Omit<ComponentProps<typeof MenuItem>, 'children' | 'textValue'> {
  label?: string
  textValue?: string
  icon?: ReactNode
}

/**
 * Standard menu item for sharing a link.
 * Defaults to the shared label and link icon but allows targeted overrides.
 */
export function ShareLinkMenuItem({
  label,
  textValue,
  icon,
  id = 'share-link',
  ...props
}: ShareLinkMenuItemProps) {
  const { t } = useTypedI18n()
  const resolvedLabel = label ?? t('common.labels.shareLink')
  const resolvedIcon =
    icon === undefined ? <StandardIcon type="link" size={16} /> : icon

  return (
    <MenuItem id={id} textValue={textValue ?? resolvedLabel} {...props}>
      {resolvedIcon}
      {resolvedLabel}
    </MenuItem>
  )
}
