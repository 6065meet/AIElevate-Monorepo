import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { useStores } from '@/src/hooks/useStores'
import { FooterActions } from './FooterActions'
import { ScheduleSummary } from './ScheduleSummary'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

interface DetailsFooterProps {
  mode: 'create' | 'readOnly' | 'edit'
  isLoading: boolean
  onCancel: () => void
  onSave: () => void
  onPreview: () => void
  onEdit?: () => void
}

export const DetailsFooter = observer(function DetailsFooter({
  mode,
  isLoading,
  onCancel,
  onSave,
  onPreview,
  onEdit
}: DetailsFooterProps) {
  const { emailDigestStore } = useStores()

  return (
    <>
      <div
        className="mb-4"
        data-testid={EmailDigestDrawerSelectors.scheduleSummaryWrapper}
      >
        <ScheduleSummary
          isLoading={isLoading}
          scheduleSummary={emailDigestStore.drawerScheduleSummary}
          nextSendDisplay={emailDigestStore.drawerNextSendDisplay}
        />
      </div>
      <FooterActions
        mode={mode}
        saveLoader={emailDigestStore.drawerSaveLoader}
        previewLoader={emailDigestStore.drawerPreviewLoader}
        onCancel={onCancel}
        onSave={onSave}
        onPreview={onPreview}
        onEdit={onEdit}
      />
    </>
  )
})
