import type { TestSelectors } from '@/library-common-resources/testing'
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Heading
} from '@/service-design-system'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  TRANS_BASE_FIELDS,
  TRANS_BASE_SECTIONS,
  TRANS_BASE_VIEW_FIELDS
} from './constants'
import { Field, FieldRow, FullWidthField } from './fieldRenderers'
import { formatCurrency, formatPercentage } from './formatters'

interface ChargesAndAmountsSectionProps {
  charge: ContractChargeEntity
  testSelectors: typeof TestSelectors.pages.ContractStandardChargesRouteSelectors.summaryTab
}

export function ChargesAndAmountsSection({
  charge,
  testSelectors
}: ChargesAndAmountsSectionProps) {
  const { t } = useTypedI18n()

  return (
    <AccordionItem value="charges">
      <AccordionTrigger>
        <Heading level={6}>
          {t(`${TRANS_BASE_SECTIONS}.chargesAndAmounts`)}
        </Heading>
      </AccordionTrigger>
      <AccordionContent>
        <div
          className="space-y-0"
          data-testid={testSelectors.chargesAndAmounts.sectionKey}
        >
          <FieldRow
            label1={t(`${TRANS_BASE_VIEW_FIELDS}.minimumCharge`)}
            value1={charge.minimumCharge}
            label2={t(`${TRANS_BASE_VIEW_FIELDS}.maximumCharge`)}
            value2={charge.maximumCharge}
            formatter={val => formatCurrency(val, t)}
            testIdKey1={testSelectors.chargesAndAmounts.minimumChargeFieldKey}
            testIdKey2={testSelectors.chargesAndAmounts.maximumChargeFieldKey}
          />
          <FieldRow
            label1={t(`${TRANS_BASE_VIEW_FIELDS}.estimatedAmount`)}
            value1={charge.estimatedAmount}
            label2={t(`${TRANS_BASE_VIEW_FIELDS}.discountedCash`)}
            value2={charge.discountedCash}
            formatter={val => formatCurrency(val, t)}
            testIdKey1={testSelectors.chargesAndAmounts.estimatedAmountFieldKey}
            testIdKey2={testSelectors.chargesAndAmounts.discountedCashFieldKey}
          />
          {/* Gross Charge / Methodology - Mixed formatting */}
          <div className="grid grid-cols-2 gap-4 py-3 border-b border-border last:border-0">
            <Field
              label={t(`${TRANS_BASE_VIEW_FIELDS}.grossCharge`)}
              value={charge.grossCharge}
              formatter={val => formatCurrency(val, t)}
              testIdKey={testSelectors.chargesAndAmounts.grossChargeFieldKey}
            />
            <Field
              label={t(`${TRANS_BASE_FIELDS}.methodology`)}
              value={charge.methodology}
              testIdKey={testSelectors.chargesAndAmounts.methodologyFieldKey}
            />
          </div>
          {/* Standard Charge Percentage - Full Width */}
          <FullWidthField
            label={t(`${TRANS_BASE_FIELDS}.standardChargePercentage`)}
            value={charge.standardChargePercentage}
            formatter={val => formatPercentage(val, t)}
            testIdKey={
              testSelectors.chargesAndAmounts.standardChargePercentageFieldKey
            }
          />
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
