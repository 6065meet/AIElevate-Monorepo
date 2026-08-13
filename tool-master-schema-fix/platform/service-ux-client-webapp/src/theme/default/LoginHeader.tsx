import { TestSelectors } from '@/library-common-resources/testing'
import { PlatformLogo } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export default function LoginHeader() {
  const { t } = useTypedI18n()
  return (
    <div
      data-testid={TestSelectors.components.LoginHeaderSelectors.container}
      className="flex flex-col gap-4 items-center justify-center"
    >
      <PlatformLogo width={120} />
      <h1
        data-testid={TestSelectors.components.LoginHeaderSelectors.heading}
        className="h3"
      >
        {t('routes.login.welcome')}
      </h1>
    </div>
  )
}
