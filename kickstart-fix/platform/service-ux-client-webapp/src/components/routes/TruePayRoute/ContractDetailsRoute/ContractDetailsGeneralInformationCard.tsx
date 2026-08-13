import { observer } from 'mobx-react-lite'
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
              details={
                isLoading || !contractDetails ? (
                  <Skeleton className="h-5 w-40" />
                ) : (
                  contractDetails.contractName
                )
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.payer'
              )}
              details={
                isLoading || !contractDetails ? (
                  <Skeleton className="h-5 w-36" />
                ) : (
                  <ContractPayerNameAndIcon
                    payer={contractDetails.payerEntity}
                  />
                )
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.provider'
              )}
              details={
                isLoading || !contractDetails ? (
                  <Skeleton className="h-5 w-40" />
                ) : (
                  contractDetails.provider
                )
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.effectiveDate'
              )}
              details={
                isLoading || !contractDetails ? (
                  <Skeleton className="h-5 w-32" />
                ) : (
                  contractDetails.effectiveDateDisplay
                )
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.endDate'
              )}
              details={
                isLoading || !contractDetails ? (
                  <Skeleton className="h-5 w-32" />
                ) : (
                  contractDetails.endDateDisplay
                )
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.organization'
              )}
              details={
                isLoading || !contractDetails ? (
                  <Skeleton className="h-5 w-48" />
                ) : (
                  <OrganizationIdsRenderer
                    ids={contractDetails.organizationIds}
                    variant="muted"
                    size="micro"
                    shape="tag"
                  />
                )
              }
            />
          </DescriptionList>
        </CardContent>
      </Card>
    )
  }
)
