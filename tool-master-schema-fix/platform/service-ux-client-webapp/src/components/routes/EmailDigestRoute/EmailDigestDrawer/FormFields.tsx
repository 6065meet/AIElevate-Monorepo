import { observer } from 'mobx-react-lite'
import { FormContainer, Skeleton } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { EmailDigestDrawerSelectors } from './FormFields.constants'
import { FormFieldsCoreSection } from './FormFieldsCoreSection'
import { FormFieldsErrorAlert } from './FormFieldsErrorAlert'
import { FormFieldsOrganizationsSection } from './FormFieldsOrganizationsSection'
import { FormFieldsScheduleSection } from './FormFieldsScheduleSection'

interface FormFieldsProps {
  isLoading?: boolean
  readOnly?: boolean
}

export const FormFields = observer(function FormFields({
  isLoading = false,
  readOnly = false
}: FormFieldsProps) {
  const { emailDigestStore } = useStores()

  if (isLoading) {
    return (
      <div
        className="px-6 py-6"
        data-testid={EmailDigestDrawerSelectors.content}
      >
        <div className="space-y-6">
          <Skeleton className="h-10 w-full rounded" />
          <Skeleton className="h-10 w-full rounded" />
          <Skeleton className="h-28 w-full rounded" />
          <Skeleton className="h-10 w-full rounded" />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Skeleton className="h-10 w-full rounded" />
            <Skeleton className="h-10 w-full rounded" />
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Skeleton className="h-10 w-full rounded" />
            <Skeleton className="h-10 w-full rounded" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-6 py-6" data-testid={EmailDigestDrawerSelectors.content}>
      <FormContainer
        isLoading={isLoading}
        isDisabled={emailDigestStore.drawerIsSaving}
        isReadOnly={readOnly}
        readOnlyMode={readOnly ? 'static' : undefined}
        className="my-0"
      >
        <div className="space-y-6">
          <FormFieldsErrorAlert />
          <FormFieldsCoreSection />
          <FormFieldsOrganizationsSection />
          <FormFieldsScheduleSection isLoading={isLoading} />
        </div>
      </FormContainer>
    </div>
  )
})
