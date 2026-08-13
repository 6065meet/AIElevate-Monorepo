import { LoginDomain } from '@/library-common-resources/validators/domains/Login'

// biome-ignore lint/complexity/noStaticOnlyClass: Remove this when we have more than just static methods
export class LoginMethodEntity {
  /**
   * STATIC
   */

  /**
   * Confirm the value is a valid LoginMethodError, otherwise return the default 'ok'.
   */
  static ensureLoginMethodError(value: unknown): LoginDomain.LoginMethodError {
    const result =
      LoginDomain.validators.LoginMethodErrorSchema.safeParse(value)
    return result.success ? result.data : 'unknown'
  }
}
