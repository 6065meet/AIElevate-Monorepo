import { ExternalLink } from 'lucide-react'
import { isEmailDigestPolicyChangeFallbackDescription } from '@/library-common-resources/utils/emailDigestPolicyChanges'
import {
  BasicTag,
  BasicTagGroup,
  Paragraph,
  Text
} from '@/service-design-system'
import { ContractPayerIcon } from '@/src/components/ui/ContractPayers/ContractPayerIcon'
import type { PolicyChangeEntity } from '@/src/entities/PolicyChangeEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  POLICY_CHANGES_TRANS_BASE,
  POLICY_TYPE_BADGE_VARIANTS,
  PolicyChangesWidgetSelectors
} from './PolicyChangesWidget.constants'

type PolicyChangeRowProps = {
  policy: PolicyChangeEntity
}

function getPolicyDescription(
  description: string,
  policyName: string
): string | null {
  const normalizedDescription = description.trim()

  if (
    !normalizedDescription ||
    normalizedDescription === policyName ||
    isEmailDigestPolicyChangeFallbackDescription(normalizedDescription)
  ) {
    return null
  }

  return normalizedDescription
}

/**
 * Single policy-change row in the Policy Changes widget list.
 */
export function PolicyChangeRow({ policy }: PolicyChangeRowProps) {
  const { t } = useTypedI18n()
  const policyIdKey = String(policy.policyId)
  const policyDescription = getPolicyDescription(
    policy.description,
    policy.name
  )
  const payerName = policy.payerName ?? policy.planName
  const payerPlanLabel = policy.payerPlanLabel

  return (
    <li
      key={policy.policyId}
      data-testid={PolicyChangesWidgetSelectors.policyRow}
      data-testid-key={policyIdKey}
      className="py-4 print:break-inside-avoid print:[break-inside:avoid-page] print:[page-break-inside:avoid]"
    >
      <div className="mb-1 flex items-start gap-2">
        <BasicTagGroup
          items={[{ id: policyIdKey }]}
          aria-label={t(
            `${POLICY_CHANGES_TRANS_BASE}.typeBadge.${policy.type}`
          )}
          isInteractive={false}
        >
          {item => (
            <span
              key={item.id}
              data-testid={PolicyChangesWidgetSelectors.policyTypeBadge}
              data-testid-key={policyIdKey}
              className="tracking-wide"
            >
              <BasicTag
                textValue={t(
                  `${POLICY_CHANGES_TRANS_BASE}.typeBadge.${policy.type}`
                )}
                variant={POLICY_TYPE_BADGE_VARIANTS[policy.type]}
                size="micro"
                shape="tag"
              >
                {t(`${POLICY_CHANGES_TRANS_BASE}.typeBadge.${policy.type}`)}
              </BasicTag>
            </span>
          )}
        </BasicTagGroup>

        <p
          data-testid={PolicyChangesWidgetSelectors.policyName}
          data-testid-key={policyIdKey}
          className="text-left font-semibold text-token-base-text"
        >
          {policy.name}
        </p>
      </div>

      {!policy.planName && policyDescription && (
        <Paragraph variant="caption" className="mb-1">
          <span
            data-testid={PolicyChangesWidgetSelectors.policyDescription}
            data-testid-key={policyIdKey}
          >
            {policyDescription}
          </span>
        </Paragraph>
      )}

      {payerName && payerPlanLabel && (
        <Paragraph
          component="div"
          variant="caption"
          testId={PolicyChangesWidgetSelectors.policyPlanName}
          testIdKey={policyIdKey}
          className="mb-1 flex items-center gap-1.5"
        >
          <ContractPayerIcon
            parentPayer={policy.parentPayer}
            payerName={payerName}
            width={14}
            height={14}
            tooltip={false}
            className="h-3.5 w-3.5 rounded-sm object-contain"
          />

          <span>{payerPlanLabel}</span>
        </Paragraph>
      )}

      {policy.hasDateMetadata && (
        <Paragraph variant="caption" className="mb-1">
          {policy.formattedEffectiveDate && (
            <span>
              <Text variant="inherit" className="font-bold">
                {t(`${POLICY_CHANGES_TRANS_BASE}.effective`)}
              </Text>{' '}
              <span
                data-testid={PolicyChangesWidgetSelectors.policyDateEffective}
                data-testid-key={policyIdKey}
              >
                {policy.formattedEffectiveDate}
              </span>
            </span>
          )}

          {policy.formattedEffectiveDate && policy.formattedUpdatedDate && (
            <span className="mx-3" aria-hidden="true" />
          )}

          {policy.formattedUpdatedDate && (
            <span>
              <Text variant="inherit" className="font-bold">
                {t(`${POLICY_CHANGES_TRANS_BASE}.updated`)}
              </Text>{' '}
              <span
                data-testid={PolicyChangesWidgetSelectors.policyDateUpdated}
                data-testid-key={policyIdKey}
              >
                {policy.formattedUpdatedDate}
              </span>
            </span>
          )}
        </Paragraph>
      )}

      {policy.fileUrl && (
        <div
          data-testid={PolicyChangesWidgetSelectors.policyViewPolicyLink}
          data-testid-key={policyIdKey}
        >
          <Paragraph
            component="a"
            variant="caption"
            href={policy.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline underline-offset-2"
          >
            {t(`${POLICY_CHANGES_TRANS_BASE}.viewPolicy`)}
            <ExternalLink
              aria-hidden="true"
              className="h-4 w-4 [stroke-width:1.5px]"
            />
          </Paragraph>
        </div>
      )}
    </li>
  )
}
