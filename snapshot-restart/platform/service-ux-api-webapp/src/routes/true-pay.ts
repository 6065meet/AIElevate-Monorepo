import { Router } from 'express'
import {
  getExceptionMessage,
  NotFoundError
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
 * /true-pay/contracts/template:
 *   get:
 *     summary: Get contract template CSV
 *     description: Returns a CSV template with header row for creating standard charges. The header row is auto-generated from the ContractStandardChargePostRequestSchema to ensure it stays in sync with schema changes.
 *     tags:
 *       - TruePay - Contracts
 *     responses:
 *       200:
 *         description: CSV template retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 template:
 *                   type: string
 *                   description: CSV template string with comma-separated header row containing all standard charge field names (excludes auto-generated fields like id and contract_id)
 *                   example: "code,code_type,description,payer_id,plan_type,methodology,setting,standard_charge_dollar,..."
 */
router.get(
  '/contracts/template',
  withValidators({
    method: 'get',
    path: '/true-pay/contracts/template',
    summary: 'Get contract template',
    response: {
      description: 'Contract template text',
      schema: ContractDomain.validators.ContractTemplateGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract template',
      onError: 'Failed to retrieve contract template'
    }
  })(async ({ send }) => {
    // Auto-generate CSV template header from schema to stay in sync
    // Excludes 'id' and 'contract_id' as these are auto-generated/context-specific
    const schema =
      ContractDomain.validators.ContractStandardChargePostRequestSchema
    const fields = Object.keys(schema.shape).filter(
      key => key !== 'id' && key !== 'contract_id'
    )
    const csvTemplate = fields.join(',')

    const template = {
      template: csvTemplate
    }

    send(template)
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

/**
 * @swagger
 * /true-pay/contracts/{contractId}/modifiers:
 *   get:
 *     summary: List all modifiers of a contract
 *     description: Retrieves a paginated list of all modifiers for a specific contract with filtering and sorting capabilities
 *     tags:
 *       - TruePay - Modifiers
 *     parameters:
 *       - in: path
 *         name: contractId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the contract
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
 *           enum: [id, contract_id, modifier_code, modifier_description, license_number, payer_id, plan_type]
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
 *         description: List of modifiers retrieved successfully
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
 *                       modifier_code:
 *                         type: string
 *                       modifier_description:
 *                         type: string
 *                       license_number:
 *                         type: string
 *                       payer_id:
 *                         type: string
 *                       plan_type:
 *                         type: string
 *                         enum: [PPO, HMO, EPO, POS]
 *                       payer_modifier_description:
 *                         type: string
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

/**
 * @swagger
 * /true-pay/contracts/{contractId}/provisions:
 *   get:
 *     summary: List all provisions of a contract
 *     description: Retrieves a paginated list of all provisions for a specific contract with filtering and sorting capabilities
 *     tags:
 *       - TruePay - Provisions
 *     parameters:
 *       - in: path
 *         name: contractId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the contract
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
 *           enum: [id, contract_id, payer_id, plan_type, description]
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
 *         description: List of provisions retrieved successfully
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
 *                       payer_id:
 *                         type: string
 *                       plan_type:
 *                         type: string
 *                         enum: [PPO, HMO, EPO, POS]
 *                       description:
 *                         type: string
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

/**
 * @swagger
 * /true-pay/provisions/{provisionId}:
 *   get:
 *     summary: Get a single provision by ID
 *     description: Retrieves detailed information for a specific provision
 *     tags:
 *       - TruePay - Provisions
 *     parameters:
 *       - in: path
 *         name: provisionId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the provision
 *     responses:
 *       200:
 *         description: Provision retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Unique identifier for the provision
 *                 contract_id:
 *                   type: string
 *                   description: Reference to the parent contract
 *                 payer_id:
 *                   type: string
 *                   description: Payer identifier
 *                 plan_type:
 *                   type: string
 *                   enum: [PPO, HMO, EPO, POS]
 *                   description: Plan type
 *                 description:
 *                   type: string
 *                   description: Provision description
 *       404:
 *         description: Provision not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/provisions/:provisionId',
  withValidators({
    method: 'get',
    path: '/true-pay/provisions/:provisionId',
    summary: 'Get a single provision by ID',
    params: {
      schema: ContractDomain.validators.ContractProvisionParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Provision details',
      schema: ContractDomain.validators.ContractProvisionSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved provision',
      onError: 'Failed to retrieve provision'
    }
  })(async ({ params, locals, userContext, send }) => {
    const provision =
      await locals.environment.contractsController.getOneProvision(
        params.provisionId,
        userContext
      )

    send(provision)
  })
)

/**
 * @swagger
 * /true-pay/provisions:
 *   post:
 *     summary: Create a new provision
 *     description: Creates a new provision with automatic ID generation. Validates that the referenced contract and payer exist.
 *     tags:
 *       - TruePay - Provisions
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - contract_id
 *               - payer_id
 *               - plan_type
 *               - description
 *             properties:
 *               contract_id:
 *                 type: string
 *                 description: Reference to the parent contract (must exist)
 *                 example: "contract-123"
 *               payer_id:
 *                 type: string
 *                 description: Payer identifier (must exist)
 *                 example: "payer-456"
 *               plan_type:
 *                 type: string
 *                 enum: [PPO, HMO, EPO, POS]
 *                 description: Plan type for this provision
 *                 example: "PPO"
 *               description:
 *                 type: string
 *                 description: Provision description
 *                 example: "Pre-authorization required for specialist visits"
 *     responses:
 *       200:
 *         description: Provision created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Auto-generated unique identifier for the provision
 *                 contract_id:
 *                   type: string
 *                 payer_id:
 *                   type: string
 *                 plan_type:
 *                   type: string
 *                   enum: [PPO, HMO, EPO, POS]
 *                 description:
 *                   type: string
 *       404:
 *         description: Referenced contract or payer not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post(
  '/provisions',
  withValidators({
    method: 'post',
    path: '/true-pay/provisions',
    summary: 'Create a new provision',
    body: {
      schema: ContractDomain.validators.ContractProvisionPostRequestSchema,
      description: 'Provision data to create'
    },
    response: {
      description: 'Created provision',
      schema: ContractDomain.validators.ContractProvisionSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully created provision',
      onError: 'Failed to create provision'
    }
  })(async ({ body, locals, userContext, send }) => {
    const result = await locals.environment.contractsController.createProvision(
      body,
      userContext
    )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/provisions/{provisionId}:
 *   put:
 *     summary: Update a provision
 *     description: Updates an existing provision with partial data. Validates that the provision exists and any updated contract_id or payer_id reference existing entities. Note that 'id' cannot be changed.
 *     tags:
 *       - TruePay - Provisions
 *     parameters:
 *       - in: path
 *         name: provisionId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the provision to update
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               contract_id:
 *                 type: string
 *                 description: Reference to the parent contract (must exist if provided)
 *               payer_id:
 *                 type: string
 *                 description: Payer identifier (must exist if provided)
 *               plan_type:
 *                 type: string
 *                 enum: [PPO, HMO, EPO, POS]
 *                 description: Plan type for this provision
 *               description:
 *                 type: string
 *                 description: Provision description
 *     responses:
 *       200:
 *         description: Provision updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 contract_id:
 *                   type: string
 *                 payer_id:
 *                   type: string
 *                 plan_type:
 *                   type: string
 *                   enum: [PPO, HMO, EPO, POS]
 *                 description:
 *                   type: string
 *       404:
 *         description: Provision, contract, or payer not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.put(
  '/provisions/:provisionId',
  withValidators({
    method: 'put',
    path: '/true-pay/provisions/:provisionId',
    summary: 'Update a provision',
    params: {
      schema: ContractDomain.validators.ContractProvisionParamsSchema,
      description: 'Path parameters'
    },
    body: {
      schema: ContractDomain.validators.ContractProvisionPutRequestSchema,
      description: 'Provision fields to update'
    },
    response: {
      description: 'Updated provision',
      schema: ContractDomain.validators.ContractProvisionSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated provision',
      onError: 'Failed to update provision'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const result = await locals.environment.contractsController.updateProvision(
      params.provisionId,
      body,
      userContext
    )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/provisions/{provisionId}:
 *   delete:
 *     summary: Delete a provision
 *     description: Deletes an existing provision by ID. Validates that the provision exists before deletion.
 *     tags:
 *       - TruePay - Provisions
 *     parameters:
 *       - in: path
 *         name: provisionId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the provision to delete
 *     responses:
 *       200:
 *         description: Provision deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Provision abc-123 deleted successfully"
 *       404:
 *         description: Provision not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.delete(
  '/provisions/:provisionId',
  withValidators({
    method: 'delete',
    path: '/true-pay/provisions/:provisionId',
    summary: 'Delete a provision',
    params: {
      schema: ContractDomain.validators.ContractProvisionParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Delete confirmation',
      schema: ContractDomain.validators.ContractProvisionDeleteResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted provision',
      onError: 'Failed to delete provision'
    }
  })(async ({ params, locals, userContext, send }) => {
    const result = await locals.environment.contractsController.deleteProvision(
      params.provisionId,
      userContext
    )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/modifiers/{modifierId}:
 *   get:
 *     summary: Get a single modifier by ID
 *     description: Retrieves detailed information for a specific modifier
 *     tags:
 *       - TruePay - Modifiers
 *     parameters:
 *       - in: path
 *         name: modifierId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the modifier
 *     responses:
 *       200:
 *         description: Modifier retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Unique identifier for the modifier
 *                 contract_id:
 *                   type: string
 *                   description: Reference to the parent contract
 *                 modifier_code:
 *                   type: string
 *                   description: CMS modifier code (e.g., '50', '62', '50|62')
 *                 modifier_description:
 *                   type: string
 *                   description: Base description of the modifier combination
 *                 license_number:
 *                   type: string
 *                   description: Optional license number associated with the modifier
 *                 payer_id:
 *                   type: string
 *                   description: Payer identifier
 *                 plan_type:
 *                   type: string
 *                   enum: [PPO, HMO, EPO, POS]
 *                   description: Plan type
 *                 payer_modifier_description:
 *                   type: string
 *                   description: Payer-specific descriptive text for the modifier
 *       404:
 *         description: Modifier not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/modifiers/:modifierId',
  withValidators({
    method: 'get',
    path: '/true-pay/modifiers/:modifierId',
    summary: 'Get a single modifier by ID',
    params: {
      schema: ContractDomain.validators.ContractModifierParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Modifier details',
      schema: ContractDomain.validators.ContractModifierSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved modifier',
      onError: 'Failed to retrieve modifier'
    }
  })(async ({ params, locals, userContext, send }) => {
    const modifier =
      await locals.environment.contractsController.getOneModifier(
        params.modifierId,
        userContext
      )

    send(modifier)
  })
)

/**
 * @swagger
 * /true-pay/modifiers:
 *   post:
 *     summary: Create a new modifier
 *     description: Creates a new modifier with automatic ID generation. Validates that the referenced contract and payer exist.
 *     tags:
 *       - TruePay - Modifiers
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - contract_id
 *               - modifier_code
 *               - modifier_description
 *               - payer_id
 *               - plan_type
 *             properties:
 *               contract_id:
 *                 type: string
 *                 description: Reference to the parent contract (must exist)
 *                 example: "contract-123"
 *               modifier_code:
 *                 type: string
 *                 description: CMS modifier code (e.g., '50', '62', '50|62')
 *                 example: "50"
 *               modifier_description:
 *                 type: string
 *                 description: Base description of the modifier combination
 *                 example: "Bilateral procedure"
 *               license_number:
 *                 type: string
 *                 description: Optional license number associated with the modifier
 *                 example: "LIC123456"
 *               payer_id:
 *                 type: string
 *                 description: Payer identifier (must exist)
 *                 example: "payer-456"
 *               plan_type:
 *                 type: string
 *                 enum: [PPO, HMO, EPO, POS]
 *                 description: Plan type for this modifier
 *                 example: "PPO"
 *               payer_modifier_description:
 *                 type: string
 *                 description: Payer-specific descriptive text for the modifier
 *                 example: "Bilateral procedure - reduced payment"
 *     responses:
 *       200:
 *         description: Modifier created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Auto-generated unique identifier for the modifier
 *                 contract_id:
 *                   type: string
 *                 modifier_code:
 *                   type: string
 *                 modifier_description:
 *                   type: string
 *                 payer_id:
 *                   type: string
 *                 plan_type:
 *                   type: string
 *                   enum: [PPO, HMO, EPO, POS]
 *       404:
 *         description: Referenced contract or payer not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.post(
  '/modifiers',
  withValidators({
    method: 'post',
    path: '/true-pay/modifiers',
    summary: 'Create a new modifier',
    body: {
      schema: ContractDomain.validators.ContractModifierPostRequestSchema,
      description: 'Modifier data to create'
    },
    response: {
      description: 'Created modifier',
      schema: ContractDomain.validators.ContractModifierSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully created modifier',
      onError: 'Failed to create modifier'
    }
  })(async ({ body, locals, userContext, send }) => {
    const result = await locals.environment.contractsController.createModifier(
      body,
      userContext
    )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/modifiers/{modifierId}:
 *   put:
 *     summary: Update a modifier
 *     description: Updates an existing modifier with partial data. Validates that the modifier exists and any updated contract_id or payer_id reference existing entities. Note that 'id' cannot be changed.
 *     tags:
 *       - TruePay - Modifiers
 *     parameters:
 *       - in: path
 *         name: modifierId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the modifier to update
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               contract_id:
 *                 type: string
 *                 description: Reference to the parent contract (must exist if provided)
 *               modifier_code:
 *                 type: string
 *                 description: CMS modifier code (e.g., '50', '62', '50|62')
 *               modifier_description:
 *                 type: string
 *                 description: Base description of the modifier combination
 *               license_number:
 *                 type: string
 *                 description: Optional license number associated with the modifier
 *               payer_id:
 *                 type: string
 *                 description: Payer identifier (must exist if provided)
 *               plan_type:
 *                 type: string
 *                 enum: [PPO, HMO, EPO, POS]
 *                 description: Plan type for this modifier
 *               payer_modifier_description:
 *                 type: string
 *                 description: Payer-specific descriptive text for the modifier
 *     responses:
 *       200:
 *         description: Modifier updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 contract_id:
 *                   type: string
 *                 modifier_code:
 *                   type: string
 *                 modifier_description:
 *                   type: string
 *                 payer_id:
 *                   type: string
 *                 plan_type:
 *                   type: string
 *                   enum: [PPO, HMO, EPO, POS]
 *       404:
 *         description: Modifier, contract, or payer not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.put(
  '/modifiers/:modifierId',
  withValidators({
    method: 'put',
    path: '/true-pay/modifiers/:modifierId',
    summary: 'Update a modifier',
    params: {
      schema: ContractDomain.validators.ContractModifierParamsSchema,
      description: 'Path parameters'
    },
    body: {
      schema: ContractDomain.validators.ContractModifierPutRequestSchema,
      description: 'Modifier fields to update'
    },
    response: {
      description: 'Updated modifier',
      schema: ContractDomain.validators.ContractModifierSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated modifier',
      onError: 'Failed to update modifier'
    }
  })(async ({ params, body, locals, userContext, send }) => {
    const result = await locals.environment.contractsController.updateModifier(
      params.modifierId,
      body,
      userContext
    )

    send(result)
  })
)

/**
 * @swagger
 * /true-pay/modifiers/{modifierId}:
 *   delete:
 *     summary: Delete a modifier
 *     description: Deletes an existing modifier by ID. Validates that the modifier exists before deletion.
 *     tags:
 *       - TruePay - Modifiers
 *     parameters:
 *       - in: path
 *         name: modifierId
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the modifier to delete
 *     responses:
 *       200:
 *         description: Modifier deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Modifier abc-123 deleted successfully"
 *       404:
 *         description: Modifier not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.delete(
  '/modifiers/:modifierId',
  withValidators({
    method: 'delete',
    path: '/true-pay/modifiers/:modifierId',
    summary: 'Delete a modifier',
    params: {
      schema: ContractDomain.validators.ContractModifierParamsSchema,
      description: 'Path parameters'
    },
    response: {
      description: 'Delete confirmation',
      schema: ContractDomain.validators.ContractModifierDeleteResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted modifier',
      onError: 'Failed to delete modifier'
    }
  })(async ({ params, locals, userContext, send }) => {
    const result = await locals.environment.contractsController.deleteModifier(
      params.modifierId,
      userContext
    )

    send(result)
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
  })(
    async ({ req, params, sendValidationError, send, locals, userContext }) => {
      // Get content-length from headers to know total size
      const contentLength = req.headers['content-length']
      const totalBytes = contentLength ? parseInt(contentLength, 10) : 0

      if (!totalBytes) {
        sendValidationError({
          error: 'Content-Length header is required'
        })
        return
      }

      const contentType = req.headers['content-type']

      // Verify content type is multipart/form-data
      if (!contentType?.includes('multipart/form-data')) {
        sendValidationError({
          error:
            'Invalid content type. Expected multipart/form-data for file upload'
        })
        return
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
    }
  )
)

// SSE endpoint for real-time upload progress tracking
// Client opens this connection before starting the upload
router.get('/contracts/:contractId/upload/progress', async (req, res) => {
  const contractId = req.params.contractId

  try {
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no') // Disable nginx buffering

    // Send initial connection event
    res.write(`data: ${JSON.stringify({ type: 'connected', contractId })}\n\n`)

    let lastProgress: Awaited<
      ReturnType<typeof res.locals.environment.contractsController.readProgress>
    > = null
    let consecutiveErrors = 0
    const MAX_CONSECUTIVE_ERRORS = 10 // ~3 seconds of failures (300ms * 10)

    // Poll progress file for updates
    const progressInterval = setInterval(async () => {
      try {
        const progress =
          await res.locals.environment.contractsController.readProgress(
            contractId
          )

        // Reset error counter on successful read
        consecutiveErrors = 0

        if (!progress) {
          // Progress file doesn't exist yet or was deleted (upload complete)
          if (lastProgress?.status === 'uploaded') {
            // Upload completed and file was cleaned up
            clearInterval(progressInterval)
            res.end()
          }
          return
        }

        // Only send update if progress changed
        if (JSON.stringify(progress) !== JSON.stringify(lastProgress)) {
          lastProgress = progress

          if (progress.status === 'uploading') {
            res.write(`data: ${JSON.stringify(progress)}\n\n`)
          } else if (progress.status === 'uploaded') {
            // Send final uploaded status
            res.write(
              `data: ${JSON.stringify({
                fileId: progress.fileId,
                size: progress.receivedBytes,
                status: 'uploaded' as const,
                uploadedAt: progress.uploadedAt
              })}\n\n`
            )

            // End connection after final status
            clearInterval(progressInterval)
            res.end()
          } else if (progress.status === 'error') {
            // Send error status
            res.write(
              `data: ${JSON.stringify({
                fileId: progress.fileId,
                status: 'error' as const,
                error: progress.error
              })}\n\n`
            )

            clearInterval(progressInterval)
            res.end()
          }
        }
      } catch (error) {
        consecutiveErrors++

        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          // Too many failures - notify client and stop polling
          res.write(
            `data: ${JSON.stringify({
              contractId,
              status: 'error' as const,
              error: 'Failed to read upload progress after multiple attempts'
            })}\n\n`
          )

          clearInterval(progressInterval)
          res.end()
        }
        // Otherwise continue polling silently for transient errors
      }
    }, 300) // Poll every 300ms

    // Cleanup on client disconnect
    req.on('close', () => {
      clearInterval(progressInterval)
      res.end()
    })
  } catch (error) {
    res.status(500).json({
      error: 'Failed to initialize progress tracking',
      message: getExceptionMessage(error)
    })
  }
})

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

/**
 * @swagger
 * /true-pay/payers:
 *   get:
 *     summary: List all contract payers
 *     description: Retrieves a paginated list of all payers associated with contracts, with filtering and sorting capabilities
 *     tags:
 *       - TruePay - Payers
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
 *         description: List of payers retrieved successfully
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
 *                       payer_id:
 *                         type: string
 *                         description: Unique identifier for the payer
 *                       payer_name:
 *                         type: string
 *                         description: Name of the payer organization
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
 * /true-pay/payers/{id}:
 *   get:
 *     summary: Get a single payer by ID
 *     description: Retrieves a single payer by its unique identifier
 *     tags:
 *       - TruePay - Payers
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The unique identifier of the payer
 *     responses:
 *       200:
 *         description: Payer retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 payer_name:
 *                   type: string
 *                 external_payer_id:
 *                   type: string
 *       404:
 *         description: Payer not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get(
  '/payers/:id',
  withValidators({
    method: 'get',
    path: '/true-pay/payers/:id',
    summary: 'Get a single payer by ID',
    params: {
      schema: ContractDomain.validators.PayerGetParamsSchema,
      description: 'Parameters for retrieving a payer by ID'
    },
    response: {
      description: 'Payer',
      schema: ContractDomain.validators.PayerGetResponseSchema,
      parsingStrategy: 'filter'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved payer',
      onError: 'Failed to retrieve payer'
    }
  })(async ({ send, params, locals, userContext, sendNotFoundError }) => {
    const payer = await locals.environment.contractsController.getOnePayer(
      params,
      userContext
    )

    send(payer)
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
 *     description: Updates a contract's status. Use 'publish' to set status to 'active', 'deactivate' to set status to 'inactive', or 'draft' to set status to 'draft'.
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
 *           enum: [publish, deactivate, draft]
 *         description: Action to perform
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
 *                   enum: [active, inactive, draft]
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
    summary: 'Update contract status',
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
