import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import './AppealDetails.module.css'
import type { AppealDataItem } from '@/src/entities/types'

interface AppealDetailsProps {
  data?: AppealDataItem[]
  className?: string
}

const appealStyles = {
  style: { padding: '8px', height: 'auto' },
  base: 'text-black dark:text-white border-b border-[#CACACA] dark:border-gray-500',
  none: 'bg-[#F5F5F5] dark:bg-gray-600/60',
  added: 'bg-[#DDF8DE] dark:bg-green-900/40',
  removed: 'bg-[#F8D4D4] dark:bg-red-900/40'
}

// Combine base styles with specific type styles
appealStyles.none = `${appealStyles.base} ${appealStyles.none}`
appealStyles.added = `${appealStyles.base} ${appealStyles.added}`
appealStyles.removed = `${appealStyles.base} ${appealStyles.removed}`

export default function AppealDetails({
  data,
  className = ''
}: AppealDetailsProps) {
  const { t } = useTypedI18n()

  if (!data || data.length === 0) {
    return null
  }

  return (
    <Table
      aria-label={t('routes.claimFlow.1.claim.services.appeals.ariaLabel')}
      className={`mb-6 ${className}`}
      data-testid={ClaimFlowRouteSelectors.appealDetailsTable}
      data-testid-key="appeal-table"
    >
      <TableHeader>
        {[
          t('routes.claimFlow.1.claim.services.appeals.term'),
          t('routes.claimFlow.1.claim.services.appeals.originalClaim'),
          t('routes.claimFlow.1.claim.services.appeals.aiRevisedAppeal')
        ].map(term => (
          <Column
            isRowHeader
            className="text-black dark:text-white border-b border-[#CACACA] dark:border-gray-500"
            key={term}
          >
            {term}
          </Column>
        ))}
      </TableHeader>
      <TableBody>
        {data.map((appeal: AppealDataItem, index) => (
          <Row key={`${index}-${appeal.type}`}>
            <Cell
              className={appealStyles.base}
              style={appealStyles.style}
              data-testid={ClaimFlowRouteSelectors.appealTableCell}
              data-testid-key={`code-type-${index}`}
            >
              {appeal.type}
            </Cell>
            <Cell
              className={
                appealStyles[
                  ['none', 'added'].includes(appeal.changeType)
                    ? 'none'
                    : 'removed'
                ]
              }
              style={appealStyles.style}
              data-testid={ClaimFlowRouteSelectors.appealTableCell}
              data-testid-key={`original-claim-${index}`}
            >
              {appeal.originalValue}
            </Cell>
            <Cell
              className={
                appealStyles[
                  ['added', 'modified'].includes(appeal.changeType)
                    ? 'added'
                    : 'none'
                ]
              }
              style={appealStyles.style}
              data-testid={ClaimFlowRouteSelectors.appealTableCell}
              data-testid-key={`ai-revised-appeal-${index}`}
            >
              {appeal.value}
            </Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}
