import { observer } from 'mobx-react-lite'
import { useRef } from 'react'
import { Button, Heading, Paragraph } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import type { FileUploaderRef } from '@/src/components/ui/FileUploader'
import {
  FileUploader,
  FileUploaderErrorType,
  FileUploaderLang
} from '@/src/components/ui/FileUploader'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  handleDownloadTemplate,
  handleSelectedFilesChange
} from './UploadStandardChargesStep.handlers'

const MIN_CONTRACT_FILES = 1
const MAX_CONTRACT_FILES = 1
// CSV files can have different MIME types across browsers/OS, especially on Windows Firefox
// Include all variations and file extension as fallback
const ACCEPTED_FILE_TYPES = [
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
  '.csv'
]

export const UploadStandardChargesStep = observer(
  function UploadStandardChargesStep() {
    const { t } = useTypedI18n()
    const { contractsCreateStore } = useStores()
    const fileUploaderRef = useRef<FileUploaderRef>(null)

    return (
      <PageSection>
        <Heading level={2} variant="h5">
          {t('routes.truePay.createContract.uploadStandardCharges.title')}
        </Heading>
        <SectionSubtitle>
          {t('routes.truePay.createContract.uploadStandardCharges.description')}
        </SectionSubtitle>
        <Paragraph>
          <TypedTrans
            i18nKey="routes.truePay.createContract.uploadStandardCharges.instructions"
            components={{
              downloadLink: (
                <Button
                  variant="inline-link"
                  onPress={handleDownloadTemplate(contractsCreateStore)}
                />
              )
            }}
          />
        </Paragraph>
        <Paragraph>
          {t(
            'routes.truePay.createContract.uploadStandardCharges.instructionsNote'
          )}
        </Paragraph>
        <FileUploader
          ref={fileUploaderRef}
          minFiles={MIN_CONTRACT_FILES}
          maxFiles={MAX_CONTRACT_FILES}
          allowsMultiple={MAX_CONTRACT_FILES > 1}
          acceptedFileTypes={ACCEPTED_FILE_TYPES}
          selectedFiles={contractsCreateStore.selectedFiles}
          isDisabled={contractsCreateStore.fileUploadDisabled}
          isInvalid={!!contractsCreateStore.fileUploadError}
          onSelectedFilesChange={handleSelectedFilesChange(
            contractsCreateStore
          )}
          lang={
            new FileUploaderLang({
              selectFilesText: t(
                'routes.truePay.createContract.uploadStandardCharges.uploader.selectFilesText'
              ),
              instructionsText: () =>
                t(
                  'routes.truePay.createContract.uploadStandardCharges.uploader.instructionsText'
                ),
              errorMessage: params => {
                // Show store validation error if present
                if (contractsCreateStore.fileUploadError) {
                  return contractsCreateStore.fileUploadError
                }
                // Otherwise, show built-in validation errors
                return params.errorType ===
                  FileUploaderErrorType.InvalidFileType
                  ? t(
                      'routes.truePay.createContract.uploadStandardCharges.uploader.invalidFileTypeErrorMessage'
                    )
                  : params.errorType === FileUploaderErrorType.MinFiles
                    ? t(
                        'routes.truePay.createContract.uploadStandardCharges.uploader.minFilesErrorMessage'
                      )
                    : undefined
              }
            })
          }
        />
      </PageSection>
    )
  }
)
