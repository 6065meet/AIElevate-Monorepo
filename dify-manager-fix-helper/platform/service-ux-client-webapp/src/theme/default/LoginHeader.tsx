import { BrandLogo } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export default function LoginHeader() {
  const { t } = useTypedI18n()
  return (
    <div className="flex flex-col gap-4 items-center justify-center">
      <BrandLogo width={120} />
      <h1 className="h3">{t('routes.login.welcome')}</h1>
    </div>
  )
}
