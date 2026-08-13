import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DefinitionItem,
  DescriptionList,
  DisplayValue,
  Skeleton
} from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { Loader } from '@/src/components/ui/Loader'
import { OrganizationIdsRenderer } from '@/src/components/ui/OrganizationIdsRenderer'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractDetailsStore } from '@/src/stores/ContractDetailsStore'
import { ContractStatus } from '../ContractsRoute/ContractStatus'
import { EditContractButton } from './EditContractButton'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.generalInformation' as const

interface ContractDetailsGeneralInformationCardProps {
  store: ContractDetailsStore
}

export const ContractDetailsGeneralInformationCard = observer(
  ({ store }: ContractDetailsGeneralInformationCardProps) => {
    const { t } = useTypedI18n()
    const contractDetails = store.contractDetails

    return (
      <Card className="my-2">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t(`${TRANS_BASE}.title`)}</CardTitle>
          <EditContractButton contractDetailsStore={store} />
        </CardHeader>
        <CardContent>
          <DescriptionList columns={3}>
            <DefinitionItem
              term={t(`${TRANS_BASE}.contractName`)}
              testIdKey={
                TestSelectors.pages.ContractDetailsRouteSelectors
                  .generalInformation.contractNameKey
              }
              details={
                <Loader
                  stores={store.loader}
                  loadingComponent={<Skeleton className="h-5 w-40" />}
                  throwOnError
                >
                  {contractDetails?.contractName ?? <DisplayValue />}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(`${TRANS_BASE}.payer`)}
              testIdKey={
                TestSelectors.pages.ContractDetailsRouteSelectors
                  .generalInformation.payerKey
              }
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
                    <DisplayValue />
                  )}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(`${TRANS_BASE}.organization`)}
              testIdKey={
                TestSelectors.pages.ContractDetailsRouteSelectors
                  .generalInformation.organizationsKey
              }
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
                    <DisplayValue />
                  )}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(`${TRANS_BASE}.effectiveDate`)}
              testIdKey={
                TestSelectors.pages.ContractDetailsRouteSelectors
                  .generalInformation.effectiveDateKey
              }
              details={
                <Loader
                  stores={store.loader}
                  loadingComponent={<Skeleton className="h-5 w-32" />}
                  throwOnError
                >
                  {contractDetails?.effectiveDateStartDisplay ?? (
                    <DisplayValue />
                  )}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(`${TRANS_BASE}.endDate`)}
              testIdKey={
                TestSelectors.pages.ContractDetailsRouteSelectors
                  .generalInformation.endDateKey
              }
              details={
                <Loader
                  stores={store.loader}
                  loadingComponent={<Skeleton className="h-5 w-32" />}
                  throwOnError
                >
                  {contractDetails?.effectiveDateEndDisplay ?? <DisplayValue />}
                </Loader>
              }
            />

            <DefinitionItem
              term={t(`${TRANS_BASE}.status`)}
              testIdKey={
                TestSelectors.pages.ContractDetailsRouteSelectors
                  .generalInformation.statusKey
              }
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
                    <DisplayValue />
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
