import { observer } from 'mobx-react-lite'
import {
  Button,
  Cell,
  Column,
  Heading,
  Row,
  Table,
  TableBody,
  TableHeader,
  TextField
} from '@/service-design-system'
import PageContentRowHeader from '@/src/components/ui/PageContentRowHeader'
import PageSection from '@/src/components/ui/PageSection'
import { RemoveButton } from '@/src/components/ui/RemoveButton'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import SelectRole from '@/src/components/ui/SelectRole'
import { StandardIcon } from '@/src/components/ui/StandardIcon'

export interface RoleProfile {
  id: string
  roleId: string
  groupName: string
  isRoleInvalid?: boolean
  roleErrorMessage?: string
  isGroupNameInvalid?: boolean
  groupNameErrorMessage?: string
}

interface GroupBasedRoleAssignmentsProps {
  /** The role-mapping profiles to display. */
  profiles: RoleProfile[]
  /** Called when the user clicks the add-profile button. */
  onAddProfile: () => void
  /** Called when a profile's groupName or roleId changes. */
  onUpdateProfile: (
    index: number,
    updates: Partial<Pick<RoleProfile, 'groupName' | 'roleId'>>
  ) => void
  /** Called when the user clicks the remove button for a profile. */
  onRemoveProfile: (index: number) => void
  /** Translation keys or literal strings for all visible labels. */
  labels: {
    sectionTitle: string
    sectionDescription: string
    groupNameHeader: string
    roleHeader: string
    groupNamePlaceholder: string
    rolePlaceholder: string
    addButton: string
    removeAriaLabel: string
    tableAriaLabel: string
  }
  /** Whether the add-profile button should be disabled. */
  isAddDisabled?: boolean
  /** Whether all interactive controls should be disabled (e.g. during save). */
  isFieldDisabled?: boolean
  /** Optional callback to clear group-name validation state. */
  onClearGroupNameValidation?: (index: number) => void
  /** Optional callback to clear role validation state. */
  onClearProfileValidation?: (index: number) => void
  /** Optional test ID key. */
  testIdKey?: string
  /** Optional test IDs for callers with an established selector contract. */
  testIds?: {
    titleKey?: string
    descriptionKey?: string
    tableKey?: string
    groupNameColumnHeaderKey?: string
    roleColumnHeaderKey?: string
    groupNameInputKey?: (profileId: string) => string
    roleSelectKey?: (profileId: string) => string
    removeButtonKey?: (profileId: string) => string
    addButtonKey?: string
  }
}

export const GroupBasedRoleAssignments = observer(
  function GroupBasedRoleAssignments({
    profiles,
    onAddProfile,
    onUpdateProfile,
    onRemoveProfile,
    labels,
    isAddDisabled = false,
    isFieldDisabled = false,
    onClearGroupNameValidation,
    onClearProfileValidation,
    testIdKey,
    testIds
  }: GroupBasedRoleAssignmentsProps) {
    const hasIncomplete = profiles.some(p => !p.groupName || !p.roleId)

    return (
      <PageSection testIdKey={testIdKey}>
        <PageContentRowHeader>
          <Heading level={2} variant="h5" testIdKey={testIds?.titleKey}>
            {labels.sectionTitle}
          </Heading>
          <SectionSubtitle testIdKey={testIds?.descriptionKey}>
            {labels.sectionDescription}
          </SectionSubtitle>
        </PageContentRowHeader>

        <Table
          aria-label={labels.tableAriaLabel}
          isStriped
          isHeaderEmphasized
          testIdKey={testIds?.tableKey}
        >
          <TableHeader>
            <Row>
              <Column isRowHeader testIdKey={testIds?.groupNameColumnHeaderKey}>
                {labels.groupNameHeader}
              </Column>
              <Column testIdKey={testIds?.roleColumnHeaderKey}>
                {labels.roleHeader}
              </Column>
            </Row>
          </TableHeader>
          <TableBody>
            {profiles.map((profile, index) => (
              <Row key={profile.id}>
                <Cell className="align-top">
                  <TextField
                    data-field-id={`profile-${index}-groupName`}
                    testIdKey={testIds?.groupNameInputKey?.(profile.id)}
                    aria-label={labels.groupNameHeader}
                    value={profile.groupName}
                    onChange={groupName => {
                      onUpdateProfile(index, { groupName })
                      onClearGroupNameValidation?.(index)
                    }}
                    placeholder={labels.groupNamePlaceholder}
                    isInvalid={Boolean(profile.isGroupNameInvalid)}
                    errorMessage={profile.groupNameErrorMessage}
                    isDisabled={isFieldDisabled}
                    autoFocus={
                      index === profiles.length - 1 &&
                      !profile.groupName &&
                      !profile.roleId
                    }
                  />
                </Cell>
                <Cell className="align-top">
                  <div className="flex items-start gap-4">
                    <div className="flex-1 space-y-1">
                      <SelectRole
                        roleId={profile.roleId}
                        placeholder={labels.rolePlaceholder}
                        onSelectionChange={roleId => {
                          onUpdateProfile(index, { roleId })
                          onClearProfileValidation?.(index)
                        }}
                        isInvalid={Boolean(profile.isRoleInvalid)}
                        errorMessage={profile.roleErrorMessage}
                        className="w-[200px]"
                        aria-label={labels.roleHeader}
                        isDisabled={isFieldDisabled}
                        testIdKey={testIds?.roleSelectKey?.(profile.id)}
                      />
                    </div>
                    <RemoveButton
                      onClick={() => onRemoveProfile(index)}
                      isDisabled={
                        isFieldDisabled ||
                        (profiles.length === 1 &&
                          !profile.groupName &&
                          !profile.roleId)
                      }
                      ariaLabel={labels.removeAriaLabel}
                      testIdKey={testIds?.removeButtonKey?.(profile.id)}
                    />
                  </div>
                </Cell>
              </Row>
            ))}
          </TableBody>
        </Table>

        <div>
          <Button
            variant="outline"
            iconBefore={<StandardIcon type="create" />}
            onPress={onAddProfile}
            isDisabled={hasIncomplete || isAddDisabled || isFieldDisabled}
            testIdKey={testIds?.addButtonKey}
          >
            {labels.addButton}
          </Button>
        </div>
      </PageSection>
    )
  }
)
