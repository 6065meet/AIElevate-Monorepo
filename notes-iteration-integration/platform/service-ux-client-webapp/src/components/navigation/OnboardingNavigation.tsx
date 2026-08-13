import { observer } from 'mobx-react-lite'
import { BasicHeader } from '@/service-design-system'
import { OnPremTag } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import MainBreadcrumbs from './MainBreadcrumbs'

/**
 * Header navigation component specifically for the onboarding flow.
 * This provides a simplified navigation experience during setup.
 */
const OnboardingNavigation = observer(() => {
  const { onboardingStore } = useStores()
  const isOnPrem = onboardingStore.isOnPrem
  const suffix = isOnPrem ? <OnPremTag /> : undefined
  return (
    <BasicHeader
      className="print:hidden"
      left={<MainBreadcrumbs suffix={suffix} />}
    />
  )
})

export default OnboardingNavigation
