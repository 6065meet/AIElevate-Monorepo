import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { filterInvalids } from '@/library-common-resources/validators/utils/filterInvalids'
import type { DebugLogger } from '@/src/libs/logger'
import { Endpoint, getApiUrl } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

const USER_ACCOUNTS_PAGE_SIZE = 1000
const USER_ACCOUNTS_MAX_PAGES = 100

/**
 * REST API service layer for handling all backend communication
 * Provides typed methods for authentication, user management, organization data,
 * and PDF generation with proper request/response validation
 */
export default class RestService extends RestServiceBase {
  /**
   * Retrieves available login methods for authentication
   */
  async getLoginMethods(
    request: LoginDomain.LoginMethodsGetRequest
  ): Promise<LoginDomain.LoginMethodsGetResponse> {
    return await this._getJSON(Endpoint.LOGIN_METHODS)
  }

  /**
   * Fetches dashboard overview data with metrics and summaries
   */
  async getDashboardOverview(
    request: DashboardDomain.DashboardOverviewGetRequest
  ): Promise<DashboardDomain.DashboardOverviewGetResponse> {
    const response = await this._getJSON(Endpoint.DASHBOARD_OVERVIEW, request)
    return response
  }

  /**
   * Gets the current user's profile information
   */
  async getUserProfile(
    request: UserDomain.UserProfileGetRequest
  ): Promise<UserDomain.UserProfileGetResponse | null> {
    try {
      return await this._getJSON(Endpoint.USERS_PROFILE, request)
    } catch (error) {
      console.error(
        'Error fetching user profile, is the user authenticated?',
        error
      )
    }

    return null
  }

  /**
   * Retrieves a list of organizations with validation
   */
  async getOrganizationList(): Promise<OrganizationDomain.OrganizationsSummaryGetResponse> {
    const allOrganizations: OrganizationDomain.OrganizationsSummaryGetResponse =
      []
    let page = 1
    const pageSize = 1000
    let hasMore = true

    while (hasMore) {
      const queryParams = new URLSearchParams({
        type: 'offset',
        page: String(page),
        size: String(pageSize)
      })

      const response = await this.getOrganizationListWithListParams(queryParams)
      allOrganizations.push(...response.data)

      const pagination = response.metadata.pagination
      hasMore = pagination?.type === 'offset' ? pagination.hasMore : false
      page += 1
    }

    return allOrganizations
  }

