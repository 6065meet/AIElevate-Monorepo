/**
 * Generic validation error structure for form validation
 * @template TField - The field identifier type (enum or string union)
 * @template TCode - The error code type (enum or string union)
 * @template TMessage - The error message type (defaults to string, can be JSX in future)
 */
export type ValidationError<
  TField extends string,
  TCode extends string,
  TMessage = string
> = {
  field: TField
  code: TCode
  message: TMessage
}
