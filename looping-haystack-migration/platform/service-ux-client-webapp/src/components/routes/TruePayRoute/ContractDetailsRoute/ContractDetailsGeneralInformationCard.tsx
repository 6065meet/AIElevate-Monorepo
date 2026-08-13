import { observer } from 'mobx-react-lite'
import { match } from 'ts-pattern'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DefinitionItem,
  DescriptionList,
  Skeleton
} from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import type { ContractDetailsEntity } from '@/src/entities/ContractDetailsEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractStatus } from '../ContractsRoute/ContractStatus'

interface ContractDetailsGeneralInformationCardProps {
  contractDetails: ContractDetailsEntity | null
  isLoading?: boolean
}

export const ContractDetailsGeneralInformationCard = observer(
  ({
    contractDetails,
    isLoading = false
  }: ContractDetailsGeneralInformationCardProps) => {
    const { t } = useTypedI18n()

    return (
      <Card className="my-2">
        <CardHeader>
          <CardTitle>
            {t(
              'routes.truePay.contractDetails.contractId.generalInformation.title'
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DescriptionList columns={3}>
            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.contractName'
              )}
              details={match(contractDetails)
                .when(
                  () => contractDetails === null || isLoading,
                  () => <Skeleton className="h-5 w-40" />
                )
                .otherwise(details => details?.contractName ?? '--')}
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.payer'
              )}
              details={match(contractDetails)
                .when(
                  () => contractDetails === null || isLoading,
                  () => <Skeleton className="h-5 w-36" />
                )
                .otherwise(details =>
                  details?.payer ? (
                    <ContractPayerNameAndIcon payerId={details.payer} />
                  ) : (
                    <span className="text-muted-foreground">--</span>
                  )
                )}
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.effectiveDate'
              )}
              details={match(contractDetails)
                .when(
                  () => contractDetails === null || isLoading,
                  () => <Skeleton className="h-5 w-32" />
                )
                .otherwise(
                  details => details?.effectiveDateStartDisplay ?? '--'
                )}
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.endDate'
              )}
              details={match(contractDetails)
                .when(
                  () => contractDetails === null || isLoading,
                  () => <Skeleton className="h-5 w-32" />
                )
                .otherwise(details => details?.effectiveDateEndDisplay ?? '--')}
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.organization'
              )}
              details={match(contractDetails)
                .when(
                  () => contractDetails === null || isLoading,
                  () => <Skeleton className="h-5 w-48" />
                )
                .otherwise(details =>
                  details ? (
                    <OrganizationIdsRenderer
                      ids={details.organizationIds}
                      variant="muted"
                      size="micro"
                      shape="tag"
                    />
                  ) : (
                    <span className="text-muted-foreground">--</span>
                  )
                )}
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.status'
              )}
              details={match(contractDetails)
                .when(
                  () => contractDetails === null || isLoading,
                  () => <Skeleton className="h-5 w-24" />
                )
                .otherwise(details =>
                  details?.status ? (
                    <ContractStatus status={details.status} size="micro" />
                  ) : (
                    <span className="text-muted-foreground">--</span>
                  )
                )}
            />
          </DescriptionList>
        </CardContent>
      </Card>
    )
  }
)
