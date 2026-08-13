import { useNavigate, useParams } from '@tanstack/react-router'
import { Button } from '@/service-design-system'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import PageNotFound from '@/src/components/ui/PageNotFound'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const CLAIM_FLOW_TRANS_BASE = 'routes.claimFlow.2' as const
const TRANS_BASE = 'routes.claimFlow.2.serviceDetails' as const
const PLACEHOLDER_ENCOUNTER_ID = 'ENC-PLACEHOLDER'
const PLACEHOLDER_CLAIM_ID = 'CLAIM-PLACEHOLDER'

const AGENT_CARDS = [
  {
    id: 'agent-pink',
    cardClassName:
      'border-rose-300 bg-rose-50 hover:bg-rose-100 dark:border-rose-500/70 dark:bg-rose-950/35 dark:hover:bg-rose-900/45',
    titleClassName: 'text-rose-800 dark:text-rose-200',
    subtitleClassName: 'text-rose-700 dark:text-rose-300'
  },
  {
    id: 'agent-green',
    cardClassName:
      'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:border-emerald-500/70 dark:bg-emerald-950/35 dark:hover:bg-emerald-900/45',
    titleClassName: 'text-emerald-800 dark:text-emerald-200',
    subtitleClassName: 'text-emerald-700 dark:text-emerald-300'
  },
  {
    id: 'agent-blue',
    cardClassName:
      'border-sky-300 bg-sky-50 hover:bg-sky-100 dark:border-sky-500/70 dark:bg-sky-950/35 dark:hover:bg-sky-900/45',
    titleClassName: 'text-sky-800 dark:text-sky-200',
    subtitleClassName: 'text-sky-700 dark:text-sky-300'
  }
] as const

/**
 * Claim Flow v2 service details shell route.
 * TODO: replace hardcoded placeholder breadcrumb IDs with a service lookup once
 * the API supports resolving encounterId/claimId from serviceId.
 */
export default function ClaimFlowServiceDetailsRoute() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { serviceId } = useParams({ strict: false })

  if (!serviceId) return <PageNotFound />

  const encounterId = PLACEHOLDER_ENCOUNTER_ID
  const claimId = PLACEHOLDER_CLAIM_ID

  return (
    <Page
      breadcrumb={{
        label: t(`${CLAIM_FLOW_TRANS_BASE}.title`),
        navigation: ROUTES.CLAIM_FLOW_BASE,
        order: 0
      }}
    >
      <Page
        breadcrumb={{
          label: encounterId,
          navigation: {
            to: ROUTES.CLAIM_FLOW_V2_ENCOUNTER_DETAILS,
            params: { encounterId }
          },
          order: 1
        }}
      >
        <Page
          breadcrumb={{
            label: claimId,
            navigation: {
              to: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
              params: { claimId }
            },
            order: 2
          }}
        >
          <Page
            breadcrumb={{
              label: serviceId,
              navigation: {
                to: ROUTES.CLAIM_FLOW_V2_SERVICE_DETAILS,
                params: { serviceId }
              },
              order: 3,
              showLink: false
            }}
          >
            <PageContent data-component-name="ClaimFlowServiceDetailsRoute">
              <PageContentHeader>
                <PageHeader
                  title={serviceId}
                  instructions={t(`${TRANS_BASE}.description`)}
                />
              </PageContentHeader>

              <div className="pt-4 text-sm text-muted-foreground">
                {t(`${TRANS_BASE}.placeholder`)}
              </div>

              <div className="grid grid-cols-1 gap-3 pt-6 sm:grid-cols-3">
                {AGENT_CARDS.map(agent => (
                  <Button
                    key={agent.id}
                    variant="outline"
                    className={`h-24 justify-start rounded-lg border-2 px-4 py-3 ${agent.cardClassName}`}
                    onClick={() => {
                      navigate({
                        to: ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_DETAILS,
                        params: { serviceId, agentId: agent.id }
                      })
                    }}
                  >
                    <div className="text-left">
                      <div className={`font-semibold ${agent.titleClassName}`}>
                        {t(`${TRANS_BASE}.agents.cardTitle`, {
                          agentId: agent.id
                        })}
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${agent.subtitleClassName}`}
                      >
                        {t(`${TRANS_BASE}.agents.cardSubtitle`)}
                      </div>
                    </div>
                  </Button>
                ))}
              </div>
            </PageContent>
          </Page>
        </Page>
      </Page>
    </Page>
  )
}
