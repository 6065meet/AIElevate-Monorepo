import type { Request } from 'express'
import type passport from 'passport'

export class MockedOIDCStrategy implements passport.Strategy {
  name: string = 'mocked-oidc-strategy'

  authenticate(req: Request, options?: object) {
    // No-op for the mock
  }
}
