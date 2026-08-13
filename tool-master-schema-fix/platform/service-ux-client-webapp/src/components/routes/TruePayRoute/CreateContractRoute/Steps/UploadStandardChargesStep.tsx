import { observer } from 'mobx-react-lite'
import { useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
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
const TRANS_BASE =
  'routes.truePay.createContract.uploadStandardCharges' as const
const CREATE_CONTRACT_ROUTE_SELECTORS =
  TestSelectors.pages.CreateContractRouteSelectors

export const UploadStandardChargesStep = observer(
  function UploadStandardChargesStep() {
    const { t } = useTypedI18n()
    const { contractsCreateStore } = useStores()
    const fileUploaderRef = useRef<FileUploaderRef>(null)

    return (
      <PageSection
        testIdKey={
          CREATE_CONTRACT_ROUTE_SELECTORS.uploadStandardChargesStep.containerKey
        }
      >
        <Heading
          level={2}
          variant="h5"
          testIdKey={
            CREATE_CONTRACT_ROUTE_SELECTORS.uploadStandardChargesStep.titleKey
          }
        >
          {t(`${TRANS_BASE}.title`)}
        </Heading>
        <SectionSubtitle
          testIdKey={
            CREATE_CONTRACT_ROUTE_SELECTORS.uploadStandardChargesStep
              .descriptionKey
          }
        >
          {t(`${TRANS_BASE}.description`)}
        </SectionSubtitle>
        <Paragraph
          variant="caption"
          testIdKey={
            CREATE_CONTRACT_ROUTE_SELECTORS.uploadStandardChargesStep
              .instructionsKey
          }
        >
          <TypedTrans
            i18nKey={`${TRANS_BASE}.instructions`}
            components={{
              downloadLink: (
                <Button
                  variant="inline-link"
                  isDisabled={contractsCreateStore.isDownloadingCSVTemplate}
                  onPress={handleDownloadTemplate(contractsCreateStore)}
                  testIdKey={
                    CREATE_CONTRACT_ROUTE_SELECTORS.uploadStandardChargesStep
                      .downloadTemplateButtonKey
                  }
                />
              )
            }}
          />
        </Paragraph>
        <Paragraph
          variant="caption"
          testIdKey={
            CREATE_CONTRACT_ROUTE_SELECTORS.uploadStandardChargesStep
              .instructionsNoteKey
          }
        >
          {t(`${TRANS_BASE}.instructionsNote`)}
        </Paragraph>
        <div
          data-testid={
            CREATE_CONTRACT_ROUTE_SELECTORS.uploadStandardChargesStep
              .fileUploader
          }
          data-testid-key={
            CREATE_CONTRACT_ROUTE_SELECTORS.uploadStandardChargesStep
              .fileUploaderKey
          }
        >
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
                selectFilesText: t(`${TRANS_BASE}.uploader.selectFilesText`),
                instructionsText: () =>
                  t(`${TRANS_BASE}.uploader.instructionsText`),
                errorMessage: params => {
                  // Show store validation error if present
                  if (contractsCreateStore.fileUploadError) {
                    return contractsCreateStore.fileUploadError
                  }

                  // Otherwise, show built-in validation errors
                  return params.errorType ===
                    FileUploaderErrorType.InvalidFileType
                    ? t(`${TRANS_BASE}.uploader.invalidFileTypeErrorMessage`)
                    : params.errorType === FileUploaderErrorType.MinFiles
                      ? t(`${TRANS_BASE}.uploader.minFilesErrorMessage`)
                      : undefined
                }
              })
            }
          />
        </div>
      </PageSection>
    )
  }
)
