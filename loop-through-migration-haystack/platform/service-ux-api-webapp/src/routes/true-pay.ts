import { Router } from 'express'
import {
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'
import { requireAuth } from '@/src/middlewares/requireAuth'

const router = Router()

router.use(requireAuth)

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

/**
 * @swagger
 * /true-pay/contracts:
 *   get:
 *     summary: List all contracts
 *     description: Retrieves a paginated list of all contracts with filtering and sorting capabilities
 *     tags:
 *       - TruePay - Contracts
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: size
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Number of items per page
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [contract_name, id, payer_id, status, effective_date_start, effective_date_end]
 *         description: Field to sort by
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: asc
 *         description: Sort order
 *       - in: query
 *         name: filter
 *         schema:
 *           type: array
 *           items:
 *             type: object
 *         description: Array of filter objects with field, operator, and value
 *     responses:
 *       200:
 *         description: List of contracts retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       contract_name:
 *                         type: string
 *                       payer_id:
 *                         type: string
 *                       status:
 *                         type: string
 *                         enum: [active, draft, expired, inactive]
 *                       effective_date_start:
 *                         type: string
 *                         format: date-time
 *                       effective_date_end:
 *                         type: string
 *                         format: date-time
 *                       organization_ids:
 *                         type: array
 *                         items:
 *                           type: string
 *                 metadata:
 *                   type: object
 *                   properties:
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         size:
 *                           type: integer
 *                         total:
 *                           type: integer
 */
router.get(
  '/contracts',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts',
    summary: 'List all contracts',
    query: {
      schema: ContractDomain.validators.ContractsGetListParamsSchema,
      description: 'Query parameters for retrieving contracts list'
    },
    response: {
      description: 'List of contracts',
      schema: ContractDomain.validators.ContractsGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contracts list',
      onError: 'Failed to retrieve contracts list'
    }
  })(async ({ send, query, locals, userContext }) => {
    const contracts = await locals.environment.contractsController.getContracts(
      query,
      userContext
    )

    send(contracts)
  })
)

/**
 * @swagger
 * /true-pay/contracts:
 *   post:
 *     summary: Create a new contract
 *     description: Creates a new contract with automatic ID generation. Status defaults to 'draft' if not provided.
 *     tags:
 *       - TruePay - Contracts
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - contract_name
 *               - effective_date_start
 *               - effective_date_end
 *               - payer_id
 *             properties:
 *               contract_name:
 *                 type: string
 *                 description: Human-readable contract name
 *                 example: "Contract XYZ"
 *               organization_ids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Organizations that this contract applies to
 *               effective_date_start:
 *                 type: string
 *                 format: date-time
 *                 description: Contract effective start date
 *               effective_date_end:
 *                 type: string
 *                 format: date-time
 *                 description: Contract effective end date
 *               payer_id:
 *                 type: string
 *                 description: Payer identifier for this contract
 *               status:
 *                 type: string
 *                 enum: [active, draft, expired, inactive]
 *                 default: draft
 *                 description: Contract status (defaults to 'draft')
 *               cms:
 *                 type: object
 *                 description: CMS price-transparency header metadata
 *                 properties:
 *                   hospital_name:
 *                     type: string
 *                   hospital_address:
 *                     type: string
 *                   hospital_location:
 *                     type: string
 *                   last_updated_on:
 *                     type: string
 *                     format: date-time
 *                   version:
 *                     type: string
 *                   license_information:
 *                     type: object
 *                     properties:
 *                       license_number:
 *                         type: string
 *                       state:
 *                         type: string
 *     responses:
 *       200:
 *         description: Contract created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Auto-generated unique identifier
 *                 contract_name:
 *                   type: string
 *                 payer_id:
 *                   type: string
 *                 status:
 *                   type: string
 *                   enum: [active, draft, expired, inactive]
 *                 effective_date_start:
 *                   type: string
 *                   format: date-time
 *                 effective_date_end:
 *                   type: string
 *                   format: date-time
 */
router.post(
  '/contracts',
  withValidators({
    method: 'post',
    path: '/true-pay/contracts',
    summary: 'Create a new contract',
    body: {
      schema: ContractDomain.validators.ContractsPostRequestSchema,
      description: 'Contract data to create'
    },
    response: {
      description: 'Created contract',
      schema: ContractDomain.validators.ContractSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully created contract',
      onError: 'Failed to create contract'
    }
  })(async ({ send, body, locals, userContext }) => {
    const contract =
      await locals.environment.contractsController.createContract(
        body,
        userContext
      )

    send(contract)
  })
)

