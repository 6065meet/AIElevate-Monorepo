import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { DrawerLoadingState } from '../DrawerLoadingState'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.modifiers.drawer' as const

/**
 * Loading state component for the modifier drawer
 */
export function ModifierLoadingState() {
  const { t } = useTypedI18n()

  return <DrawerLoadingState ariaLabel={t(`${TRANS_BASE}.loading`)} />
}
