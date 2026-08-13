import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { CustomDaysSelector } from './CustomDaysSelector'
import { EmailDigestDrawerSelectors } from './FormFields.constants'
import { FormFieldsSchedulePrimaryRow } from './FormFieldsSchedulePrimaryRow'
import { FormFieldsScheduleTimingRow } from './FormFieldsScheduleTimingRow'

interface FormFieldsScheduleSectionProps {
  isLoading: boolean
}

export const FormFieldsScheduleSection = observer(
  function FormFieldsScheduleSection({
    isLoading
  }: FormFieldsScheduleSectionProps) {
    const { emailDigestStore } = useStores()

    const scrollRafRef = useRef<number | null>(null)

    const handleFrequencyChange = (value: string): void => {
      const previousFrequency =
        emailDigestStore.drawerFormStore.getValue('frequency')

      emailDigestStore.drawerFormStore.setValue('frequency', value)

      if (value === 'custom' && previousFrequency !== 'custom') {
        if (scrollRafRef.current !== null) {
          cancelAnimationFrame(scrollRafRef.current)
        }
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null
          document
            .querySelector<HTMLDivElement>(
              `[data-testid="${EmailDigestDrawerSelectors.customDaysWrapper}"]`
            )
            ?.scrollIntoView({
              behavior: 'smooth',
              block: 'nearest'
            })
        })
      }
    }

    useEffect(
      () => () => {
        if (scrollRafRef.current !== null) {
          cancelAnimationFrame(scrollRafRef.current)
        }
      },
      []
    )

    return (
      <>
        <FormFieldsSchedulePrimaryRow
          onFrequencyChange={handleFrequencyChange}
        />
        <FormFieldsScheduleTimingRow />

        {emailDigestStore.drawerFormStore.getValue('frequency') ===
          'custom' && (
          <CustomDaysSelector
            emailDigestStore={emailDigestStore}
            isLoading={isLoading}
          />
        )}
      </>
    )
  }
)
