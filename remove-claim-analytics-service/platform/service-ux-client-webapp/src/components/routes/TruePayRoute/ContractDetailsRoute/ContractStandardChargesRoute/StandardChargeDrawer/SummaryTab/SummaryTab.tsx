import { observer } from 'mobx-react-lite'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/service-design-system'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface SummaryTabProps {
  charge: ContractChargeEntity
}

function SummaryTabContent({ charge }: SummaryTabProps) {
  const { t } = useTypedI18n()

  const renderField = (
    label: string,
    value: string | number | undefined | null,
    formatter?: (val: string | number) => string
  ) => {
    const displayValue =
      value === undefined || value === null || value === ''
        ? '--'
        : formatter
          ? formatter(value)
          : String(value)

    return (
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="text-sm font-medium text-foreground">
          {displayValue}
        </span>
      </div>
    )
  }

  const renderFieldRow = (
    label1: string,
    value1: string | number | undefined | null,
    label2: string,
    value2: string | number | undefined | null,
    formatter?: (val: string | number) => string
  ) => {
    return (
      <div className="grid grid-cols-2 gap-4 py-3 border-b border-border last:border-0">
        {renderField(label1, value1, formatter)}
        {renderField(label2, value2, formatter)}
      </div>
    )
  }

  const formatCurrency = (value: string | number) =>
    t('common.unitsFull.currency', { count: Number(value) })

  return (
    <div className="flex flex-col">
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
            <div className="space-y-0">
              {/* Description - Full Width */}
              {charge.description && (
                <div className="py-3 border-b border-border">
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
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.contractedRate'
                ),
                charge.contractedRate,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.plan'
                ),
                charge.plan,
                formatCurrency
              )}
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.negotiatedAlgorithm'
                ),
                charge.negotiatedAlgorithm,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.setting'
                ),
                charge.setting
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
            <div className="space-y-0">
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.minimumCharge'
                ),
                charge.minimumCharge,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.maximumCharge'
                ),
                charge.maximumCharge,
                formatCurrency
              )}
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.estimatedAmount'
                ),
                charge.estimatedAmount,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.discountedCash'
                ),
                charge.discountedCash,
                formatCurrency
              )}
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.grossCharge'
                ),
                charge.grossCharge,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.methodology'
                ),
                charge.methodology,
                formatCurrency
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
            <div className="space-y-0">
              {renderFieldRow(
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.drugUnitOfMeasurement'
                ),
                charge.drugUnitOfMeasurement,
                t(
                  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.fields.drugTypeOfMeasurement'
                ),
                charge.drugTypeOfMeasurement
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
            <div className="space-y-4">
              {charge.additionalGenericNotes && (
                <div className="flex flex-col gap-1">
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
                <div className="flex flex-col gap-1">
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
      <div className="flex items-center justify-center h-full text-muted-foreground p-4">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.errors.standardChargeNotFound'
        )}
      </div>
    )
  }

  return <SummaryTabContent charge={charge} />
})