/**
 * @swagger
 * /true-pay/contracts/{contractId}:
 *   get:
 *     summary: Get contract details
 *     description: Retrieves detailed information for a specific contract by ID
 *     tags:
 *       - TruePay - Contracts
 *     parameters:
 *       - in: path
 *         name: contractId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the contract
 *     responses:
 *       200:
 *         description: Contract details retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Unique identifier for the contract
 *                 contract_name:
 *                   type: string
 *                   description: Human-readable contract name
 *                 organization_ids:
 *                   type: array
 *                   items:
 *                     type: string
 *                   description: Organizations that this contract applies to
 *                 effective_date_start:
 *                   type: string
 *                   format: date-time
 *                   description: Contract effective start date
 *                 effective_date_end:
 *                   type: string
 *                   format: date-time
 *                   description: Contract effective end date
 *                 payer_id:
 *                   type: string
 *                   description: Payer identifier
 *                 status:
 *                   type: string
 *                   enum: [active, draft, expired, inactive]
 *                   description: Contract status
 *                 cms:
 *                   type: object
 *                   description: CMS price-transparency header metadata
 *                   properties:
 *                     hospital_name:
 *                       type: string
 *                     hospital_address:
 *                       type: string
 *                     hospital_location:
 *                       type: string
 *                     last_updated_on:
 *                       type: string
 *                       format: date-time
 *                     version:
 *                       type: string
 *                     license_information:
 *                       type: object
 *                       properties:
 *                         license_number:
 *                           type: string
 *                         state:
 *                           type: string
 *       404:
 *         description: Contract not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/contracts/:contractId',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts/:contractId',
    summary: 'Get the details of one contract',
    params: {
      schema: ContractDomain.validators.ContractDetailsGetParamsSchema,
      description: 'Parameters for retrieving modifiers by contract ID'
    },
    response: {
      description: 'Contract details',
      schema: ContractDomain.validators.ContractDetailsGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract details',
      onError: 'Failed to retrieve contract details'
    }
  })(async ({ send, params, locals, userContext, sendNotFoundError }) => {
    const contracts =
      await locals.environment.contractsController.getOneContract(
        params,
        userContext
      )

    if (!contracts) {
      sendNotFoundError({ error: 'Contract not found' })
      return
    }

    send(contracts)
  })
)

/**
 * @swagger
 * /true-pay/contracts/{contractId}:
 *   put:
 *     summary: Update a contract
 *     description: Updates an existing contract with partial data. Validates that the contract exists and any updated organization_ids reference existing organizations. Note that 'id' cannot be changed.
 *     tags:
 *       - TruePay - Contracts
 *     parameters:
 *       - in: path
 *         name: contractId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the contract to update
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               contract_name:
 *                 type: string
 *                 description: Human-readable contract name
 *               organization_ids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Organizations that this contract applies to (must exist)
 *               effective_date_start:
 *                 type: string
 *                 format: date-time
 *                 description: Contract effective start date
 *               effective_date_end:
 *                 type: string
 *                 format: date-time
 *                 description: Contract effective end date
 *               payer_id:
 *                 type: string
 *                 description: Payer identifier for this contract
 *               status:
 *                 type: string
 *                 enum: [active, draft, expired, inactive]
 *                 description: Contract status
 *               cms:
 *                 type: object
 *                 description: CMS price-transparency header metadata
 *                 properties:
 *                   hospital_name:
 *                     type: string
 *                   hospital_address:
 *                     type: string
 *                   hospital_location:
 *                     type: string
 *                   last_updated_on:
 *                     type: string
 *                     format: date-time
 *                   version:
 *                     type: string
 *                   license_information:
 *                     type: object
 *                     properties:
 *                       license_number:
 *                         type: string
 *                       state:
 *                         type: string
 *     responses:
 *       200:
 *         description: Contract updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 contract_name:
 *                   type: string
 *                 payer_id:
 *                   type: string
 *                 status:
 *                   type: string
 *                   enum: [active, draft, expired, inactive]
 *                 effective_date_start:
 *                   type: string
 *                   format: date-time
 *                 effective_date_end:
 *                   type: string
 *                   format: date-time
 *                 organization_ids:
 *                   type: array
 *                   items:
 *                     type: string
 *       404:
 *         description: Contract or referenced organization not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.put(
  '/contracts/:contractId',
  withValidators({
    method: 'put',
    path: '/true-pay/contracts/:contractId',
    summary: 'Update a contract',
    params: {
      schema: ContractDomain.validators.ContractDetailsGetParamsSchema,
      description: 'Path parameters'
    },
    body: {
      schema: ContractDomain.validators.ContractsPutRequestSchema,
      description: 'Contract fields to update (partial)'
    },
    response: {
      description: 'Updated contract',
      schema: ContractDomain.validators.ContractSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract',
      onError: 'Failed to update contract'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const result = await locals.environment.contractsController.updateContract(
      params.contractId,
      body,
      userContext
    )

    send(result)
  })
)

router.get(
  '/contracts/:contractId/modifiers',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts/:contractId/modifiers',
    summary: 'List all modifiers of a contract',
    query: {
      schema: ContractDomain.validators.ContractModifiersGetListParamsSchema,
      description: 'Query parameters for retrieving modifiers list'
    },
    params: {
      schema: ContractDomain.validators.ContractModifiersGetParamsSchema,
      description: 'Parameters for retrieving modifiers by contract ID'
    },
    response: {
      description: 'List of modifiers',
      schema: ContractDomain.validators.ContractModifiersGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved modifiers list',
      onError: 'Failed to retrieve modifiers list'
    }
  })(async ({ send, params, query, locals, userContext }) => {
    const modifiers =
      await locals.environment.contractsController.getContractModifiers(
        params,
        query,
        userContext
      )

    send(modifiers)
  })
)

router.get(
  '/contracts/:contractId/modifiers/distinct-values',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts/:contractId/modifiers/distinct-values',
    summary: 'Get distinct field values for contract modifiers',
    query: {
      schema:
        ContractDomain.validators
          .ContractModifiersDistinctFieldValuesParamsSchema,
      description:
        'Query parameters for retrieving distinct field values (field, search, size)'
    },
    params: {
      schema: ContractDomain.validators.ContractModifiersGetParamsSchema,
      description: 'Parameters for retrieving distinct values by contract ID'
    },
    response: {
      description: 'Distinct field values',
      schema: CommonDomain.validators.DistinctFieldValuesResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved distinct field values',
      onError: 'Failed to retrieve distinct field values'
    }
  })(async ({ send, params, query, locals, userContext }) => {
    try {
      const distinctValues =
        await locals.environment.contractsController.getContractModifiersDistinctFieldValues(
          params,
          query,
          userContext
        )

      send(distinctValues)
    } catch (error) {
      if (error instanceof NotFoundError) {
        send({ values: [] })
        return
      }
      throw error
    }
  })
)

router.get(
  '/contracts/:contractId/provisions/distinct-values',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts/:contractId/provisions/distinct-values',
    summary: 'Get distinct field values for contract provisions',
    query: {
      schema:
        ContractDomain.validators
          .ContractProvisionsDistinctFieldValuesParamsSchema,
      description:
        'Query parameters for retrieving distinct field values (field, search, size)'
    },
    params: {
      schema: ContractDomain.validators.ContractProvisionsGetParamsSchema,
      description: 'Parameters for retrieving distinct values by contract ID'
    },
    response: {
      description: 'Distinct field values',
      schema: CommonDomain.validators.DistinctFieldValuesResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved distinct field values',
      onError: 'Failed to retrieve distinct field values'
    }
  })(async ({ send, params, query, locals, userContext }) => {
    try {
      const distinctValues =
        await locals.environment.contractsController.getContractProvisionsDistinctFieldValues(
          params,
          query,
          userContext
        )

      send(distinctValues)
    } catch (error) {
      if (error instanceof NotFoundError) {
        send({ values: [] })
        return
      }
      throw error
    }
  })
)

router.get(
  '/contracts/:contractId/charges',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts/:contractId/charges',
    summary: 'List all standard charges of a contract',
    query: {
      schema:
        ContractDomain.validators.ContractStandardChargesGetListParamsSchema,
      description: 'Query parameters for retrieving standard charges list'
    },
    params: {
      schema: ContractDomain.validators.ContractStandardChargesGetParamsSchema,
      description: 'Parameters for retrieving standard charges by contract ID'
    },
    response: {
      description: 'List of standard charges',
      schema:
        ContractDomain.validators.ContractStandardChargesGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved standard charges list',
      onError: 'Failed to retrieve standard charges list'
    }
  })(async ({ send, params, query, locals, userContext }) => {
    const standardCharges =
      await locals.environment.contractsController.getContractStandardCharges(
        params,
        query,
        userContext
      )

    send(standardCharges)
  })
)

router.get(
  '/contracts/:contractId/charges/distinct-values',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts/:contractId/charges/distinct-values',
    summary: 'Get distinct field values for contract standard charges',
    query: {
      schema:
        ContractDomain.validators
          .ContractStandardChargesDistinctFieldValuesParamsSchema,
      description:
        'Query parameters for retrieving distinct field values (field, search, size)'
    },
    params: {
      schema: ContractDomain.validators.ContractStandardChargesGetParamsSchema,
      description: 'Parameters for retrieving distinct values by contract ID'
    },
    response: {
      description: 'Distinct field values',
      schema: CommonDomain.validators.DistinctFieldValuesResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved distinct field values',
      onError: 'Failed to retrieve distinct field values'
    }
  })(async ({ send, params, query, locals, userContext }) => {
    try {
      const distinctValues =
        await locals.environment.contractsController.getContractStandardChargesDistinctFieldValues(
          params,
          query,
          userContext
        )

      send(distinctValues)
    } catch (error) {
      if (error instanceof NotFoundError) {
        send({ values: [] })
        return
      }
      throw error
    }
  })
)

router.get(
  '/contracts/:contractId/provisions',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts/:contractId/provisions',
    summary: 'List all provisions of a contract',
    query: {
      schema: ContractDomain.validators.ContractProvisionsGetListParamsSchema,
      description: 'Query parameters for retrieving provisions list'
    },
    params: {
      schema: ContractDomain.validators.ContractProvisionsGetParamsSchema,
      description: 'Parameters for retrieving provisions by contract ID'
    },
    response: {
      description: 'List of provisions',
      schema: ContractDomain.validators.ContractProvisionsGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved provisions list',
      onError: 'Failed to retrieve provisions list'
    }
  })(async ({ send, params, query, locals, userContext }) => {
    const provisions =
      await locals.environment.contractsController.getContractProvisions(
        params,
        query,
        userContext
      )

    send(provisions)
  })
)

router.post(
  '/contracts/:contractId/upload/agent',
  withValidators({
    method: 'post',
    path: '/true-pay/contracts/:contractId/upload/agent',
    summary:
      'Upload a file to an existing contract for LLM agent bulk processing',
    params: {
      schema: ContractDomain.validators.ContractDetailsGetParamsSchema,
      description:
        'Contract ID path parameter. File must be uploaded as multipart/form-data with a "file" form field.'
    },
    response: {
      description: 'Contract upload response',
      schema: ContractDomain.validators.ContractUploadResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully uploaded contract',
      onError: 'Failed to upload contract'
    }
  })(async ({ req, params, send, locals, userContext }) => {
    // Get content-length from headers to know total size
    const contentLength = req.headers['content-length']
    const totalBytes = contentLength ? parseInt(contentLength, 10) : 0

    if (!totalBytes) {
      throw new ValidationError('Content-Length header is required')
    }

    const contentType = req.headers['content-type']

    // Verify content type is multipart/form-data
    if (!contentType?.includes('multipart/form-data')) {
      throw new ValidationError(
        'Invalid content type. Expected multipart/form-data for file upload'
      )
    }

    const result =
      await locals.environment.contractsController.uploadContractFileAndSendToProcessing(
        req,
        params,
        totalBytes,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/charges:
 *   get:
 *     summary: List all standard charges
 *     description: Retrieves a paginated list of all standard charges across all contracts with filtering and sorting capabilities
 *     tags:
 *       - TruePay - Standard Charges
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: size
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Number of items per page
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [id, code, code_type, description, methodology, plan_type, setting, contract_id, payer_id, standard_charge_dollar, gross_charge, minimum_charge, maximum_charge]
 *         description: Field to sort by
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: asc
 *         description: Sort order
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [offset, cursor]
 *           default: offset
 *         description: Pagination type (offset or cursor-based)
 *       - in: query
 *         name: filter
 *         schema:
 *           type: array
 *           items:
 *             type: object
 *         description: Array of filter objects with field, operator, and value
 *     responses:
 *       200:
 *         description: List of standard charges retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       contract_id:
 *                         type: string
 *                       code:
 *                         type: string
 *                       code_type:
 *                         type: string
 *                       description:
 *                         type: string
 *                       plan_type:
 *                         type: string
 *                       methodology:
 *                         type: string
 *                       setting:
 *                         type: string
 *                       standard_charge_dollar:
 *                         type: number
 *                         nullable: true
 *                 metadata:
 *                   type: object
 *                   properties:
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         size:
 *                           type: integer
 *                         total:
 *                           type: integer
 */
