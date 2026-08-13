import { Upload } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useRef } from 'react'
import { Button, Paragraph } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import type { FileUploaderRef } from '@/src/components/ui/FileUploader'
import {
  FileUploader,
  FileUploaderErrorType,
  FileUploaderLang
} from '@/src/components/ui/FileUploader'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import PageSection from '@/src/components/ui/PageSection'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import {
  CREATE_CONTRACT_ROUTE_CLIENT_ID,
  handleCancelCreateContract,
  handleDownloadTemplate,
  handleLeaveCreateContractRoute,
  handleSelectedFilesChange,
  handleUploadContract
} from './CreateContractRoute.handlers'
import { UploadingContractModal } from './UploadingContractModal'

const MIN_CONTRACT_FILES = 1
const MAX_CONTRACT_FILES = 1
const ACCEPTED_FILE_TYPES = ['text/csv']

export const CreateContractRoute = observer(() => {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const { contractsCreateStore } = useStores()
  const fileUploaderRef = useRef<FileUploaderRef>(null)

  const title = t('routes.truePay.createContract.title')
  const description = t('routes.truePay.createContract.description')

  return (
    <Page
      breadcrumb={{ label: title, navigation: ROUTES.TRUE_PAY_CREATE_CONTRACT }}
    >
      <PageContent className="relative" id={CREATE_CONTRACT_ROUTE_CLIENT_ID}>
        <PageHeader title={title} instructions={description} className="mb-4" />
        <PageContentBody>
          <div className="flex flex-col max-w-[38rem]">
            <PageSection>
              <Paragraph>
                <TypedTrans
                  i18nKey="routes.truePay.createContract.instructions"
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
                {t('routes.truePay.createContract.instructionsNote')}
              </Paragraph>
              <FileUploader
                ref={fileUploaderRef}
                minFiles={MIN_CONTRACT_FILES}
                maxFiles={MAX_CONTRACT_FILES}
                allowsMultiple={MAX_CONTRACT_FILES > 1}
                acceptedFileTypes={ACCEPTED_FILE_TYPES}
                selectedFiles={contractsCreateStore.selectedFiles}
                isDisabled={contractsCreateStore.isUploading}
                onSelectedFilesChange={handleSelectedFilesChange(
                  contractsCreateStore
                )}
                lang={
                  new FileUploaderLang({
                    selectFilesText: t(
                      'routes.truePay.createContract.uploadContract.uploader.selectFilesText'
                    ),
                    instructionsText: () =>
                      t(
                        'routes.truePay.createContract.uploadContract.uploader.instructionsText'
                      ),
                    errorMessage: params =>
                      params.errorType === FileUploaderErrorType.InvalidFileType
                        ? t(
                            'routes.truePay.createContract.uploadContract.uploader.invalidFileTypeErrorMessage'
                          )
                        : params.errorType === FileUploaderErrorType.MinFiles
                          ? t(
                              'routes.truePay.createContract.uploadContract.uploader.minFilesErrorMessage'
                            )
                          : undefined
                  })
                }
              />
            </PageSection>

            <div className="flex justify-between">
              <Button
                variant="outline"
                onPress={handleCancelCreateContract(contractsCreateStore)}
              >
                {t('routes.truePay.createContract.actions.cancel')}
              </Button>
              <Button
                variant="default"
                iconBefore={<Upload size={16} />}
                onPress={handleUploadContract(contractsCreateStore, toast, t)}
                isDisabled={contractsCreateStore.isSubmitDisabled}
              >
                {t('routes.truePay.createContract.actions.uploadFile')}
              </Button>
            </div>
          </div>
        </PageContentBody>

        <UnsavedChangesPrompt
          hasUnsavedChanges={contractsCreateStore.hasUnsavedChanges}
          onLeave={handleLeaveCreateContractRoute(contractsCreateStore)}
          title={t('routes.truePay.createContract.unsavedChanges.title')}
          message={t('routes.truePay.createContract.unsavedChanges.message')}
        />
        <UploadingContractModal />
      </PageContent>
    </Page>
  )
})
