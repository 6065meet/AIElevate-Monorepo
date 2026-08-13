import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Accordion, DefaultError, Divider } from '@/service-design-system'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ChargesAndAmountsSection } from './ChargesAndAmountsSection'
import { TRANS_BASE_ERRORS } from './constants'
import { DetailsSection } from './DetailsSection'
import { DrugDetailsSection } from './DrugDetailsSection'
import { NotesSection } from './NotesSection'

interface SummaryTabProps {
  charge: ContractChargeEntity
}

export const SummaryTab = observer(function SummaryTab({
  charge
}: SummaryTabProps) {
  const { t } = useTypedI18n()
  // Technical error details are only shown to admins
  const isAdmin = useIsAdmin()

  if (!charge) {
    return (
      <DefaultError
        error={new Error(t(`${TRANS_BASE_ERRORS}.standardChargeNotFound`))}
        showDetails={isAdmin}
      />
    )
  }

  const testSelectors =
    TestSelectors.pages.ContractStandardChargesRouteSelectors.summaryTab

  return (
    <div className="flex flex-col" data-testid={testSelectors.containerKey}>
      <Accordion
        type="multiple"
        defaultValue={['details', 'charges', 'drug-details', 'notes']}
      >
        <DetailsSection charge={charge} testSelectors={testSelectors} />

        <Divider className="my-4" />

        <ChargesAndAmountsSection
          charge={charge}
          testSelectors={testSelectors}
        />

        <Divider className="my-4" />

        <DrugDetailsSection charge={charge} testSelectors={testSelectors} />

        <Divider className="my-4" />

        <NotesSection charge={charge} testSelectors={testSelectors} />
      </Accordion>
    </div>
  )
})
