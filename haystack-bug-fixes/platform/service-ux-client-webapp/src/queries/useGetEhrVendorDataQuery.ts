import { useQuery } from '@tanstack/react-query'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching EHR vendor data
 * Retrieves vendor-specific information and configuration data
 */
export function useGetEhrVendorDataQuery(
  request: EHRVendorDomain.EHRVendorsListGetRequest
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getEhrVendorData'],
    queryFn: async () => {
      return environment.restService.getEhrVendorData(request)
    },
    select: (response: EHRVendorDomain.EHRVendorsListGetResponse) => {
      return response
    },
    refetchOnWindowFocus: false
  })
}
