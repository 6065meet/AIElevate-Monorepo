import { observer } from 'mobx-react-lite'
import { FormFields } from './EmailDigestDrawerLayout.components'

interface DetailsTabProps {
  isLoading: boolean
  readOnly: boolean
}

export const DetailsTab = observer(function DetailsTab({
  isLoading,
  readOnly
}: DetailsTabProps) {
  return <FormFields isLoading={isLoading} readOnly={readOnly} />
})
