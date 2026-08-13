import { BasicDatePicker } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import {
  dateStringToCalendarDate,
  dateValueDateToISODateString
} from '@/src/libs/helpers/dates'

interface ContractDateFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  isRequired?: boolean
  isInvalid?: boolean
  errorMessage?: string
}

/**
 * A date field component specifically for contract dates.
 * Handles conversion between ISO date strings (YYYY-MM-DD) and DateValue objects.
 */
export const ContractDateField = observer(function ContractDateField({
  label,
  value,
  onChange,
  isRequired = false,
  isInvalid = false,
  errorMessage
}: ContractDateFieldProps) {
  return (
    <BasicDatePicker
      label={label}
      value={value ? dateStringToCalendarDate(value) : null}
      onChange={date =>
        onChange(date ? dateValueDateToISODateString(date) : '')
      }
      isRequired={isRequired}
      isInvalid={isInvalid}
      errorMessage={errorMessage}
    />
  )
})