router.get(
  '/charges',
  withValidators({
    method: 'get',
    path: '/true-pay/charges',
    summary: 'List all standard charges',
    query: {
      schema:
        ContractDomain.validators.ContractStandardChargesGetListParamsSchema,
      description: 'Query parameters for retrieving all standard charges'
    },
    response: {
      description: 'List of charges',
      schema:
        ContractDomain.validators.ContractStandardChargesGetResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved all standard charges list',
      onError: 'Failed to retrieve all standard charges list'
    }
  })(async ({ send, query, locals, userContext }) => {
    const allCharges =
      await locals.environment.contractsController.getContractStandardCharges(
        null,
        query,
        userContext
      )

    send(allCharges)
  })
)

router.get(
  '/charges/distinct-values',
  withValidators({
    method: 'get',
    path: '/true-pay/charges/distinct-values',
    summary: 'Get distinct field values for all standard charges',
    query: {
      schema:
        ContractDomain.validators
          .ContractStandardChargesDistinctFieldValuesParamsSchema,
      description:
        'Query parameters for retrieving distinct field values (field, search, size)'
    },
    response: {
      description: 'Distinct field values',
      schema: CommonDomain.validators.DistinctFieldValuesResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved distinct field values',
      onError: 'Failed to retrieve distinct field values'
    }
  })(async ({ send, query, locals, userContext }) => {
    try {
      const distinctValues =
        await locals.environment.contractsController.getContractStandardChargesDistinctFieldValues(
          null,
          query,
          userContext
        )

      send(distinctValues)
    } catch (error) {
      if (error instanceof NotFoundError) {
        send({ values: [] })
        return
      }
      throw error
    }
  })
)

