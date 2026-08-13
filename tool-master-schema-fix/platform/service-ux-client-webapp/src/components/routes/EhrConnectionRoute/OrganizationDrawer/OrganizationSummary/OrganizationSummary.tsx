import { observer } from 'mobx-react-lite'
import { type ReactNode, useEffect, useRef } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { scrollElementIntoContainerView } from '@/src/utils/scrollUtils'
import type { EditableSection } from '../OrganizationSummary.types'
import { OrganizationSummarySection } from './OrganizationSummarySection'

interface OrganizationSummaryProps {
  editingSections: EditableSection[]
  /** Called when the user presses Edit on any section. Required — callers own navigation. */
  onEditSection: (section: EditableSection) => void
  /**
   * When provided, renders a Cancel button in each section header while that section is
   * being edited. Used on the confirm step where sections are edited inline.
   */
  onCancelEditSection?: (section: EditableSection) => void
  /** Controls whether a section can render the Cancel action while editing. */
  canCancelEditSection?: (section: EditableSection) => boolean
  /** Form component to render inside the Organization Details section. */
  detailsForm: ReactNode
  /**
   * Form component to render inside the SQL Database Connection section (NextGen vendors).
   * Mutually exclusive with `apiConnectionForm` — provide one or the other, not both.
   */
  databaseForm?: ReactNode
  /**
   * Form component to render inside the REST API Connection section (Athena vendors).
   * When provided, replaces the database section with an "API Connection" heading.
   * Mutually exclusive with `databaseForm`.
   */
  apiConnectionForm?: ReactNode
  /**
   * Form component to render inside the File Share section.
   * When omitted the entire File Share section is hidden.
   */
  fileShareForm?: ReactNode
}

const TRANS_BASE =
  'routes.ehrConnection.2.organization.organizationId.edit' as const

/**
 * Pure layout component for the organization summary view.
 *
 * Renders three collapsible sections (Details, Database, optional File Share),
 * each with an Edit button. Owns scroll-into-view behaviour when a section
 * becomes active.
 *
 * All context resolution, form store access, and navigation live in the caller
 * (edit route or create wizard confirm step), which injects pre-built form
 * components via the `detailsForm`, `databaseForm`, and `fileShareForm` slots.
 */
export const OrganizationSummary = observer(function OrganizationSummary({
  editingSections,
  onEditSection,
  onCancelEditSection,
  canCancelEditSection,
  detailsForm,
  databaseForm,
  apiConnectionForm,
  fileShareForm
}: OrganizationSummaryProps) {
  const { t } = useTypedI18n()
  const { rootStore } = useStores()

  const isEditingDetails = editingSections.includes('details')
  const isEditingDatabase = editingSections.includes('database')
  const isEditingApiConnection = editingSections.includes('apiConnection')
  const isEditingFileShare = editingSections.includes('fileShare')

  // Refs for each section – used to scroll the drawer content when editing begins
  const detailsSectionRef = useRef<HTMLDivElement>(null)
  const databaseSectionRef = useRef<HTMLDivElement>(null)
  const apiConnectionSectionRef = useRef<HTMLDivElement>(null)
  const fileShareSectionRef = useRef<HTMLDivElement>(null)

  // Scroll the opened section to the top of its scrollable ancestor so as
  // much of the form is visible as possible. scrollSectionIntoView walks
  // the DOM via getComputedStyle to find the real scroll container, so it
  // works correctly in both the edit drawer and the confirm step.
  useEffect(() => {
    if (isEditingDetails)
      scrollElementIntoContainerView(detailsSectionRef.current)
  }, [isEditingDetails])

  useEffect(() => {
    if (isEditingDatabase)
      scrollElementIntoContainerView(databaseSectionRef.current)
  }, [isEditingDatabase])

  useEffect(() => {
    if (isEditingApiConnection)
      scrollElementIntoContainerView(apiConnectionSectionRef.current)
  }, [isEditingApiConnection])

  useEffect(() => {
    if (isEditingFileShare)
      scrollElementIntoContainerView(fileShareSectionRef.current)
  }, [isEditingFileShare])

  return (
    <div
      className="flex flex-col gap-8"
      data-component-name="OrganizationSummary"
      data-file-path={rootStore.ui.debugFilePath(import.meta.url)}
    >
      {/* Organization Details Section */}
      <div ref={detailsSectionRef}>
        <OrganizationSummarySection
          title={t(`${TRANS_BASE}.details.title`)}
          section="details"
          isEditing={isEditingDetails}
          onPress={() => onEditSection('details')}
          onCancelEdit={
            onCancelEditSection && canCancelEditSection?.('details') !== false
              ? () => onCancelEditSection('details')
              : undefined
          }
        >
          {detailsForm}
        </OrganizationSummarySection>
      </div>

      {/* SQL Database Connection Section — NextGen vendors */}
      {databaseForm && (
        <div ref={databaseSectionRef}>
          <OrganizationSummarySection
            title={t(`${TRANS_BASE}.database.title`)}
            section="database"
            isEditing={isEditingDatabase}
            onPress={() => onEditSection('database')}
            onCancelEdit={
              onCancelEditSection &&
              canCancelEditSection?.('database') !== false
                ? () => onCancelEditSection('database')
                : undefined
            }
          >
            {databaseForm}
          </OrganizationSummarySection>
        </div>
      )}

      {/* REST API Connection Section — Athena vendors */}
      {apiConnectionForm && (
        <div ref={apiConnectionSectionRef}>
          <OrganizationSummarySection
            title={t(`${TRANS_BASE}.apiConnection.title`)}
            section="apiConnection"
            isEditing={isEditingApiConnection}
            onPress={() => onEditSection('apiConnection')}
            onCancelEdit={
              onCancelEditSection &&
              canCancelEditSection?.('apiConnection') !== false
                ? () => onCancelEditSection('apiConnection')
                : undefined
            }
          >
            {apiConnectionForm}
          </OrganizationSummarySection>
        </div>
      )}

      {/* File Share Connection Section (only for vendors requiring file share) */}
      {fileShareForm && (
        <div ref={fileShareSectionRef}>
          <OrganizationSummarySection
            title={t(`${TRANS_BASE}.fileShare.title`)}
            section="fileShare"
            isEditing={isEditingFileShare}
            onPress={() => onEditSection('fileShare')}
            onCancelEdit={
              onCancelEditSection &&
              canCancelEditSection?.('fileShare') !== false
                ? () => onCancelEditSection('fileShare')
                : undefined
            }
          >
            {fileShareForm}
          </OrganizationSummarySection>
        </div>
      )}
    </div>
  )
})
