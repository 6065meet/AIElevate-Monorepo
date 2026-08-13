/**
 * Run `npm run build` first,
 * then `npm ci` into this folder.
 */

import { assert } from 'node:console'
import { schemas, utils } from '@ailevate/library-common-resources'

// TS should validate
type _C = schemas.Claim['patient']['id']

// Check schema import and usage
assert(typeof schemas.claim.safeParse === 'function')

// Check utils import and usage
assert(utils.ensureValue<'foo'>('foo') === 'foo')
