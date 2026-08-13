export interface HttpException {
  status: number
  message?: string
}

/**
 * Act as a type guard to check if an error is an HttpException.
 */
export function isHttpException(error: any): error is HttpException {
  return (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    typeof error.status === 'number'
  )
}
