import { Button, Heading } from '@ailevate/design-system'
import { DownloadIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface DownloadContractTemplateStepProps {
  stepNumber: number
}

export const DownloadContractTemplateStep = observer(
  function DownloadContractTemplateStep({
    stepNumber
  }: DownloadContractTemplateStepProps) {
    const { t } = useTypedI18n()
    const { contractsCreateStore } = useStores()

    function handleDownload() {
      contractsCreateStore.downloadContractTemplate()
    }

    return (
      <PageSection>
        <Heading level={2} variant="h5">
          {t('routes.truePay.contracts.create.downloadContractTemplate.title', {
            stepNumber
          })}
        </Heading>
        <SectionSubtitle>
          {t(
            'routes.truePay.contracts.create.downloadContractTemplate.description'
          )}
        </SectionSubtitle>

        <div>
          <Button
            variant="outline"
            subVariant="primary"
            onPress={handleDownload}
            iconBefore={<DownloadIcon className="h-4 w-4" />}
          >
            {t(
              'routes.truePay.contracts.create.downloadContractTemplate.downloadButton'
            )}
          </Button>
        </div>
      </PageSection>
    )
  }
)
