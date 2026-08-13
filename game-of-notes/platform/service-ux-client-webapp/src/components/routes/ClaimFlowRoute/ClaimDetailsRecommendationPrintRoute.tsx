import { useParams } from '@tanstack/react-router'
import { Skeleton } from '@/service-design-system'
import { QueryLoader } from '@/src/components/ui/QueryLoader'
import { useGetClaimByIdQuery } from '@/src/queries/useGetClaimByIdQuery'
import ClaimDetailsRecommendationPrint, {
  PrintTabEnum
} from './ClaimDetailsRecommendationPrint'

/**
 * Dedicated route component for printing claim recommendations.
 * This route is isolated from the main claim flow modal logic and doesn't
 * depend on any page state, filters, or sorting parameters.
 */
export default function ClaimDetailsRecommendationPrintRoute() {
  const { id } = useParams({ strict: false })

  // Fetch the claim data
  const claimQuery = useGetClaimByIdQuery({ id: id || '' }, Boolean(id))

  return (
    <QueryLoader
      queries={claimQuery}
      loadingComponent={
        <div className="flex justify-center h-screen p-8">
          <div className="w-full space-y-4">
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-5/6" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      }
    >
      {claimQuery.data && id && (
        <ClaimDetailsRecommendationPrint
          claimEntity={claimQuery.data}
          printTab={PrintTabEnum.RECOMMENDATION}
        />
      )}
    </QueryLoader>
  )
}