  /**
   * Retrieves organizations list using ListParams response shape.
   */
  async getOrganizationListWithListParams(
    queryParams?: URLSearchParams
  ): Promise<OrganizationDomain.OrganizationsAllResponse> {
    const endpoint = Endpoint.ORGANIZATION_LIST

    return await this._getJSON(
      endpoint,
      undefined,
      undefined,
      queryParams
    ).then(response => {
      const parsedResponse =
        OrganizationDomain.validators.OrganizationsAllResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            OrganizationDomain.validators.OrganizationsAllResponseSchema,
            parsedResponse,
            null,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Retrieves a single organization by ID
   * Fetches the full list and filters client-side
   */
  async getOrganization(
    organizationId: string
  ): Promise<OrganizationDomain.OrganizationSummaryGetResponse> {
    const organizations = await this.getOrganizationList()

    const organization = organizations.find(org => org.id === organizationId)

    if (!organization) {
      throw new Error(`Organization with id ${organizationId} not found`)
    }

    return organization
  }

  /**
   * Checks the status of an organization
   */
  async getOrganizationStatusCheck(
    request: OrganizationDomain.OrganizationStatusCheckRequest
  ): Promise<OrganizationDomain.OrganizationStatusCheckResponse> {
    const endpoint = Endpoint.ORGANIZATION_STATUS_CHECK
    const parsedRequest =
      OrganizationDomain.validators.OrganizationStatusCheckRequestSchema.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          OrganizationDomain.validators.OrganizationStatusCheckRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._getJSON(endpoint, parsedRequest.data).then(response => {
      const parsedResponse =
        OrganizationDomain.validators.OrganizationStatusCheckResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            OrganizationDomain.validators.OrganizationStatusCheckResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Fetches EHR vendor data and configurations
   */
  async getEhrVendorData(
    request: EHRVendorDomain.EHRVendorsListGetRequest
  ): Promise<EHRVendorDomain.EHRVendorsListGetResponse> {
    const endpoint = Endpoint.EHR_VENDORS
    const parsedRequest =
      EHRVendorDomain.validators.EHRVendorsListGetRequestSchema.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          EHRVendorDomain.validators.EHRVendorsListGetRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._getJSON(endpoint, parsedRequest.data).then(response => {
      const parsedResponse =
        EHRVendorDomain.validators.EHRVendorsListGetResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            EHRVendorDomain.validators.EHRVendorsListGetResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Retrieves EHR connection details
   */
  async getEhrConnection(
    request: ConnectionDomain.ConnectionGetOneRequest
  ): Promise<ConnectionDomain.ConnectionGetResponse> {
    const endpoint = Endpoint.EHR_CONNECTION
    const parsedRequest =
      ConnectionDomain.validators.ConnectionGetOneRequestSchema.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          ConnectionDomain.validators.ConnectionGetOneRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._getJSON(endpoint, {
      connectionId: parsedRequest.data.connectionId
    }).then(response => {
      const parsedResponse =
        ConnectionDomain.validators.ConnectionGetResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            ConnectionDomain.validators.ConnectionGetResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Tests a connection configuration
   */
  async postTestConnection(
    request: ConnectionDomain.ConnectionTestRequest
  ): Promise<ConnectionDomain.ConnectionTestResponse> {
    const endpoint = Endpoint.TEST_CONNECTION
    const parsedRequest =
      ConnectionDomain.validators.ConnectionTestRequestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          ConnectionDomain.validators.ConnectionTestRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._postJSON(endpoint, parsedRequest.data).then(response => {
      const parsedResponse =
        ConnectionDomain.validators.ConnectionTestResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            ConnectionDomain.validators.ConnectionTestResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Tests organization-specific connection
   */
  async getOrganizationTestConnection(
    request: OrganizationDomain.OrganizationTestConnectionRequest
  ): Promise<OrganizationDomain.OrganizationTestConnectionResponse> {
    const endpoint = Endpoint.ORGANIZATION_TEST_CONNECTION
    const parsedRequest =
      OrganizationDomain.validators.OrganizationTestConnectionRequestSchema.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          OrganizationDomain.validators.OrganizationTestConnectionRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._getJSON(endpoint, {
      organizationId: encodeURIComponent(parsedRequest.data.organizationId),
      connectionId: encodeURIComponent(parsedRequest.data.connectionId)
    }).then(response => {
      const parsedResponse =
        ConnectionDomain.validators.ConnectionTestResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            ConnectionDomain.validators.ConnectionTestResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Tests connection with partial updates
   * Accepts partial connection updates and merges with existing stored connection before testing
   * Useful for testing changes (e.g., new host) without providing password
   */
  async testConnectionWithPartialUpdate(request: {
    connectionId: string
    orgId?: string
    partialUpdate: ConnectionDomain.ConnectionPartialTestBodyWithOrg
  }): Promise<ConnectionDomain.ConnectionTestResponse> {
    const endpoint = Endpoint.TEST_CONNECTION_PARTIAL

    const parsedBody =
      ConnectionDomain.validators.ConnectionPartialTestBodyWithOrgSchema.safeParse(
        request.partialUpdate
      )

    if (!parsedBody.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          ConnectionDomain.validators.ConnectionPartialTestBodyWithOrgSchema,
          parsedBody,
          request.partialUpdate
        )
      )

    const { orgId: parsedOrgId, ...partialBody } = parsedBody.data
    const resolvedOrgId = request.orgId ?? parsedOrgId
    const body =
      resolvedOrgId !== undefined
        ? { ...partialBody, orgId: resolvedOrgId }
        : partialBody

    return await this._patchJSON(endpoint, body, {
      connectionId: request.connectionId
    }).then(response => {
      const parsedResponse =
        ConnectionDomain.validators.ConnectionTestResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            ConnectionDomain.validators.ConnectionTestResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Deletes an organization
   */
  async deleteOrganization(
    request: OrganizationDomain.OrganizationDeleteRequest
  ): Promise<OrganizationDomain.OrganizationDeleteResponse> {
    const endpoint = Endpoint.ORGANIZATION_DELETE
    const parsedRequest =
      OrganizationDomain.validators.OrganizationDeleteRequestSchema.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          OrganizationDomain.validators.OrganizationDeleteRequestSchema,
          parsedRequest,
          request
        )
      )

    // Use the tokens parameter to replace {organizationId} with the actual ID
    return await this._deleteJSON(endpoint, {
      organizationId: request.id
    }).then(response => {
      const parsedResponse =
        OrganizationDomain.validators.OrganizationDeleteResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            OrganizationDomain.validators.OrganizationDeleteResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Creates a new organization with one or more connections
   * @param request - Organization creation data with connections array
   */
  async createOrganization(
    request: OrganizationDomain.OrganizationCreateRequestWithMultipleConnections
  ): Promise<OrganizationDomain.OrganizationCreateResponse> {
    const endpoint = Endpoint.ORGANIZATION_CREATE

    const parsedRequest =
      OrganizationDomain.validators.OrganizationCreateRequestSchemaWithMultipleConnections.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          OrganizationDomain.validators
            .OrganizationCreateRequestSchemaWithMultipleConnections,
          parsedRequest,
          request
        )
      )

    return await this._postJSON(endpoint, parsedRequest.data).then(response => {
      const parsedResponse =
        OrganizationDomain.validators.OrganizationCreateResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            OrganizationDomain.validators.OrganizationCreateResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Updates an organization with support for partial updates
   * @param organizationId - The organization ID to update
   * @param request - Partial organization update data. All fields optional.
   *                  Omit 'connections' field to preserve existing connections.
   *                  Omit 'password' within connection config to preserve existing password.
   */
  async updateOrganization(
    organizationId: string,
    request: Partial<OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections>
  ): Promise<OrganizationDomain.OrganizationUpdateResponse> {
    const endpoint = Endpoint.ORGANIZATION_UPDATE

    const parsedRequest =
      OrganizationDomain.validators.OrganizationUpdateRequestSchemaWithMultipleConnections.partial().safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          OrganizationDomain.validators
            .OrganizationUpdateRequestSchemaWithMultipleConnections,
          parsedRequest,
          request
        )
      )

    const response = await this._putJSON(endpoint, parsedRequest.data, {
      organizationId
    })

    const parsedResponse =
      OrganizationDomain.validators.OrganizationUpdateResponseSchema.safeParse(
        response
      )

    if (!parsedResponse.success)
      throw new Error(
        this._formatResponseValidationError(
          endpoint,
          OrganizationDomain.validators.OrganizationUpdateResponseSchema,
          parsedResponse,
          request,
          response
        )
      )

    return parsedResponse.data
  }

  /**
   * Updates a connection by ID (requires all fields including password)
   * @param connectionId - The connection ID to update
   * @param request - Connection update data with all required fields including password
   */
  async updateConnection(
    connectionId: string,
    request: ConnectionDomain.ConnectionUpdateRequest
  ): Promise<ConnectionDomain.ConnectionUpdateResponse> {
    const endpoint = Endpoint.CONNECTION_UPDATE
    const parsedRequest =
      ConnectionDomain.validators.ConnectionUpdateRequestSchema.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          ConnectionDomain.validators.ConnectionUpdateRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._putJSON(endpoint, parsedRequest.data, {
      connectionId
    }).then(response => {
      const parsedResponse =
        ConnectionDomain.validators.ConnectionUpdateResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            ConnectionDomain.validators.ConnectionUpdateResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Partially updates a connection by ID (password is optional)
   * @param connectionId - The connection ID to update
   * @param request - Partial connection update data. Omit password field to preserve existing password.
   */
  async updateConnectionPartial(
    connectionId: string,
    request: ConnectionDomain.ConnectionUpdateRequest
  ): Promise<ConnectionDomain.ConnectionUpdateResponse> {
    const endpoint = Endpoint.CONNECTION_UPDATE_PARTIAL
    const parsedRequest =
      ConnectionDomain.validators.ConnectionUpdateRequestSchema.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          ConnectionDomain.validators.ConnectionUpdateRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._patchJSON(endpoint, parsedRequest.data, {
      connectionId
    }).then(response => {
      const parsedResponse =
        ConnectionDomain.validators.ConnectionUpdateResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            ConnectionDomain.validators.ConnectionUpdateResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Toggles EHR note settings for an organization
   */
  async postOrganizationEhrNoteToggle(
    request: OrganizationDomain.OrganizationEhrNotesToggleRequest
  ): Promise<OrganizationDomain.OrganizationEhrNotesToggleResponse> {
    const endpoint = Endpoint.ORGANIZATION_EHR_NOTE_TOGGLE
    const parsedRequest =
      OrganizationDomain.validators.OrganizationEhrNotesToggleRequestSchema.safeParse(
        request
      )

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          OrganizationDomain.validators.OrganizationEhrNotesToggleRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._postJSON(endpoint, parsedRequest.data, {
      organizationId: parsedRequest.data.organizationId
    }).then(response => {
      const parsedResponse =
        OrganizationDomain.validators.OrganizationEhrNotesToggleResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            OrganizationDomain.validators
              .OrganizationEhrNotesToggleResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Retrieves Microsoft authentication settings
   */
  async getMicrosoftAuthSettings(): Promise<LoginDomain.MicrosoftAuthSettingsGetResponse | null> {
    return await this._getJSONTransformCase(
      Endpoint.MICROSOFT_AUTH_SETTINGS_URL
    )
  }

  /**
   * Updates Microsoft authentication settings
   */
  async putMicrosoftAuthSettings(
    settings: LoginDomain.MicrosoftAuthSettingsGetRequest
  ): Promise<LoginDomain.MicrosoftAuthSettingsGetResponse> {
    return await this._putJSONTransformCase(
      Endpoint.MICROSOFT_AUTH_SETTINGS_URL,
      settings
    )
  }

  /**
   * Sends magic link email for passwordless authentication
   */
  async postMagicLinkEmail(
    data: LoginDomain.MagicLinkEmailCreateRequest
  ): Promise<LoginDomain.MagicLinkEmailCreateResponse> {
    return await this._postJSON(Endpoint.MAGIC_LINK_EMAIL, data)
  }

  /**
   * Logs in an existing internal user by email.
   */
  async postInternalLogin(data: {
    email: string
  }): Promise<CommonDomain.DefaultCreateOrUpdateCommonResponse> {
    return await this._postJSON(Endpoint.INTERNAL_LOGIN, data)
  }

  /**
   * Verifies magic link token
   */
  async getMagicLinkVerify(
    token: string
  ): Promise<LoginDomain.MagicLinkEmailVerifyResponse> {
    return await this._getJSON(Endpoint.MAGIC_LINK_VERIFY, { token })
  }

  /**
   * Retrieves magic link settings
   */
  async getMagicLinkSettings(): Promise<LoginDomain.MagicLinkSettingsGetResponse | null> {
    return await this._getJSONTransformCase(Endpoint.MAGIC_LINK_SETTINGS_URL)
  }

  /**
   * Updates magic link settings
   */
  async putMagicLinkSettings(
    settings: LoginDomain.MagicLinkSettingsGetRequest
  ): Promise<LoginDomain.MagicLinkSettingsGetResponse> {
    return await this._putJSONTransformCase(
      Endpoint.MAGIC_LINK_SETTINGS_URL,
      settings
    )
  }

  /**
   * Logs out the current user
   */
  async logout(): Promise<void> {
    return await this._getJSON(Endpoint.LOGOUT)
  }

  /**
   * Retrieves ListParams users with validation
   */
  async getUsers(
    queryParams?: URLSearchParams
  ): Promise<UserDomain.UserGetListParamsResponse> {
    const endpoint = Endpoint.GET_USERS

    return await this._getJSON(
      endpoint,
      undefined,
      undefined,
      queryParams
    ).then(response => {
      const parsedResponse =
        UserDomain.validators.UserGetListParamsResponseSchema.safeParse(
          response
        )

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            UserDomain.validators.UserGetListParamsResponseSchema,
            parsedResponse,
            null,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Retrieves a user by email with validation
   */
  async getUserByEmail(
    request: UserDomain.UserParamsRequest
  ): Promise<UserDomain.UserGetResponse> {
    const endpoint = Endpoint.GET_USER
    const parsedRequest =
      UserDomain.validators.UserParamsRequestSchema.safeParse(request)

    if (!parsedRequest.success) {
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          UserDomain.validators.UserParamsRequestSchema,
          parsedRequest,
          request
        )
      )
    }

    return await this._getJSON(endpoint, {
      email: encodeURIComponent(parsedRequest.data.email)
    }).then(response => {
      const parsedResponse =
        UserDomain.validators.UserGetResponseSchema.safeParse(response)

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            UserDomain.validators.UserGetResponseSchema,
            parsedResponse,
            null,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Retrieves user accounts with validation
   */
  async getUserAccounts(
    request: UserDomain.UserAccountsGetRequestSchema
  ): Promise<UserDomain.UserAccountsGetResponse> {
    const endpoint = Endpoint.GET_USERS
    const parsedRequest =
      UserDomain.validators.UserAccountsGetRequestSchema.safeParse(request)

    if (!parsedRequest.success) {
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          UserDomain.validators.UserAccountsGetRequestSchema,
          parsedRequest,
          request
        )
      )
    }

    const accounts: UserDomain.UserAccount[] = []
    let page = 1
    let hasMore = true

    while (hasMore) {
      if (page > USER_ACCOUNTS_MAX_PAGES) {
        throw new Error(
          `Exceeded maximum user account pages (${USER_ACCOUNTS_MAX_PAGES}) while loading accounts`
        )
      }

      const queryParams = new URLSearchParams()
      queryParams.set('page', String(page))
      queryParams.set('size', String(USER_ACCOUNTS_PAGE_SIZE))

      const response = await this.getUsers(queryParams)
      accounts.push(
        ...response.data.map(item => ({
          name: item.user.name || 'Unknown user',
          email: item.user.email,
          roles: item.user.roles,
          active: item.user.active,
          authTypes: item.user.authTypes,
          lastSignIn: item.user.lastSignIn
        }))
      )

      hasMore = response.metadata.pagination?.hasMore ?? false
      page += 1
    }

    return { accounts }
  }

  /**
   * Creates or updates a user account
   */
  async postUserUpsert(
    request: UserDomain.UserUpsertRequest
  ): Promise<UserDomain.UserUpsertResponse> {
    const endpoint = Endpoint.UPSERT_USER
    const parsedRequest =
      UserDomain.validators.UserUpsertRequestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          UserDomain.validators.UserUpsertRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._postJSON(endpoint, parsedRequest.data, {
      email: parsedRequest.data.user.email
    }).then(response => {
      const parsedResponse =
        UserDomain.validators.UserUpsertResponseSchema.safeParse(response)

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            UserDomain.validators.UserUpsertResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Retrieves user roles information
   */
  async getUserRoles(
    request: UserDomain.UserRolesGetRequest
  ): Promise<UserDomain.UserRolesGetResponse> {
    const endpoint = Endpoint.GET_ROLES
    const parsedRequest =
      UserDomain.validators.UserRolesGetRequestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          UserDomain.validators.UserRolesGetRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._getJSONTransformCase(endpoint, request).then(
      response => {
        return filterInvalids(
          response,
          UserDomain.validators.UserRoleItemSchema
        ).validItems
      }
    )
  }

  /**
   * Associates users with roles
   */
  async postRoleUsers(
    request: UserDomain.UserRolesPostRequest
  ): Promise<UserDomain.UserRolesPostResponse> {
    const endpoint = Endpoint.POST_ROLE_USERS
    const parsedRequest =
      UserDomain.validators.UserRolesPostRequestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          UserDomain.validators.UserRolesPostRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._postJSON(endpoint, parsedRequest.data).then(response => {
      const parsedResponse =
        UserDomain.validators.UserRolesPostResponseSchema.safeParse(response)

      if (!parsedResponse.success)
        throw new Error(
          this._formatResponseValidationError(
            endpoint,
            UserDomain.validators.UserRolesPostResponseSchema,
            parsedResponse,
            request,
            response
          )
        )

      return parsedResponse.data
    })
  }

  /**
   * Deletes a user account
   */
  async deleteUser(
    request: UserDomain.UserDeleteRequest
  ): Promise<UserDomain.UserDeleteResponse> {
    const endpoint = Endpoint.DELETE_USER
    const parsedRequest =
      UserDomain.validators.UserDeleteRequestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          UserDomain.validators.UserDeleteRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._deleteJSON(endpoint, { email: request.email }).then(
      response => {
        const parsedResponse =
          UserDomain.validators.UserDeleteResponseSchema.safeParse(response)

        if (!parsedResponse.success)
          throw new Error(
            this._formatResponseValidationError(
              endpoint,
              UserDomain.validators.UserDeleteResponseSchema,
              parsedResponse,
              request,
              response
            )
          )

        return parsedResponse.data
      }
    )
  }

  /**
   * Performs bulk editing operations on multiple users
   */
  async postBulkEditUsers(
    request: UserDomain.UsersBulkUpdateRequest
  ): Promise<UserDomain.UsersBulkUpdateResponse> {
    const endpoint = Endpoint.BULK_EDIT_USERS
    const parsedRequest =
      UserDomain.validators.UsersBulkUpdateRequestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          UserDomain.validators.UsersBulkUpdateRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._postJSON(endpoint, parsedRequest.data).then(
      // Set to false to leave "authTypes" as camelCase
      response => {
        const parsedResponse =
          UserDomain.validators.UsersBulkUpdateResponseSchema.safeParse(
            response
          )

        if (!parsedResponse.success)
          throw new Error(
            this._formatResponseValidationError(
              endpoint,
              UserDomain.validators.UsersBulkUpdateResponseSchema,
              parsedResponse,
              request,
              response
            )
          )

        return parsedResponse.data
      }
    )
  }

  /**
   * Performs bulk deletion of multiple users
   */
  async postBulkDeleteUsers(
    request: UserDomain.UsersBulkDeleteRequest
  ): Promise<UserDomain.UsersBulkDeleteResponse> {
    const endpoint = Endpoint.BULK_DELETE_USERS
    const parsedRequest =
      UserDomain.validators.UsersBulkDeleteRequestSchema.safeParse(request)

    if (!parsedRequest.success)
      throw new Error(
        this._formatRequestParseError(
          endpoint,
          UserDomain.validators.UsersBulkDeleteRequestSchema,
          parsedRequest,
          request
        )
      )

    return await this._postJSON(endpoint, parsedRequest.data, undefined).then(
      response => {
        const parsedResponse =
          UserDomain.validators.UsersBulkDeleteResponseSchema.safeParse(
            response
          )

        if (!parsedResponse.success)
          throw new Error(
            this._formatResponseValidationError(
              endpoint,
              UserDomain.validators.UsersBulkDeleteResponseSchema,
              parsedResponse,
              request,
              response
            )
          )

        return parsedResponse.data
      }
    )
  }

  /**
   * Generates multiple PDF reports and downloads them as a ZIP archive.
   * Calls POST /export/pdf:bulkDownload with the given report page URLs.
   */
  async postBulkPdfDownload(
    urls: string[],
    archiveName?: string
  ): Promise<Blob> {
    const endpointUrl = getApiUrl(Endpoint.PDF_BULK_DOWNLOAD)

    const response = await this._getHttpClient().post<ArrayBuffer>(
      endpointUrl,
      { urls, archiveName, includeManifest: false },
      {
        responseType: 'arraybuffer',
        withCredentials: true,
        headers: {
          Accept: 'application/zip'
        }
      }
    )

    return new Blob([response.data], { type: 'application/zip' })
  }

  /**
   * Generates and exports PDF documents from web content
   * Handles both binary and JSON-encoded responses with fallback mechanisms
   */
  async postPdfExport(
    data: Record<string, string>,
    debugLogger: DebugLogger
  ): Promise<Blob> {
    debugLogger.debug('postPdfExport', data)
    const url = getApiUrl(Endpoint.PDF_EXPORT)

    // Convert relative URL to absolute URL if needed
    const processedData = { ...data }
    if (processedData.url) {
      try {
        // If the URL is relative, convert it to absolute using current window location
        const currentUrl = new URL(processedData.url, window.location.href)
        processedData.url = currentUrl.href
        debugLogger.debug('Converted URL to absolute:', processedData.url)
      } catch (error) {
        // If URL construction fails, log the error but continue with original URL
        debugLogger.warn('Failed to process URL:', error)
      }
    }

    try {
      // Try to get the data directly as an arraybuffer instead of a blob
      // This gives us more control over how to handle the response
      try {
        const binaryResponse = await this._getHttpClient().post<ArrayBuffer>(
          url,
          processedData,
          {
            responseType: 'arraybuffer',
            withCredentials: true,
            headers: {
              Accept: 'application/pdf'
            }
          }
        )

        // Check if we got a binary PDF response by examining content-type header
        const contentType = binaryResponse.headers['content-type']
        if (contentType?.includes('application/pdf')) {
          debugLogger.debug(
            'Received direct binary PDF response with content-type:',
            contentType
          )

          // Create a blob from the arraybuffer with proper PDF MIME type
          const blob = new Blob([binaryResponse.data], {
            type: 'application/pdf'
          })

          if (blob.size > 0) {
            return blob
          }
        }

        // If we get here with arraybuffer data but not a PDF content type,
        // we need to check if it might be JSON-formatted data
        const textDecoder = new TextDecoder()
        try {
          // Try to parse the binary data as text to see if it might be JSON
          const text = textDecoder.decode(binaryResponse.data)
          if (text.trim().startsWith('{') && text.trim().endsWith('}')) {
            // Looks like JSON, parse it
            const jsonData = JSON.parse(text)
            debugLogger.warn(
              'Server returned JSON instead of binary. Processing as JSON.'
            )

            // Process as JSON object with numeric keys (legacy format).
            // Uint8Array.from with Number mirrors the Uint8Array constructor's
            // ToNumber coercion without asserting the untyped JSON values.
            if (jsonData && typeof jsonData === 'object') {
              const byteValues: unknown[] = Object.values(jsonData)
              const uint8Array = Uint8Array.from(byteValues, Number)
              const jsonBlob = new Blob([uint8Array], {
                type: 'application/pdf'
              })

              if (jsonBlob.size > 0) {
                debugLogger.debug(
                  'PDF blob created successfully from JSON data'
                )
                return jsonBlob
              }
            }
          } else {
            // Not JSON but binary data without PDF content-type header
            // Create a blob anyway and hope it's a PDF
            debugLogger.warn(
              'Received binary data without PDF content-type, attempting to use it anyway'
            )
            return new Blob([binaryResponse.data], { type: 'application/pdf' })
          }
        } catch (parseError) {
          // Not valid JSON, but we have binary data - use it directly
          debugLogger.warn('Not JSON, using binary data directly')
          return new Blob([binaryResponse.data], { type: 'application/pdf' })
        }
      } catch (binaryError) {
        debugLogger.error('Binary request failed:', binaryError)
        // Continue to fallback JSON approach
      }

      // Last resort fallback: attempt to get the data as JSON (legacy format)
      debugLogger.debug('Falling back to direct JSON request')
      const response = await this._getHttpClient().post(url, processedData, {
        withCredentials: true
      })

      // Check if the response is a JSON object with numeric keys representing bytes
      if (response.data && typeof response.data === 'object') {
        debugLogger.debug('Converting JSON-encoded binary data to array buffer')

        // Convert the JSON object to a Uint8Array. Uint8Array.from with Number
        // mirrors the constructor's ToNumber coercion without asserting the
        // untyped JSON values.
        const byteValues: unknown[] = Object.values(response.data)
        const uint8Array = Uint8Array.from(byteValues, Number)

        // Create a blob from the Uint8Array
        const blob = new Blob([uint8Array], { type: 'application/pdf' })

        // Check if the blob is valid
        if (!blob || blob.size === 0) {
          throw new Error('Invalid PDF blob created from JSON data')
        }

        debugLogger.debug('PDF blob created successfully from JSON data')
        return blob
      }

      // If we get here, the response wasn't in any of the expected formats
      throw new Error('Unexpected response format from server')
    } catch (error) {
      debugLogger.error('Error in postPdfExport:', error)
      throw error
    }
  }
}
