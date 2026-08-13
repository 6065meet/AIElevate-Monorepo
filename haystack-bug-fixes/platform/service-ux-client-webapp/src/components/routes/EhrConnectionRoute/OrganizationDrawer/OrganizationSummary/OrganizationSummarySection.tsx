import type { ReactNode } from 'react'
import { Heading } from '@/service-design-system'
import { useRestoreFocusOnEditEnd } from '@/src/hooks/useRestoreFocusOnEditEnd'
import { useOrganizationDrawerContext } from '../OrganizationDrawerContext'
import type { EditableSection } from '../OrganizationSummary.types'
import { EditFormSectionButton } from './EditFormSectionButton'

interface OrganizationSummarySectionProps {
  title: string
  section: EditableSection
  isEditing: boolean
  onPress: () => void
  children: ReactNode
}

export const OrganizationSummarySection = function OrganizationSummarySection({
  title,
  section,
  isEditing,
  onPress,
  children
}: OrganizationSummarySectionProps) {
  const context = useOrganizationDrawerContext()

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
      className={`motion-safe:transition-all motion-safe:duration-200 motion-safe:ease-in-out motion-reduce:transition-none ${
        isEditing
          ? 'rounded-lg bg-[var(--tokens-base-bg-2)] p-4'
          : 'rounded-none bg-transparent p-0'
      }`}
    >
      <div
        ref={headerRowRef}
        className="flex items-center justify-between pr-4"
      >
        <Heading {...headingProps}>{title}</Heading>
        <EditFormSectionButton
          section={section}
          isEditing={isEditing}
          onPress={onPress}
        />
      </div>
      <div>{children}</div>
    </div>
  )
}
