import { ExternalLink } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface ContactSupportLinkProps {
  className?: string
}

export default function ContactSupportLink({
  className
}: ContactSupportLinkProps) {
  const { t } = useTypedI18n()
  const { rootStore } = useStores()

  return (
    <ExternalLink
      href={rootStore.environment.config.SUPPORT_URL}
      label={t('common.labels.contactSupport')}
      variant="link"
      subVariant="destructive"
      className={cn('p-0', className)}
      testidKey="contact-support"
    />
  )
}
