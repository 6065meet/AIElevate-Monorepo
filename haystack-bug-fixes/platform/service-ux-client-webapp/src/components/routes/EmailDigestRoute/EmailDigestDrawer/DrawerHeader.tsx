import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Heading, Paragraph } from '@/service-design-system'
import {
  DrawerCloseButton,
  DrawerSectionHeader
} from '@/src/components/ui/DrawerLayout'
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
    <DrawerSectionHeader
      data-testid={EmailDigestDrawerSelectors.header}
      actions={
        <>
          {actionsMenu}
          <DrawerCloseButton
            onPress={onClose}
            testIdKey={EmailDigestDrawerSelectors.closeButtonKey}
          />
        </>
      }
    >
      <div className="flex flex-col gap-2">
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
    </DrawerSectionHeader>
  )
})
