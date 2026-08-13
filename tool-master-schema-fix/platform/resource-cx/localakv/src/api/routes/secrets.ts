import { Router } from 'express'
import { ValidatorMiddlewareFactory } from '@/api/lib/validatorMiddlewareFactory'
import {
  BulkImportRouteSchemas,
  DeleteSecretRouteSchemas,
  GetSecretRouteSchemas,
  HeadSecretRouteSchemas,
  ListSecretsRouteSchemas,
  PutSecretRouteSchemas
} from '@/api/schemas/secrets'
import type { SecretService } from '@/api/services/SecretService'

/**
 * Route validator wrapper configured for API logging.
 */
const withValidators = new ValidatorMiddlewareFactory({
  context: {
    getLogger: res => res.locals.logger
  }
}).create()

/**
 * Builds the secrets router with CRUD and bulk endpoints.
 */
export function createSecretsRouter(secretService: SecretService) {
  const router = Router()

  router.get(
    '/secrets',
    withValidators({
      method: 'get',
      path: '/api/secrets',
      summary: 'List local secrets',
      query: ListSecretsRouteSchemas.query,
      response: ListSecretsRouteSchemas.response,
      loggerMessages: {
        onSuccess: 'Listed local secrets',
        onError: 'Failed to list local secrets'
      }
    })(async ({ query, send }) => {
      const data = await secretService.list(query)
      send(data)
    })
  )

  router.head(
    '/secrets/:name',
    withValidators({
      method: 'head',
      path: '/api/secrets/:name',
      summary: 'Check local secret existence by name',
      params: HeadSecretRouteSchemas.params,
      response: HeadSecretRouteSchemas.response,
      loggerMessages: {
        onSuccess: 'Checked local secret existence',
        onError: 'Failed to check local secret existence'
      }
    })(async ({ params, sendStatus }) => {
      const secret = await secretService.get(params.name)

      sendStatus(secret ? 200 : 404)
    })
  )

  router.get(
    '/secrets/:name',
    withValidators({
      method: 'get',
      path: '/api/secrets/:name',
      summary: 'Get local secret by name',
      query: GetSecretRouteSchemas.query,
      params: GetSecretRouteSchemas.params,
      response: GetSecretRouteSchemas.response,
      loggerMessages: {
        onSuccess: 'Retrieved local secret',
        onError: 'Failed to retrieve local secret'
      }
    })(async ({ params, query, res, send }) => {
      const secret = await secretService.get(params.name)

      if (!secret) {
        res.status(404).json({
          data: null,
          error: {
            code: 'SECRET_NOT_FOUND',
            message: `Secret ${params.name} not found`
          },
          meta: { requestId: res.locals.requestId }
        })
        return
      }

      send({
        secret: query.includeValue ? secret : { ...secret, value: '' }
      })
    })
  )

  router.put(
    '/secrets/:name',
    withValidators({
      method: 'put',
      path: '/api/secrets/:name',
      summary: 'Create or update local secret',
      params: PutSecretRouteSchemas.params,
      body: PutSecretRouteSchemas.body,
      response: PutSecretRouteSchemas.response,
      loggerMessages: {
        onSuccess: 'Upserted local secret',
        onError: 'Failed to upsert local secret'
      }
    })(async ({ params, body, send }) => {
      const secret = await secretService.upsert(params.name, body)
      send({ secret })
    })
  )

  router.delete(
    '/secrets/:name',
    withValidators({
      method: 'delete',
      path: '/api/secrets/:name',
      summary: 'Delete local secret',
      params: DeleteSecretRouteSchemas.params,
      response: DeleteSecretRouteSchemas.response,
      loggerMessages: {
        onSuccess: 'Deleted local secret',
        onError: 'Failed to delete local secret'
      }
    })(async ({ params, send }) => {
      const deleted = await secretService.delete(params.name)
      send({ deleted, name: params.name })
    })
  )

  router.post(
    '/secrets/bulk-import',
    withValidators({
      method: 'post',
      path: '/api/secrets/bulk-import',
      summary: 'Bulk import secrets',
      body: BulkImportRouteSchemas.body,
      response: BulkImportRouteSchemas.response,
      loggerMessages: {
        onSuccess: 'Bulk imported secrets',
        onError: 'Failed to bulk import secrets'
      }
    })(async ({ body, send }) => {
      for (const item of body.items) {
        await secretService.upsert(item.name, {
          value: item.value
        })
      }

      send({ imported: body.items.length })
    })
  )

  return router
}
