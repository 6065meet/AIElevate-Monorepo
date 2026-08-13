import { Heading } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import type { FileUploaderRef } from '@/src/components/ui/FileUploader'
import {
  FileUploader,
  FileUploaderErrorType,
  FileUploaderLang
} from '@/src/components/ui/FileUploader'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface UploadCompletedContractStepProps {
  stepNumber: number
  ref?: React.Ref<FileUploaderRef>
}
const MIN_CONTRACT_FILES = 1
const MAX_CONTRACT_FILES = 1
const ACCEPTED_FILE_TYPES = ['text/csv']
export const UploadCompletedContractStep = observer(
  function UploadCompletedContractStep({
    stepNumber,
    ref
  }: UploadCompletedContractStepProps) {
    const { t, tPlural } = useTypedI18n()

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
          {tPlural(
            'routes.truePay.contracts.create.uploadCompletedContractStep.description',
            {
              count: MIN_CONTRACT_FILES
            }
          )}
        </SectionSubtitle>
        <FileUploader
          ref={ref}
          minFiles={MIN_CONTRACT_FILES}
          maxFiles={MAX_CONTRACT_FILES}
          allowsMultiple={MAX_CONTRACT_FILES > 1}
          acceptedFileTypes={ACCEPTED_FILE_TYPES}
          lang={
            new FileUploaderLang({
              selectFilesText: t(
                'routes.truePay.contracts.create.uploadCompletedContractStep.uploader.selectFilesText'
              ),
              instructionsText: params =>
                tPlural(
                  'routes.truePay.contracts.create.uploadCompletedContractStep.uploader.instructionsText',
                  {
                    count: params.minFiles
                  }
                ),
              errorMessage: params =>
                params.errorType === FileUploaderErrorType.InvalidFileType
                  ? t(
                      'routes.truePay.contracts.create.uploadCompletedContractStep.uploader.invalidFileTypeErrorMessage'
                    )
                  : params.errorType === FileUploaderErrorType.MinFiles
                    ? tPlural(
                        'routes.truePay.contracts.create.uploadCompletedContractStep.uploader.minFilesErrorMessage',
                        {
                          count: params.minFiles
                        }
                      )
                    : undefined
            })
          }
        />
      </PageSection>
    )
  }
)
