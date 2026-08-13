import { DownloadIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button, Heading, LoadingAnimation } from '@/service-design-system'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { handleDownloadContractTemplate } from './DownloadContractTemplateStep.handlers'

interface DownloadContractTemplateStepProps {
  stepNumber: number
}

export const DownloadContractTemplateStep = observer(
  function DownloadContractTemplateStep({
    stepNumber
  }: DownloadContractTemplateStepProps) {
    const { t } = useTypedI18n()
    const { contractsCreateStore } = useStores()
    const { toast } = useToast()
    return (
      <PageSection>
        <Heading level={2} variant="h5">
          {t('routes.truePay.createContract.downloadContractTemplate.title', {
            stepNumber
          })}
        </Heading>
        <SectionSubtitle>
          {t(
            'routes.truePay.createContract.downloadContractTemplate.description'
          )}
        </SectionSubtitle>

        <div className="flex gap-4">
          <Button
            variant="outline"
            subVariant="primary"
            onPress={handleDownloadContractTemplate(
              contractsCreateStore,
              toast
            )}
            isDisabled={contractsCreateStore.isDownloadingCSVTemplate}
            iconBefore={<DownloadIcon className="h-4 w-4" />}
          >
            {t(
              'routes.truePay.createContract.downloadContractTemplate.downloadButton'
            )}
          </Button>
          {contractsCreateStore.isDownloadingCSVTemplate && (
            <LoadingAnimation className="h-4 w-4" />
          )}
        </div>
      </PageSection>
    )
  }
)
