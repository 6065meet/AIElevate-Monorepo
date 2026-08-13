import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  BasicSelect,
  type BasicSelectProps,
  ListBoxItem
} from '@/service-design-system'
import { getRolesWithDisplayNames } from '@/src/constants/UserRoles'
import { UserRoleEntity } from '@/src/entities/UserRoleEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

type RoleItem = {
  id: UserDomain.UserRoleEnum
  name: string
  description: string
}

interface SelectRoleProps
  extends Omit<
    BasicSelectProps<RoleItem>,
    'selectedKey' | 'onSelectionChange' | 'renderTriggerLabel' | 'children'
  > {
  roleId: string
  onSelectionChange: (value: UserDomain.UserRoleEnum) => void
  showDescription?: boolean
}

export default function SelectRole({
  roleId,
  onSelectionChange,
  label,
  placeholder,
  showDescription = false,
  ...props
}: SelectRoleProps) {
  const { t } = useTypedI18n()
  const availableRoles = getRolesWithDisplayNames(t)

  return (
    <BasicSelect
      label={label}
      renderTriggerLabel={
        roleId
          ? t(`userRoles.${UserRoleEntity.ensureUserRole(roleId)}`)
          : undefined
      }
      selectedKey={roleId}
      onSelectionChange={value =>
        onSelectionChange(UserRoleEntity.ensureUserRole(value))
      }
      placeholder={placeholder}
      {...props}
    >
      {availableRoles.map(role => (
        <ListBoxItem id={role.id} key={role.id} textValue={role.name}>
          <div className="flex items-center w-[496px]">
            <div className="min-w-[110px]">{role.name}</div>
            {showDescription && (
              <div className="text-sm text-gray-500 dark:text-gray-300 flex-1">
                {role.description}
              </div>
            )}
          </div>
        </ListBoxItem>
      ))}
    </BasicSelect>
  )
}
