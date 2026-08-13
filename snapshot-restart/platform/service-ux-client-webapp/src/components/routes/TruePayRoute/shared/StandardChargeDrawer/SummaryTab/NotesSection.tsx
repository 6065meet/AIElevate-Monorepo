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
import { Field } from './fieldRenderers'

interface NotesSectionProps {
  charge: ContractChargeEntity
  testSelectors: typeof TestSelectors.pages.ContractStandardChargesRouteSelectors.summaryTab
}

export function NotesSection({ charge, testSelectors }: NotesSectionProps) {
  const { t } = useTypedI18n()

  return (
    <AccordionItem value="notes">
      <AccordionTrigger>
        <Heading level={6}>{t(`${TRANS_BASE_SECTIONS}.notes`)}</Heading>
      </AccordionTrigger>
      <AccordionContent>
        <div className="space-y-4" data-testid={testSelectors.notes.sectionKey}>
          <Field
            label={t(`${TRANS_BASE_FIELDS}.additionalGenericNotes`)}
            value={charge.additionalGenericNotes}
            testIdKey={testSelectors.notes.additionalGenericNotesFieldKey}
          />
          <Field
            label={t(`${TRANS_BASE_FIELDS}.additionalPayerNotes`)}
            value={charge.additionalPayerNotes}
            testIdKey={testSelectors.notes.additionalPayerNotesFieldKey}
          />
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
