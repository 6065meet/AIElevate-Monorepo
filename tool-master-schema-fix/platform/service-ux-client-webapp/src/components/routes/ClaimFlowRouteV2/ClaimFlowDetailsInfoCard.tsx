import {
  Card,
  CardContent,
  DefinitionItem,
  DescriptionList,
  Grid
} from '@/service-design-system'

export type ClaimFlowDetailsInfoCardItem = {
  id: string
  label: string
  value: React.ReactNode
  termVariant?: 'normal' | 'strong' | 'error' | 'success'
  detailsVariant?: 'normal' | 'strong' | 'error' | 'success'
}

interface ClaimFlowDetailsInfoCardProps {
  heading: string
  leftColumn: ClaimFlowDetailsInfoCardItem[]
  rightColumn: ClaimFlowDetailsInfoCardItem[]
}

/**
 * Two-column information card shared by the claim and encounter details pages.
 * Both pages render the same Card > DescriptionList grid layout; only the items differ.
 */
export function ClaimFlowDetailsInfoCard({
  heading,
  leftColumn,
  rightColumn
}: ClaimFlowDetailsInfoCardProps) {
  return (
    <Card heading={heading}>
      <CardContent>
        <Grid container rowSpacing={0} fullWidth>
          <Grid fullWidth size={{ xs: 12, xl: 'grow' }}>
            <DescriptionList
              variant="vertical"
              verticalOverflowBehavior="stack"
              showLabels={false}
              fixedRowHeight
              termSizing="content"
              size="xxs"
            >
              {leftColumn.map(item => (
                <DefinitionItem
                  key={item.id}
                  term={item.label}
                  details={item.value}
                  termVariant={item.termVariant ?? 'normal'}
                  detailsVariant={item.detailsVariant ?? 'normal'}
                  detailsAlign="end"
                />
              ))}
            </DescriptionList>
          </Grid>

          <Grid fullWidth size={{ xs: 12, xl: 'grow' }}>
            <DescriptionList
              variant="vertical"
              verticalOverflowBehavior="stack"
              showLabels={false}
              fixedRowHeight
              termSizing="content"
              size="xxs"
            >
              {rightColumn.map(item => (
                <DefinitionItem
                  key={item.id}
                  term={item.label}
                  details={item.value}
                  termVariant={item.termVariant ?? 'normal'}
                  detailsVariant={item.detailsVariant ?? 'normal'}
                  detailsAlign="end"
                />
              ))}
            </DescriptionList>
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  )
}
