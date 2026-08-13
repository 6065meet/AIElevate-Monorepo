import {
  Card,
  CardContent,
  DefinitionItem,
  DescriptionList,
  DisplayValue,
  Stack
} from '@/service-design-system'
import { PotentialRevenueValue } from '@/src/components/ui/PotentialRevenueValue'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const STANDARD_AMOUNT_KEY_ORDER = [
  'billedAmount',
  'allowedAmount',
  'paidAmount',
  'deniedAmount',
  'potentialRevenue'
] as const

type StandardAmountKey = (typeof STANDARD_AMOUNT_KEY_ORDER)[number]

type ClaimFlowAmountsCardValuePresentation = 'currency' | 'currency-with-trend'

type ClaimFlowAmountsCardValueVariant = 'strong' | 'error' | 'success'

export interface ClaimFlowAmountsCardDataPoint {
  label: string
  value: number | null | undefined
  presentation?: ClaimFlowAmountsCardValuePresentation
  valueVariant?: ClaimFlowAmountsCardValueVariant
  isSeparated?: boolean
  action?: React.ReactNode
}

const STANDARD_AMOUNT_DEFAULTS = {
  billedAmount: {
    presentation: 'currency',
    valueVariant: 'strong',
    isSeparated: false
  },
  allowedAmount: {
    presentation: 'currency',
    valueVariant: 'strong',
    isSeparated: false
  },
  paidAmount: {
    presentation: 'currency',
    valueVariant: 'strong',
    isSeparated: false
  },
  deniedAmount: {
    presentation: 'currency',
    valueVariant: 'error',
    isSeparated: false
  },
  potentialRevenue: {
    presentation: 'currency-with-trend',
    // valueVariant is ignored for this row: PotentialRevenueValue renders its
    // own Text with a variant computed from the value's sign, which always
    // shadows the color/weight this DefinitionItem's detailsVariant would set.
    valueVariant: 'strong',
    isSeparated: true
  }
} as const satisfies Record<
  StandardAmountKey,
  {
    presentation: ClaimFlowAmountsCardValuePresentation
    valueVariant: ClaimFlowAmountsCardValueVariant
    isSeparated: boolean
  }
>

const STANDARD_AMOUNT_KEY_SET: ReadonlySet<string> = new Set(
  STANDARD_AMOUNT_KEY_ORDER
)

function isStandardAmountKey(value: string): value is StandardAmountKey {
  return STANDARD_AMOUNT_KEY_SET.has(value)
}

function renderAmountValueWithAction(
  value: React.ReactNode,
  action?: React.ReactNode
): React.ReactNode {
  if (!action) {
    return value
  }

  return (
    <Stack component="span" direction="row" spacing={1} alignItems="center">
      {value}
      {action}
    </Stack>
  )
}

export interface ClaimFlowAmountsCardProps {
  heading: string
  data: Readonly<Record<string, ClaimFlowAmountsCardDataPoint>>
}

type AmountItem = {
  id: string
  label: string
  value: React.ReactNode
  valueVariant?: ClaimFlowAmountsCardValueVariant
  isSeparated?: boolean
}

export function ClaimFlowAmountsCard({
  heading,
  data
}: ClaimFlowAmountsCardProps) {
  const { t } = useTypedI18n()

  const formatCurrencyAmount = (amount: number | null | undefined) => (
    <DisplayValue
      value={amount ?? undefined}
      render={resolvedAmount =>
        t('common.currency', { amount: resolvedAmount })
      }
    />
  )

  const renderValue = (
    value: number | null | undefined,
    presentation: ClaimFlowAmountsCardValuePresentation
  ) => {
    if (presentation === 'currency-with-trend') {
      return <PotentialRevenueValue value={value} />
    }

    return formatCurrencyAmount(value)
  }

  const standardEntries = STANDARD_AMOUNT_KEY_ORDER.flatMap(key => {
    const dataPoint = data[key]
    return dataPoint ? ([[key, dataPoint]] as const) : []
  })

  const extraEntries = Object.entries(data).filter(
    ([key]) => !isStandardAmountKey(key)
  )

  const amountItems: AmountItem[] = [...standardEntries, ...extraEntries].map(
    ([id, dataPoint]) => {
      const defaultConfig = isStandardAmountKey(id)
        ? STANDARD_AMOUNT_DEFAULTS[id]
        : undefined
      const presentation =
        dataPoint.presentation ?? defaultConfig?.presentation ?? 'currency'

      return {
        id,
        label: dataPoint.label,
        value: renderAmountValueWithAction(
          renderValue(dataPoint.value, presentation),
          dataPoint.action
        ),
        valueVariant:
          dataPoint.valueVariant ?? defaultConfig?.valueVariant ?? 'strong',
        isSeparated:
          dataPoint.isSeparated ?? defaultConfig?.isSeparated ?? false
      }
    }
  )

  return (
    <Card heading={heading} fullWidth>
      <CardContent>
        <DescriptionList
          variant="horizontal"
          horizontalOverflowBehavior="wrap"
          horizontalLayout="space-between"
          showLabels={false}
        >
          {amountItems.map(item => (
            <DefinitionItem
              key={item.id}
              term={item.label}
              details={item.value}
              termVariant="normal"
              detailsVariant={item.valueVariant}
              isSeparated={item.isSeparated}
              showTrailingBorder={false}
            />
          ))}
        </DescriptionList>
      </CardContent>
    </Card>
  )
}
