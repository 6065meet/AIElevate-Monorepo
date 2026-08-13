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

export type DrawerHeaderMode = 'create' | 'view' | 'edit'

interface DrawerHeaderProps {
  mode?: DrawerHeaderMode
  isLoading?: boolean
  onClose: () => void
  actionsMenu?: ReactNode
}

export const DrawerHeader = observer(function DrawerHeader({
  mode = 'create',
  isLoading = false,
  onClose,
  actionsMenu
}: DrawerHeaderProps) {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const showLoadingState = mode !== 'create' && isLoading

  return (
    <DrawerSectionHeader
      data-testid={EmailDigestDrawerSelectors.header}
      actions={
        <>
          {showLoadingState && !actionsMenu ? (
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
        {showLoadingState ? (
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
              {t(
                mode === 'view'
                  ? `${TRANS_BASE}.viewMode.title`
                  : mode === 'edit'
                    ? `${TRANS_BASE}.editMode.title`
                    : `${TRANS_BASE}.createMode.title`
              )}
            </Heading>
            <Paragraph
              testIdKey={EmailDigestDrawerSelectors.descriptionKey}
              variant="caption"
            >
              {t(
                mode === 'view'
                  ? `${TRANS_BASE}.viewMode.description`
                  : mode === 'edit'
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
