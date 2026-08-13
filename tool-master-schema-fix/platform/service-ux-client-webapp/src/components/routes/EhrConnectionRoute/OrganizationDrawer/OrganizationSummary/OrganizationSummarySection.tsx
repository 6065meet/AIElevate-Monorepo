import type { ReactNode } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { Heading } from '@/service-design-system'
import { useRestoreFocusOnEditEnd } from '@/src/hooks/useRestoreFocusOnEditEnd'
import { useStores } from '@/src/hooks/useStores'
import { useOrganizationDrawerContext } from '../OrganizationDrawerContext'
import type { EditableSection } from '../OrganizationSummary.types'
import { EditFormSectionButton } from './EditFormSectionButton'

interface OrganizationSummarySectionProps {
  title: string
  section: EditableSection
  isEditing: boolean
  onPress: () => void
  /** When provided, renders a Cancel button in the header while editing (confirm step). */
  onCancelEdit?: () => void
  children: ReactNode
}

export const OrganizationSummarySection = function OrganizationSummarySection({
  title,
  section,
  isEditing,
  onPress,
  onCancelEdit,
  children
}: OrganizationSummarySectionProps) {
  const context = useOrganizationDrawerContext()
  const { rootStore } = useStores()

  const headerRowRef = useRestoreFocusOnEditEnd<HTMLDivElement>(isEditing, {
    onTransitionStart: () => context?.setEditTransitioning(true),
    onTransitionEnd: () => context?.setEditTransitioning(false)
  })
  const headingProps = {
    level: 3,
    variant: 'h5'
  } as const

  return (
    <div
      data-component-name="OrganizationSummarySection"
      data-file-path={rootStore.ui.debugFilePath(import.meta.url)}
      className={`motion-safe:transition-all motion-safe:duration-200 motion-safe:ease-in-out motion-reduce:transition-none ${
        isEditing
          ? 'rounded-lg bg-[var(--tokens-base-bg-2)] p-4'
          : 'rounded-none bg-transparent p-0'
      }`}
    >
      <div ref={headerRowRef} className="flex items-center justify-between">
        <Heading
          {...headingProps}
          testIdKey={formatTestIdKey(
            EhrConnectionRouteSelectors.editOrganizationModal
              .organizationSummary.sectionTitleKeyFormat,
            { section }
          )}
        >
          {title}
        </Heading>
        <EditFormSectionButton
          section={section}
          isEditing={isEditing}
          onPress={onPress}
          onCancelEdit={onCancelEdit}
        />
      </div>
      <div>{children}</div>
    </div>
  )
}
