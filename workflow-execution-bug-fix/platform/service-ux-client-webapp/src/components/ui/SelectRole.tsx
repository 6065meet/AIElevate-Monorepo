import { BasicSelect, ListBoxItem } from '@ailevate/design-system'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { getRolesWithDisplayNames } from '@/src/constants/UserRoles'
import { UserRoleEntity } from '@/src/entities/UserRoleEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface SelectRoleProps {
  roleId: string
  onSelectionChange: (value: UserDomain.UserRoleEnum) => void
  label?: string
  placeholder?: string
  showDescription?: boolean
  [key: string]: any // Allow for additional props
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