/**
 * @swagger
 * /true-pay/charges/{chargeId}:
 *   get:
 *     summary: Get a single standard charge by ID
 *     description: Retrieves detailed information for a specific standard charge
 *     tags:
 *       - TruePay - Standard Charges
 *     parameters:
 *       - in: path
 *         name: chargeId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the standard charge
 *     responses:
 *       200:
 *         description: Standard charge retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Unique identifier for the charge
 *                 contract_id:
 *                   type: string
 *                   description: Reference to the parent contract
 *                 code:
 *                   type: string
 *                   description: Medical billing code
 *                 code_type:
 *                   type: string
 *                   enum: [CPT, HCPCS, ICD, DRG, MS-DRG, R-DRG, S-DRG, APS-DRG, AP-DRG, APR-DRG, APC, NDC, EAPG, RC, CDT, HIPPS, LOCAL, REVCODE]
 *                   description: Type of billing code
 *                 description:
 *                   type: string
 *                   description: Plain-language description of the item or service
 *                 payer_id:
 *                   type: string
 *                   nullable: true
 *                   description: Identifier for the payer
 *                 plan_type:
 *                   type: string
 *                   enum: [PPO, HMO, EPO, POS]
 *                   description: Type of insurance plan
 *                 methodology:
 *                   type: string
 *                   enum: [case rate, fee schedule, percent of total billed charges, per diem, other]
 *                   description: Contracting methodology
 *                 setting:
 *                   type: string
 *                   enum: [inpatient, outpatient, both]
 *                   description: Care setting
 *                 standard_charge_dollar:
 *                   type: number
 *                   nullable: true
 *                   description: Payer-specific standard charge amount in dollars
 *                 standard_charge_percentage:
 *                   type: number
 *                   nullable: true
 *                   description: Percentage-based standard charge
 *                 standard_charge_algorithm:
 *                   type: string
 *                   nullable: true
 *                   description: Algorithm used to derive the charge
 *                 gross_charge:
 *                   type: number
 *                   nullable: true
 *                   description: Gross charge amount
 *                 discounted_cash:
 *                   type: number
 *                   nullable: true
 *                   description: Discounted cash price
 *                 minimum_charge:
 *                   type: number
 *                   nullable: true
 *                   description: Minimum negotiated charge
 *                 maximum_charge:
 *                   type: number
 *                   nullable: true
 *                   description: Maximum negotiated charge
 *                 estimated_amount:
 *                   type: number
 *                   nullable: true
 *                   description: Estimated amount
 *                 drug_unit_of_measurement:
 *                   type: string
 *                   nullable: true
 *                   description: Drug unit of measurement
 *                 drug_type_of_measurement:
 *                   type: string
 *                   nullable: true
 *                   enum: [GR, ML, ME, UN, F2, GM, EA]
 *                   description: Drug type of measurement
 *                 additional_generic_notes:
 *                   type: string
 *                   nullable: true
 *                   description: Additional generic notes
 *                 additional_payer_notes:
 *                   type: string
 *                   nullable: true
 *                   description: Additional payer-specific notes
 *                 modifiers:
 *                   type: string
 *                   nullable: true
 *                   description: Modifier codes applied to this line
 *       404:
 *         description: Standard charge not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/charges/:chargeId',
  withValidators({
    method: 'get',
    path: '/true-pay/charges/:chargeId',
    summary: 'Get a single standard charge by ID',
    params: {
      schema: ContractDomain.validators.ContractStandardChargeParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Standard charge details',
      schema: ContractDomain.validators.ContractStandardChargeSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved standard charge',
      onError: 'Failed to retrieve standard charge'
    }
  })(async ({ params, locals, userContext, send }) => {
    const charge =
      await locals.environment.contractsController.getOneStandardCharge(
        params.chargeId,
        userContext
      )

    send(charge)
  })
)

/**
 * @swagger
 * /true-pay/charges:
 *   post:
 *     summary: Create a new standard charge
 *     description: Creates a new standard charge with automatic ID generation. Validates that the referenced contract exists.
 *     tags:
 *       - TruePay - Standard Charges
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - contract_id
 *               - code
 *               - code_type
 *               - description
 *               - plan_type
 *               - methodology
 *               - setting
 *             properties:
 *               contract_id:
 *                 type: string
 *                 description: Reference to the parent contract (must exist)
 *                 example: "contract-123"
 *               code:
 *                 type: string
 *                 description: Medical billing code
 *                 example: "99213"
 *               code_type:
 *                 type: string
 *                 enum: [CPT, HCPCS, ICD, DRG, MS-DRG, R-DRG, S-DRG, APS-DRG, AP-DRG, APR-DRG, APC, NDC, EAPG, RC, CDT, HIPPS, LOCAL, REVCODE]
 *                 description: Type of billing code
 *                 example: "CPT"
 *               description:
 *                 type: string
 *                 minLength: 1
 *                 description: Plain-language description of the item or service
 *                 example: "Office visit, established patient"
 *               payer_id:
 *                 type: string
 *                 nullable: true
 *                 description: Identifier for the payer
 *               plan_type:
 *                 type: string
 *                 enum: [PPO, HMO, EPO, POS]
 *                 description: Type of insurance plan
 *                 example: "PPO"
 *               methodology:
 *                 type: string
 *                 enum: [case rate, fee schedule, percent of total billed charges, per diem, other]
 *                 description: Contracting methodology
 *                 example: "fee schedule"
 *               setting:
 *                 type: string
 *                 enum: [inpatient, outpatient, both]
 *                 description: Care setting
 *                 example: "outpatient"
 *               standard_charge_dollar:
 *                 type: number
 *                 nullable: true
 *                 description: Payer-specific standard charge amount in dollars
 *                 example: 150.00
 *               standard_charge_percentage:
 *                 type: number
 *                 nullable: true
 *                 description: Percentage-based standard charge
 *               standard_charge_algorithm:
 *                 type: string
 *                 nullable: true
 *                 description: Algorithm used to derive the charge
 *               gross_charge:
 *                 type: number
 *                 nullable: true
 *                 description: Gross charge amount
 *               discounted_cash:
 *                 type: number
 *                 nullable: true
 *                 description: Discounted cash price
 *               minimum_charge:
 *                 type: number
 *                 nullable: true
 *                 description: Minimum negotiated charge
 *               maximum_charge:
 *                 type: number
 *                 nullable: true
 *                 description: Maximum negotiated charge
 *               estimated_amount:
 *                 type: number
 *                 nullable: true
 *                 description: Estimated amount
 *               drug_unit_of_measurement:
 *                 type: string
 *                 nullable: true
 *                 description: Drug unit of measurement
 *               drug_type_of_measurement:
 *                 type: string
 *                 nullable: true
 *                 enum: [GR, ML, ME, UN, F2, GM, EA]
 *                 description: Drug type of measurement
 *               additional_generic_notes:
 *                 type: string
 *                 nullable: true
 *                 description: Additional generic notes
 *               additional_payer_notes:
 *                 type: string
 *                 nullable: true
 *                 description: Additional payer-specific notes
 *               modifiers:
 *                 type: string
 *                 nullable: true
 *                 description: Modifier codes applied to this line
 *     responses:
 *       200:
 *         description: Standard charge created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Auto-generated unique identifier for the charge
 *                 contract_id:
 *                   type: string
 *                 code:
 *                   type: string
 *                 code_type:
 *                   type: string
 *                 description:
 *                   type: string
 *       404:
 *         description: Referenced contract not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post(
  '/charges',
  withValidators({
    method: 'post',
    path: '/true-pay/charges',
    summary: 'Create a new standard charge',
    body: {
      schema: ContractDomain.validators.ContractStandardChargePostRequestSchema,
      description: 'Standard charge data to create'
    },
    response: {
      description: 'Created standard charge',
      schema: ContractDomain.validators.ContractStandardChargeSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully created standard charge',
      onError: 'Failed to create standard charge'
    }
  })(async ({ body, locals, userContext, send }) => {
    const result =
      await locals.environment.contractsController.createStandardCharge(
        body,
        userContext
      )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/charges/{chargeId}:
 *   put:
 *     summary: Update a standard charge
 *     description: Updates an existing standard charge with partial data. Validates that the charge exists and any updated contract_id references an existing contract. Note that 'id' and 'contract_id' cannot be changed.
 *     tags:
 *       - TruePay - Standard Charges
 *     parameters:
 *       - in: path
 *         name: chargeId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the charge to update
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               code:
 *                 type: string
 *                 description: Medical billing code
 *               code_type:
 *                 type: string
 *                 enum: [CPT, HCPCS, ICD, DRG, MS-DRG, R-DRG, S-DRG, APS-DRG, AP-DRG, APR-DRG, APC, NDC, EAPG, RC, CDT, HIPPS, LOCAL, REVCODE]
 *                 description: Type of billing code
 *               description:
 *                 type: string
 *                 minLength: 1
 *                 description: Plain-language description of the item or service
 *               payer_id:
 *                 type: string
 *                 nullable: true
 *                 description: Identifier for the payer
 *               plan_type:
 *                 type: string
 *                 enum: [PPO, HMO, EPO, POS]
 *                 description: Type of insurance plan
 *               methodology:
 *                 type: string
 *                 enum: [case rate, fee schedule, percent of total billed charges, per diem, other]
 *                 description: Contracting methodology
 *               setting:
 *                 type: string
 *                 enum: [inpatient, outpatient, both]
 *                 description: Care setting
 *               standard_charge_dollar:
 *                 type: number
 *                 nullable: true
 *                 description: Payer-specific standard charge amount in dollars
 *               standard_charge_percentage:
 *                 type: number
 *                 nullable: true
 *                 description: Percentage-based standard charge
 *               standard_charge_algorithm:
 *                 type: string
 *                 nullable: true
 *                 description: Algorithm used to derive the charge
 *               gross_charge:
 *                 type: number
 *                 nullable: true
 *                 description: Gross charge amount
 *               discounted_cash:
 *                 type: number
 *                 nullable: true
 *                 description: Discounted cash price
 *               minimum_charge:
 *                 type: number
 *                 nullable: true
 *                 description: Minimum negotiated charge
 *               maximum_charge:
 *                 type: number
 *                 nullable: true
 *                 description: Maximum negotiated charge
 *               estimated_amount:
 *                 type: number
 *                 nullable: true
 *                 description: Estimated amount
 *               drug_unit_of_measurement:
 *                 type: string
 *                 nullable: true
 *                 description: Drug unit of measurement
 *               drug_type_of_measurement:
 *                 type: string
 *                 nullable: true
 *                 enum: [GR, ML, ME, UN, F2, GM, EA]
 *                 description: Drug type of measurement
 *               additional_generic_notes:
 *                 type: string
 *                 nullable: true
 *                 description: Additional generic notes
 *               additional_payer_notes:
 *                 type: string
 *                 nullable: true
 *                 description: Additional payer-specific notes
 *               modifiers:
 *                 type: string
 *                 nullable: true
 *                 description: Modifier codes applied to this line
 *     responses:
 *       200:
 *         description: Standard charge updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 contract_id:
 *                   type: string
 *                 code:
 *                   type: string
 *                 code_type:
 *                   type: string
 *                 description:
 *                   type: string
 *       404:
 *         description: Standard charge or referenced contract not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.put(
  '/charges/:chargeId',
  withValidators({
    method: 'put',
    path: '/true-pay/charges/:chargeId',
    summary: 'Update a standard charge',
    params: {
      schema: ContractDomain.validators.ContractStandardChargeParamsSchema,
      description: 'Path parameters'
    },
    body: {
      schema: ContractDomain.validators.ContractStandardChargePutRequestSchema,
      description: 'Standard charge fields to update (partial)'
    },
    response: {
      description: 'Updated standard charge',
      schema: ContractDomain.validators.ContractStandardChargeSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated standard charge',
      onError: 'Failed to update standard charge'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const result =
      await locals.environment.contractsController.updateStandardCharge(
        params.chargeId,
        body,
        userContext
      )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/charges/{chargeId}:
 *   delete:
 *     summary: Delete a standard charge
 *     description: Deletes an existing standard charge by ID. Validates that the charge exists before deletion.
 *     tags:
 *       - TruePay - Standard Charges
 *     parameters:
 *       - in: path
 *         name: chargeId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the charge to delete
 *     responses:
 *       200:
 *         description: Standard charge deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - message
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Standard charge abc-123 deleted successfully"
 *       404:
 *         description: Standard charge not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.delete(
  '/charges/:chargeId',
  withValidators({
    method: 'delete',
    path: '/true-pay/charges/:chargeId',
    summary: 'Delete a standard charge',
    params: {
      schema: ContractDomain.validators.ContractStandardChargeParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Delete confirmation',
      schema:
        ContractDomain.validators.ContractStandardChargeDeleteResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted standard charge',
      onError: 'Failed to delete standard charge'
    }
  })(async ({ params, locals, userContext, send }) => {
    const result =
      await locals.environment.contractsController.deleteStandardCharge(
        params.chargeId,
        userContext
      )

    send(result)
  })
)

router.get(
  '/payers',
  withValidators({
    method: 'get',
    path: '/true-pay/payers',
    summary: 'List all contract payers',
    query: {
      schema: ContractDomain.validators.PayersGetListParamsSchema,
      description: 'Query parameters for retrieving contract payers'
    },
    response: {
      description: 'List of payers',
      schema: ContractDomain.validators.PayersGetResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contracts payers list',
      onError: 'Failed to retrieve contracts payers list'
    }
  })(async ({ send, query, locals, userContext }) => {
    const payers = await locals.environment.contractsController.getPayers(
      query,
      userContext
    )

    send(payers)
  })
)

/**
 * @swagger
 * /true-pay/contracts/{contractId}:
 *   delete:
 *     summary: Delete a contract and all its associated data
 *     description: Deletes a contract along with all its modifiers, standard charges, and provisions. Uses a child-first deletion strategy with retry logic for data consistency.
 *     tags:
 *       - TruePay - Contracts
 *     parameters:
 *       - in: path
 *         name: contractId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the contract to delete
 *     responses:
 *       200:
 *         description: Contract and associated data deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 deleted:
 *                   type: integer
 *                   description: Total number of documents deleted (contract + children)
 *                   example: 125
 *                 errors:
 *                   type: array
 *                   description: Any errors encountered during deletion
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                       error:
 *                         type: string
 *                       message:
 *                         type: string
 *       404:
 *         description: Contract not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.delete(
  '/contracts/:contractId',
  withValidators({
    method: 'delete',
    path: '/true-pay/contracts/:contractId',
    summary: 'Delete a contract and all its associated data',
    params: {
      schema: ContractDomain.validators.ContractDetailsGetParamsSchema,
      description: 'Parameters for deleting a contract by ID'
    },
    response: {
      description: 'Contract deletion result with counts and errors',
      schema: ContractDomain.validators.ContractDeleteResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted contract and associated data',
      onError: 'Failed to delete contract'
    }
  })(async ({ send, params, locals, userContext }) => {
    const result = await locals.environment.contractsController.deleteContract(
      params,
      userContext
    )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/contracts/{contractId}/{status}:
 *   put:
 *     summary: Update contract status
 *     description: Updates a contract's status. Use 'publish' to set status to 'active', or 'deactivate' to set status to 'inactive'.
 *     tags:
 *       - TruePay - Contracts
 *     parameters:
 *       - in: path
 *         name: contractId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the contract
 *       - in: path
 *         name: status
 *         required: true
 *         schema:
 *           type: string
 *           enum: [publish, deactivate]
 *         description: Action to perform - 'publish' sets status to 'active', 'deactivate' sets status to 'inactive'
 *     responses:
 *       200:
 *         description: Contract status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 contract_name:
 *                   type: string
 *                 payer_id:
 *                   type: string
 *                 status:
 *                   type: string
 *                   enum: [active, inactive]
 *                   description: Updated status
 *                 effective_date_start:
 *                   type: string
 *                   format: date-time
 *                 effective_date_end:
 *                   type: string
 *                   format: date-time
 *       404:
 *         description: Contract not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.put(
  '/contracts/:contractId/:status',
  withValidators({
    method: 'put',
    path: '/true-pay/contracts/:contractId/:status',
    summary:
      'Update contract status (publish to active, deactivate to inactive)',
    params: {
      schema: ContractDomain.validators.ContractsStatusParamsSchema,
      description: 'Parameters for updating contract status'
    },
    response: {
      description: 'Updated contract',
      schema: ContractDomain.validators.ContractSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract status',
      onError: 'Failed to update contract status'
    }
  })(async ({ send, params, locals, userContext }) => {
    const contract =
      await locals.environment.contractsController.updateContractStatus(
        params,
        userContext
      )

    send(contract)
  })
)

export { router as truePayRouter }
