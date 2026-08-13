import { Button } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { EditableSection } from '../OrganizationSummary.types'

export function EditFormSectionButton({
  section,
  isEditing,
  onEditSection,
  onPress
}: {
  section: EditableSection
  isEditing: boolean
  onEditSection?: (section: EditableSection) => void
  onPress?: () => void
}) {
  const { t } = useTypedI18n()

  if (isEditing) return null

  const handlePress =
    onPress ?? (onEditSection ? () => onEditSection(section) : undefined)

  return (
    <Button
      variant="outline"
      size="sm"
      onPress={handlePress}
      iconBefore={<StandardIcon type="edit" size={14} />}
    >
      {t('common.labels.edit')}
    </Button>
  )
}
