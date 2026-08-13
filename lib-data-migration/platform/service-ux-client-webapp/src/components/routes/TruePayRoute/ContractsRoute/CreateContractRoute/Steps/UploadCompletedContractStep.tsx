import { Heading } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface UploadCompletedContractStepProps {
  stepNumber: number
}

export const UploadCompletedContractStep = observer(
  function UploadCompletedContractStep({
    stepNumber
  }: UploadCompletedContractStepProps) {
    const { t } = useTypedI18n()

    return (
      <PageSection>
        <Heading level={2} variant="h5">
          {t(
            'routes.truePay.contracts.create.uploadCompletedContractStep.title',
            {
              stepNumber
            }
          )}
        </Heading>
        <SectionSubtitle>
          {t(
            'routes.truePay.contracts.create.uploadCompletedContractStep.description'
          )}
        </SectionSubtitle>
      </PageSection>
    )
  }
)
