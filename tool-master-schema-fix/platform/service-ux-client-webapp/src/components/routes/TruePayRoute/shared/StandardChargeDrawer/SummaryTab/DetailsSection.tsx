import type { TestSelectors } from '@/library-common-resources/testing'
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Heading
} from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  TRANS_BASE_FIELDS,
  TRANS_BASE_SECTIONS,
  TRANS_BASE_VIEW_FIELDS
} from './constants'
import { FieldRow, FullWidthField } from './fieldRenderers'
import { formatCurrency } from './formatters'

interface DetailsSectionProps {
  charge: ContractChargeEntity
  testSelectors: typeof TestSelectors.pages.ContractStandardChargesRouteSelectors.summaryTab
}

export function DetailsSection({ charge, testSelectors }: DetailsSectionProps) {
  const { t } = useTypedI18n()

  return (
    <AccordionItem value="details">
      <AccordionTrigger>
        <Heading level={6}>{t(`${TRANS_BASE_SECTIONS}.details`)}</Heading>
      </AccordionTrigger>
      <AccordionContent>
        <div
          className="space-y-0"
          data-testid={testSelectors.details.sectionKey}
        >
          {/* Code Type / Code - Two-column layout */}
          <FieldRow
            label1={t(`${TRANS_BASE_FIELDS}.codeType`)}
            value1={charge.codeType}
            label2={t(`${TRANS_BASE_FIELDS}.code`)}
            value2={charge.code}
            testIdKey1={testSelectors.details.codeTypeFieldKey}
            testIdKey2={testSelectors.details.codeFieldKey}
          />
          {/* Payer - Full Width with logo */}
          <FullWidthField
            label={t(`${TRANS_BASE_FIELDS}.payer`)}
            value={charge.payerName}
            testIdKey={testSelectors.details.payerFieldKey}
            renderValue={() => (
              <ContractPayerNameAndIcon payerName={charge.payerName} />
            )}
          />
          {/* Description - Full Width */}
          <FullWidthField
            label={t(`${TRANS_BASE_FIELDS}.description`)}
            value={charge.description}
            testIdKey={testSelectors.details.descriptionFieldKey}
          />
          {/* Two-column layout */}
          <FieldRow
            label1={t(`${TRANS_BASE_VIEW_FIELDS}.contractedRate`)}
            value1={charge.contractedRate}
            label2={t(`${TRANS_BASE_FIELDS}.plan`)}
            value2={charge.plan}
            formatter1={val => formatCurrency(val, t)}
            testIdKey1={testSelectors.details.contractedRateFieldKey}
            testIdKey2={testSelectors.details.planFieldKey}
          />
          <FieldRow
            label1={t(`${TRANS_BASE_FIELDS}.negotiatedAlgorithm`)}
            value1={charge.negotiatedAlgorithm}
            label2={t(`${TRANS_BASE_FIELDS}.setting`)}
            value2={charge.setting}
            testIdKey1={testSelectors.details.standardChargeAlgorithmFieldKey}
            testIdKey2={testSelectors.details.settingFieldKey}
          />
          {/* Modifiers - Full Width */}
          <FullWidthField
            label={t(`${TRANS_BASE_FIELDS}.modifiers`)}
            value={charge.modifiers}
            testIdKey={testSelectors.details.modifiersFieldKey}
          />
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
