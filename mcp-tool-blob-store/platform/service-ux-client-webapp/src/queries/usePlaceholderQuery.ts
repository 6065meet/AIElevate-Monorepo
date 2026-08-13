import { useQuery } from '@tanstack/react-query'

const fetchData = async <T>(
  response: T,
  error: Error | null = null,
  delayMilliseconds = 500
) => {
  await new Promise(resolve => setTimeout(resolve, delayMilliseconds))
  if (error) throw error
  return response
}
export const usePlaceholderQuery = <T>(
  request: T,
  error: Error | null = null,
  delayMillisecondsMin = 500,
  delayMillisecondsMax = 1000
) => {
  return useQuery({
    queryKey: ['usePlaceholderQuery', request],
    queryFn: async () => {
      // after delay, return the request
      const delayMilliseconds =
        Math.floor(
          Math.random() * (delayMillisecondsMax - delayMillisecondsMin + 1)
        ) + delayMillisecondsMin

      const response = await fetchData(request, error, delayMilliseconds)
      return response
    },
    select: response => {
      return error ? null : response
    }
  })
}
