import { ExternalLink } from '@ailevate/design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ContactSupportLinkProps {
  className?: string
  variant?:
    | 'link'
    | 'default'
    | 'control'
    | 'outline'
    | 'secondary'
    | 'destructive'
    | 'ghost'
    | 'inline-link'
}

export default function ContactSupportLink({
  className = 'p-0 text-[var(--tokens-error-base)] dark:text-[#F87171]',
  variant = 'link'
}: ContactSupportLinkProps) {
  const { t } = useTypedI18n()

  return (
    <ExternalLink
      href="https://ailevate.com/support/"
      label={t('common.labels.contactSupport')}
      variant={variant}
      className={className}
    />
  )
}
