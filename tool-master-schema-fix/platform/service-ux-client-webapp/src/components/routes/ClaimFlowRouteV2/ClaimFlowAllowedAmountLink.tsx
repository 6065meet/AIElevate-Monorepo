import { Link } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

interface ClaimFlowAllowedAmountLinkProps {
  href: string | null
  /** The allowed amount value. The link only renders when this is greater than zero. */
  amount: number | null | undefined
  testIdKey?: string
}

/**
 * Links the "Allowed Amount" amount card item to the True Pay contract's
 * standard charges page. Renders nothing when no contract URL is available
 * or the allowed amount is not greater than zero.
 */
export function ClaimFlowAllowedAmountLink({
  href,
  amount,
  testIdKey
}: ClaimFlowAllowedAmountLinkProps) {
  const { t } = useTypedI18n()

  if (!href || !amount || amount <= 0) return null

  return (
    <Link
      href={href}
      aria-label={t('common.financial.allowedAmountLinkLabel')}
      variant="inline-link"
      testIdKey={testIdKey}
      iconBefore={
        <StandardIcon type="externalLink" size={20} color="var(--text-muted)" />
      }
    />
  )
}
