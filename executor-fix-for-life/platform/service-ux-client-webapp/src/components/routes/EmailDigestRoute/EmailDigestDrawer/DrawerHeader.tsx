import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Heading, Paragraph } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const

interface DrawerHeaderProps {
  isEditMode?: boolean
  onClose: () => void
  actionsMenu?: ReactNode
}

export const DrawerHeader = observer(function DrawerHeader({
  isEditMode = false,
  onClose,
  actionsMenu
}: DrawerHeaderProps) {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers

  return (
    <div
      className="pb-4 px-6 pt-6 flex-shrink-0"
      data-testid={EmailDigestDrawerSelectors.header}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex flex-col gap-2 flex-1">
          <Heading
            level={2}
            variant="h5"
            testIdKey={EmailDigestDrawerSelectors.titleKey}
          >
            {t(
              isEditMode
                ? `${TRANS_BASE}.editMode.title`
                : `${TRANS_BASE}.createMode.title`
            )}
          </Heading>
          <Paragraph testIdKey={EmailDigestDrawerSelectors.descriptionKey}>
            {t(
              isEditMode
                ? `${TRANS_BASE}.editMode.description`
                : `${TRANS_BASE}.createMode.description`
            )}
          </Paragraph>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {actionsMenu}
          <Button
            testIdKey={EmailDigestDrawerSelectors.closeButtonKey}
            variant="ghost"
            size="icon"
            iconAfter={<StandardIcon type="close" />}
            onPress={onClose}
            aria-label={t('common.labels.close')}
          />
        </div>
      </div>
    </div>
  )
})
