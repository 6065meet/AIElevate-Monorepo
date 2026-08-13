import { Mail } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Alert } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import {
  EmailDigestDrawerSelectors,
  TRANS_BASE_FIELDS
} from './FormFields.constants'

export const FormFieldsErrorAlert = observer(function FormFieldsErrorAlert() {
  const { rootStore, emailDigestStore } = useStores()
  const { t } = rootStore.i18nHelpers

  if (!emailDigestStore.drawerShowErrorAlert) {
    return null
  }

  return (
    <Alert
      data-testid={EmailDigestDrawerSelectors.errorAlertContainer}
      variant="error"
      icon={<Mail className="h-5 w-5" />}
      header={t(`${TRANS_BASE_FIELDS}.errorAlert.title`)}
    >
      {t(`${TRANS_BASE_FIELDS}.errorAlert.description`)}
    </Alert>
  )
})
