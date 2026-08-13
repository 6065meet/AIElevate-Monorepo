import { Button } from '@ailevate/design-system'
import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractDetailsStep } from './ContractDetailsStep'

export default observer(function CreateRoute() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()

  const [contractName, setContractName] = useState('')
  const [payer, setPayer] = useState('')
  const [organization, setOrganization] = useState<string[]>([])
  const [effectiveDate, setEffectiveDate] = useState('')
  const [endDate, setEndDate] = useState('')

  function handleCancel() {
    navigate({ to: '/true-pay/contracts' })
  }

  function handleSaveDraft() {
    // TODO: Implement save draft logic
    console.log('Save draft contract', {
      contractName,
      payer,
      organization,
      effectiveDate,
      endDate
    })

    navigate({ to: '/true-pay/contracts' })
  }

  function handlePublish() {
    // TODO: Implement publish logic
    console.log('Publish contract', {
      contractName,
      payer,
      organization,
      effectiveDate,
      endDate
    })
  }

  return (
    <PageContent className="relative">
      <PageHeader
        title={t('routes.truePay.contracts.create.title')}
        instructions={t('routes.truePay.contracts.create.description')}
        rightSlot={
          <Button onPress={handlePublish}>
            {t('routes.truePay.contracts.create.actions.publish')}
          </Button>
        }
        className="mb-4"
      />
      <PageContentBody className="w-[640px]">
        <ContractDetailsStep
          contractName={contractName}
          onContractNameChange={setContractName}
          payer={payer}
          onPayerChange={setPayer}
          organization={organization}
          onOrganizationChange={setOrganization}
          effectiveDate={effectiveDate}
          onEffectiveDateChange={setEffectiveDate}
          endDate={endDate}
          onEndDateChange={setEndDate}
        />

        <div className="flex justify-between">
          <Button variant="outline" onPress={handleCancel}>
            {t('routes.truePay.contracts.create.actions.cancel')}
          </Button>
          <Button
            variant="outline"
            subVariant="primary"
            onPress={handleSaveDraft}
          >
            {t('routes.truePay.contracts.create.actions.saveDraftAndExit')}
          </Button>
        </div>
      </PageContentBody>
    </PageContent>
  )
})
