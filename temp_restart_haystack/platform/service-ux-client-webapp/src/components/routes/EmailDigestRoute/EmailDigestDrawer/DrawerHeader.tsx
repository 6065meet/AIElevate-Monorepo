import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Heading, Paragraph, Skeleton } from '@/service-design-system'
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
  isLoading?: boolean
  onClose: () => void
  actionsMenu?: ReactNode
}

export const DrawerHeader = observer(function DrawerHeader({
  isEditMode = false,
  isLoading = false,
  onClose,
  actionsMenu
}: DrawerHeaderProps) {
  const { rootStore, emailDigestStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const schedulerTitle = emailDigestStore.drawerStore.data?.title?.trim()
  const formTitle = emailDigestStore.drawerFormStore.getValue('title').trim()
  const dataDrivenTitle = schedulerTitle || formTitle
  const showEditHeaderSkeleton = isEditMode && (isLoading || !dataDrivenTitle)

  return (
    <DrawerSectionHeader
      data-testid={EmailDigestDrawerSelectors.header}
      actions={
        <>
          {showEditHeaderSkeleton && isEditMode && !actionsMenu ? (
            <Skeleton className="h-8 w-8 rounded" />
          ) : (
            actionsMenu
          )}
          <DrawerCloseButton
            onPress={onClose}
            testIdKey={EmailDigestDrawerSelectors.closeButtonKey}
          />
        </>
      }
    >
      <div className="flex flex-col gap-2">
        {showEditHeaderSkeleton ? (
          <>
            <Skeleton className="h-8 w-56 rounded" />
            <Skeleton className="h-5 w-96 max-w-full rounded" />
          </>
        ) : (
          <>
            <Heading
              level={2}
              variant="h5"
              testIdKey={EmailDigestDrawerSelectors.titleKey}
            >
              {dataDrivenTitle
                ? dataDrivenTitle
                : t(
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
          </>
        )}
      </div>
    </DrawerSectionHeader>
  )
})
