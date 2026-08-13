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
import { Loader } from '@/src/components/ui/Loader'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import { UndefinedValueDisplay } from '@/src/components/ui/UndefinedValueDisplay'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractDetailsStore } from '@/src/stores/ContractDetailsStore'
import { ContractStatus } from '../ContractsRoute/ContractStatus'

interface ContractDetailsGeneralInformationCardProps {
  store: ContractDetailsStore
}

export const ContractDetailsGeneralInformationCard = observer(
  ({ store }: ContractDetailsGeneralInformationCardProps) => {
    const { t } = useTypedI18n()
    const contractDetails = store.contractDetails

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
                <Loader
                  stores={store.loader}
                  loadingComponent={<Skeleton className="h-5 w-40" />}
                  throwOnError
                >
                  {contractDetails?.contractName ?? <UndefinedValueDisplay />}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.payer'
              )}
              details={
                <Loader
                  stores={store.loader}
                  loadingComponent={
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-8 w-8" />
                      <Skeleton className="h-5 w-28" />
                    </div>
                  }
                  throwOnError
                >
                  {contractDetails?.payerId ? (
                    <ContractPayerNameAndIcon
                      payerId={contractDetails.payerId}
                    />
                  ) : (
                    <UndefinedValueDisplay />
                  )}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.organization'
              )}
              details={
                <Loader
                  stores={store.loader}
                  loadingComponent={<Skeleton className="h-5 w-48" />}
                  throwOnError
                >
                  {contractDetails ? (
                    <OrganizationIdsRenderer
                      ids={contractDetails.organizationIds}
                      variant="muted"
                      size="micro"
                      shape="tag"
                    />
                  ) : (
                    <UndefinedValueDisplay />
                  )}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.effectiveDate'
              )}
              details={
                <Loader
                  stores={store.loader}
                  loadingComponent={<Skeleton className="h-5 w-32" />}
                  throwOnError
                >
                  {contractDetails?.effectiveDateStartDisplay ?? (
                    <UndefinedValueDisplay />
                  )}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.endDate'
              )}
              details={
                <Loader
                  stores={store.loader}
                  loadingComponent={<Skeleton className="h-5 w-32" />}
                  throwOnError
                >
                  {contractDetails?.effectiveDateEndDisplay ?? (
                    <UndefinedValueDisplay />
                  )}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(
                'routes.truePay.contractDetails.contractId.generalInformation.status'
              )}
              details={
                <Loader
                  stores={store.loader}
                  loadingComponent={<Skeleton className="h-5 w-24" />}
                  throwOnError
                >
                  {contractDetails?.status ? (
                    <ContractStatus
                      status={contractDetails.status}
                      size="micro"
                    />
                  ) : (
                    <UndefinedValueDisplay />
                  )}
                </Loader>
              }
            />
          </DescriptionList>
        </CardContent>
      </Card>
    )
  }
)
