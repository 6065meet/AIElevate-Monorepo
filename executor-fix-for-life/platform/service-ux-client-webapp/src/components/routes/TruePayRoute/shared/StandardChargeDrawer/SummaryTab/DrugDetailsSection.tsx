import type { TestSelectors } from '@/library-common-resources/testing'
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Heading
} from '@/service-design-system'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { TRANS_BASE_FIELDS, TRANS_BASE_SECTIONS } from './constants'
import { FieldRow } from './fieldRenderers'

interface DrugDetailsSectionProps {
  charge: ContractChargeEntity
  testSelectors: typeof TestSelectors.pages.ContractStandardChargesRouteSelectors.summaryTab
}

export function DrugDetailsSection({
  charge,
  testSelectors
}: DrugDetailsSectionProps) {
  const { t } = useTypedI18n()

  return (
    <AccordionItem value="drug-details">
      <AccordionTrigger>
        <Heading level={6}>{t(`${TRANS_BASE_SECTIONS}.drugDetails`)}</Heading>
      </AccordionTrigger>
      <AccordionContent>
        <div
          className="space-y-0"
          data-testid={testSelectors.drugDetails.sectionKey}
        >
          <FieldRow
            label1={t(`${TRANS_BASE_FIELDS}.drugUnitOfMeasurement`)}
            value1={charge.drugUnitOfMeasurement}
            label2={t(`${TRANS_BASE_FIELDS}.drugTypeOfMeasurement`)}
            value2={charge.drugTypeOfMeasurement}
            testIdKey1={testSelectors.drugDetails.drugUnitOfMeasurementFieldKey}
            testIdKey2={testSelectors.drugDetails.drugTypeOfMeasurementFieldKey}
          />
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
