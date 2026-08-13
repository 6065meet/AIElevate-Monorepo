import { PartyPopper } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { DatastoreUpdatedModalSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Button, Dialog, Heading, Paragraph } from '@/service-design-system'
import { TextWithOnPremTag } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const DatastoreUpdatedModal = observer(function DatastoreUpdatedModal() {
  const { t } = useTypedI18n()
  const { datastoreConnectionStore } = useStores()

  return (
    <Dialog
      data-testid={DatastoreUpdatedModalSelectors.modal}
      className="min-w-[35rem]"
      isOpen={datastoreConnectionStore.showDatastoreUpdatedModal}
      isDismissable={false}
      closeButton={false}
      modal={true}
      aria-label={t('routes.config.datastoreConnection.updated.title')}
      contentWrapper={{ className: 'flex flex-col gap-6' }}
    >
      <div className="flex flex-col gap-4">
        {/* Icon at the top */}
        <div className="flex justify-start">
          <PartyPopper size={34} />
        </div>

        {/* Title and description */}
        <div className="flex flex-col gap-2">
          <TextWithOnPremTag>
            <Heading level={2} variant="h4">
              {t('routes.config.datastoreConnection.updated.title')}
            </Heading>
          </TextWithOnPremTag>
          <Paragraph>
            {t('routes.config.datastoreConnection.updated.description')}
          </Paragraph>
        </div>
        {/* Instructions */}
        <Paragraph>
          {t('routes.config.datastoreConnection.updated.instructions')}
        </Paragraph>

        {/* Action Button */}
        <div className="flex justify-end">
          <Button
            variant="secondary"
            onClick={datastoreConnectionStore.handleDatastoreUpdatedConfirm}
            aria-label={t(
              'routes.config.datastoreConnection.updated.buttonLabel'
            )}
          >
            {t('routes.config.datastoreConnection.updated.buttonLabel')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
})
