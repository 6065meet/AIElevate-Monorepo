import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { DefaultError } from '@/src/components/ui/LoaderDefaults'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface SummaryTabProps {
  charge: ContractChargeEntity
}

function SummaryTabContent({ charge }: SummaryTabProps) {
  const { t } = useTypedI18n()

  type FieldValue = string | number | null | undefined

  const renderField = (
    label: string,
    value: FieldValue,
    formatter?: (val: string | number) => string,
    testIdKey?: string
  ) => {
    const displayValue =
      value === undefined || value === null || value === ''
        ? '--'
        : formatter
          ? formatter(value)
          : String(value)

    return (
      <div className="flex flex-col gap-1" data-testid={testIdKey}>
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="text-sm font-medium text-foreground">
          {displayValue}
        </span>
      </div>
    )
  }

  const renderFieldRow = (
    label1: string,
    value1: FieldValue,
    label2: string,
    value2: FieldValue,
    formatter?: (val: string | number) => string,
    testIdKey1?: string,
    testIdKey2?: string
  ) => {
    return (
      <div className="grid grid-cols-2 gap-4 py-3 border-b border-border last:border-0">
        {renderField(label1, value1, formatter, testIdKey1)}
        {renderField(label2, value2, formatter, testIdKey2)}
      </div>
    )
  }

  const formatCurrency = (value: string | number) =>
    t('common.unitsFull.currency', { count: Number(value) })

  return (
    <div
      className="flex flex-col"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.summaryTab
          .containerKey
      }
    >
      <Accordion
        type="multiple"
        defaultValue={['details', 'charges', 'drug-details', 'notes']}
      >
        {/* Details Section */}
        <AccordionItem value="details">
          <AccordionTrigger className="text-base font-semibold">
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.sections.details'
            )}
          </AccordionTrigger>
          <AccordionContent>
            <div
              className="space-y-0"
              data-testid={
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.details.sectionKey
              }
            >
              {/* Code Type / Code - Two-column layout */}
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.codeType'
                ),
                charge.codeType,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.code'
                ),
                charge.code,
                undefined,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.details.codeTypeFieldKey,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.details.codeFieldKey
              )}
              {/* Payer - Full Width with logo */}
              <div
                className="py-3 border-b border-border"
                data-testid={
                  TestSelectors.pages.ContractStandardChargesRouteSelectors
                    .summaryTab.details.payerFieldKey
                }
              >
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">
                    {t(
                      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.payer'
                    )}
                  </span>
                  <div className="text-sm font-medium text-foreground">
                    <ContractPayerNameAndIcon payerId={charge.payerId} />
                  </div>
                </div>
              </div>
              {/* Description - Full Width */}
              {charge.description && (
                <div
                  className="py-3 border-b border-border"
                  data-testid={
                    TestSelectors.pages.ContractStandardChargesRouteSelectors
                      .summaryTab.details.descriptionFieldKey
                  }
                >
                  <div className="flex flex-col gap-1">
                    <span className="text-sm text-muted-foreground">
                      {t(
                        'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.description'
                      )}
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {charge.description}
                    </span>
                  </div>
                </div>
              )}
              {/* Two-column layout */}
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.viewFields.contractedRate'
                ),
                charge.contractedRate,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.plan'
                ),
                charge.plan,
                formatCurrency,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.details.contractedRateFieldKey,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.details.planFieldKey
              )}
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.negotiatedAlgorithm'
                ),
                charge.negotiatedAlgorithm,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.setting'
                ),
                charge.setting,
                undefined,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.details.standardChargeAlgorithmFieldKey,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.details.settingFieldKey
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        <hr className="border-t border-border my-4" />

        {/* Charges & Amounts Section */}
        <AccordionItem value="charges">
          <AccordionTrigger className="text-base font-semibold">
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.sections.chargesAndAmounts'
            )}
          </AccordionTrigger>
          <AccordionContent>
            <div
              className="space-y-0"
              data-testid={
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.chargesAndAmounts.sectionKey
              }
            >
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.viewFields.minimumCharge'
                ),
                charge.minimumCharge,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.viewFields.maximumCharge'
                ),
                charge.maximumCharge,
                formatCurrency,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.chargesAndAmounts.minimumChargeFieldKey,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.chargesAndAmounts.maximumChargeFieldKey
              )}
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.viewFields.estimatedAmount'
                ),
                charge.estimatedAmount,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.viewFields.discountedCash'
                ),
                charge.discountedCash,
                formatCurrency,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.chargesAndAmounts.estimatedAmountFieldKey,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.chargesAndAmounts.discountedCashFieldKey
              )}
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.viewFields.grossCharge'
                ),
                charge.grossCharge,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.methodology'
                ),
                charge.methodology,
                formatCurrency,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.chargesAndAmounts.grossChargeFieldKey,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.chargesAndAmounts.methodologyFieldKey
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        <hr className="border-t border-border my-4" />

        {/* Drug Details Section */}
        <AccordionItem value="drug-details">
          <AccordionTrigger className="text-base font-semibold">
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.sections.drugDetails'
            )}
          </AccordionTrigger>
          <AccordionContent>
            <div
              className="space-y-0"
              data-testid={
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.drugDetails.sectionKey
              }
            >
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.drugUnitOfMeasurement'
                ),
                charge.drugUnitOfMeasurement,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.drugTypeOfMeasurement'
                ),
                charge.drugTypeOfMeasurement,
                undefined,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.drugDetails.drugUnitOfMeasurementFieldKey,
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.drugDetails.drugTypeOfMeasurementFieldKey
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        <hr className="border-t border-border my-4" />

        {/* Notes Section */}
        <AccordionItem value="notes">
          <AccordionTrigger className="text-base font-semibold">
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.sections.notes'
            )}
          </AccordionTrigger>
          <AccordionContent>
            <div
              className="space-y-4"
              data-testid={
                TestSelectors.pages.ContractStandardChargesRouteSelectors
                  .summaryTab.notes.sectionKey
              }
            >
              {charge.additionalGenericNotes && (
                <div
                  className="flex flex-col gap-1"
                  data-testid={
                    TestSelectors.pages.ContractStandardChargesRouteSelectors
                      .summaryTab.notes.additionalGenericNotesFieldKey
                  }
                >
                  <span className="text-sm text-muted-foreground">
                    {t(
                      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.additionalGenericNotes'
                    )}
                  </span>
                  <p className="text-sm text-foreground">
                    {charge.additionalGenericNotes}
                  </p>
                </div>
              )}
              {charge.additionalPayerNotes && (
                <div
                  className="flex flex-col gap-1"
                  data-testid={
                    TestSelectors.pages.ContractStandardChargesRouteSelectors
                      .summaryTab.notes.additionalPayerNotesFieldKey
                  }
                >
                  <span className="text-sm text-muted-foreground">
                    {t(
                      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.additionalPayerNotes'
                    )}
                  </span>
                  <p className="text-sm text-foreground">
                    {charge.additionalPayerNotes}
                  </p>
                </div>
              )}
              {!charge.additionalGenericNotes &&
                !charge.additionalPayerNotes && (
                  <p className="text-sm text-foreground">--</p>
                )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}

export const SummaryTab = observer(function SummaryTab({
  charge
}: SummaryTabProps) {
  const { t } = useTypedI18n()

  if (!charge) {
    return (
      <DefaultError
        error={
          new Error(
            t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.errors.standardChargeNotFound'
            )
          )
        }
      />
    )
  }

  return <SummaryTabContent charge={charge} />
})
