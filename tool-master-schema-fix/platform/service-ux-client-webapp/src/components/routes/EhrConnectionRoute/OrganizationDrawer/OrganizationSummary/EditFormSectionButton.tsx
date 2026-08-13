import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { Button } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { EditableSection } from '../OrganizationSummary.types'

export function EditFormSectionButton({
  section,
  isEditing,
  onEditSection,
  onPress,
  onCancelEdit
}: {
  section: EditableSection
  isEditing: boolean
  onEditSection?: (section: EditableSection) => void
  onPress?: () => void
  /**
   * When provided and `isEditing` is true, renders a Cancel button in the
   * section header instead of returning null. This is used on the confirm step
   * where cancelling inline edits brings the section back to read-only mode.
   *
   * When omitted and `isEditing` is true, returns null (edit-route behaviour:
   * the cancel action lives inside the form footer, not the section header).
   */
  onCancelEdit?: () => void
}) {
  const { t } = useTypedI18n()

  if (isEditing) {
    if (onCancelEdit) {
      return (
        <Button
          variant="outline"
          size="sm"
          onPress={onCancelEdit}
          iconBefore={<StandardIcon type="close" size={14} />}
          testIdKey={formatTestIdKey(
            EhrConnectionRouteSelectors.editOrganizationModal
              .organizationSummary.cancelButtonKeyFormat,
            { section }
          )}
        >
          {t('common.labels.cancel')}
        </Button>
      )
    }
    return null
  }

  const handlePress =
    onPress ?? (onEditSection ? () => onEditSection(section) : undefined)

  return (
    <Button
      variant="outline"
      size="sm"
      onPress={handlePress}
      iconBefore={<StandardIcon type="edit" size={14} />}
      testIdKey={formatTestIdKey(
        EhrConnectionRouteSelectors.editOrganizationModal.organizationSummary
          .editButtonKeyFormat,
        { section }
      )}
    >
      {t('common.labels.edit')}
    </Button>
  )
}
