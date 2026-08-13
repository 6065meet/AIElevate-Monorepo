import { observer } from 'mobx-react-lite'
import { FieldCounter, FormRow, TextField } from '@/service-design-system'
import { TextAndInfoTooltip } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  EmailDigestDrawerSelectors,
  TRANS_BASE_FIELDS
} from './FormFields.constants'

export const FormFieldsCoreSection = observer(function FormFieldsCoreSection() {
  const { emailDigestStore } = useStores()
  const { t } = useTypedI18n()

  return (
    <>
      <FormRow testIdKey={EmailDigestDrawerSelectors.titleFieldWrapperKey}>
        <TextField
          testIdKey={EmailDigestDrawerSelectors.titleFieldKey}
          label={
            <TextAndInfoTooltip
              testIdKey={EmailDigestDrawerSelectors.descriptionInfoButtonKey}
              label={t(`${TRANS_BASE_FIELDS}.description.label`)}
              tooltip={t(`${TRANS_BASE_FIELDS}.description.description`)}
            />
          }
          placeholder={t(`${TRANS_BASE_FIELDS}.description.placeholder`)}
          value={emailDigestStore.drawerFormStore.getValue('description')}
          onChange={value =>
            emailDigestStore.drawerFormStore.setValue('description', value)
          }
          isRequired
          isInvalid={emailDigestStore.drawerFormStore.isInvalid('description')}
          errorMessage={
            emailDigestStore.drawerFormStore.getErrorMessage('description') ??
            undefined
          }
          autoFocus
        />
      </FormRow>

      <FormRow
        testIdKey={EmailDigestDrawerSelectors.emailSubjectFieldWrapperKey}
      >
        <TextField
          testIdKey={EmailDigestDrawerSelectors.emailSubjectFieldKey}
          label={
            <TextAndInfoTooltip
              testIdKey={EmailDigestDrawerSelectors.emailSubjectInfoButtonKey}
              label={t(`${TRANS_BASE_FIELDS}.emailTitle.label`)}
              tooltip={t(`${TRANS_BASE_FIELDS}.emailTitle.description`)}
            />
          }
          placeholder={t(`${TRANS_BASE_FIELDS}.emailTitle.placeholder`)}
          value={emailDigestStore.drawerFormStore.getValue('emailTitle')}
          onChange={value =>
            emailDigestStore.drawerFormStore.setValue('emailTitle', value)
          }
          isRequired
          isInvalid={emailDigestStore.drawerFormStore.isInvalid('emailTitle')}
          errorMessage={
            emailDigestStore.drawerFormStore.getErrorMessage('emailTitle') ??
            undefined
          }
        />
      </FormRow>

      <FormRow
        className="grid-cols-1"
        testIdKey={EmailDigestDrawerSelectors.recipientsFieldWrapperKey}
      >
        <TextField
          testIdKey={EmailDigestDrawerSelectors.recipientsFieldKey}
          className="w-full"
          label={
            <TextAndInfoTooltip
              testIdKey={EmailDigestDrawerSelectors.recipientsInfoButtonKey}
              label={t(`${TRANS_BASE_FIELDS}.recipients.label`)}
              tooltip={t(`${TRANS_BASE_FIELDS}.recipients.description`)}
            />
          }
          placeholder={t(`${TRANS_BASE_FIELDS}.recipients.placeholder`)}
          value={emailDigestStore.drawerFormStore.getValue('recipients')}
          onChange={(value: string) =>
            emailDigestStore.drawerFormStore.setValue('recipients', value)
          }
          isRequired
          isInvalid={emailDigestStore.drawerRecipientsFieldIsInvalid}
          errorMessage={
            emailDigestStore.drawerFormStore.getErrorMessage('recipients') ??
            undefined
          }
          textArea
        />
        <FieldCounter
          testIdKey={EmailDigestDrawerSelectors.recipientsCounterKey}
          current={emailDigestStore.drawerRecipientsCount}
          max={emailDigestStore.drawerMaxRecipients}
          unit="emails"
          show={!emailDigestStore.drawerFormStore.isInvalid('recipients')}
        />
      </FormRow>
    </>
  )
})
