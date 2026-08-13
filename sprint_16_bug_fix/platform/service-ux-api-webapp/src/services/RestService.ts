import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { MOCK_DAILY_DIGEST } from '../mockContants'
import type { DailyDigest } from '../types/daily-digest'
import { Endpoint } from '../types/endpoints'
import type {
  TechnicalIntegrationRequest,
  TechnicalIntegrationResponse
} from '../types/technical-integration'

export class RestService extends BaseEnvironment {
  async makeRequest(url: string, options: any): Promise<any> {
    try {
      // REST request logic here
      return { success: true }
    } catch (error) {
      this.logger.error({
        message: 'Error making REST request',
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }

  private mustMock() {
    return this.appConfig.mockData
  }

  async getLoginMethods(
    request: LoginDomain.LoginMethodsGetRequest
  ): Promise<LoginDomain.LoginMethodsGetResponse> {
    const result = await this.environment.dataService.getDocuments(
      `${this.appConfig.indices.authentication}`
    )

    const loginMethodsPromises = result.docs.map(async (doc: { id: any }) => {
      try {
        const docResponse = await this.environment.dataService.getDocument(
          `${this.appConfig.indices.authentication}`,
          doc.id
        )

        return {
          name: docResponse.properties.name,
          description: docResponse.properties.description,
          active: docResponse.properties.active,
          id: doc.id,
          protocol: docResponse.properties.protocol,
          sortId: docResponse.properties.sortId,
          auto_login: docResponse.properties.auto_login
        }
      } catch (error) {
        console.error(`Error fetching details for docId: ${doc.id}`, error)
        return null
      }
    })

    const loginMethodsResults = await Promise.all(loginMethodsPromises)
    const sortedLoginMethods = loginMethodsResults
      .sort((a, b) => a.sortId - b.sortId)
      .map(({ sortId, ...rest }) => rest)

    return { login_methods: sortedLoginMethods }
  }

  async getTechnicalIntegration(
    request: TechnicalIntegrationRequest
  ): Promise<TechnicalIntegrationResponse> {
    // TODO: Temporary Technical Integration method
    // for development of searchable configuration endpoint
    return { technicalIntegration: [{ name: 'TEMP', id: 'Temp_TI' }] }
  }

  async getConfigurationSubMenu(request: any): Promise<any> {
    const responseData: any[] = []
    const filter: string | undefined = request.filter
      ? request.filter.toLowerCase()
      : undefined

    try {
      const getAuthMethodsUrl = `${this.appConfig.apiGatewayUrl}/data/api/v1/data/indices/${this.appConfig.indices.authentication}/docs`
      const authMethodsResponse =
        await this.environment.fetchClient.get(getAuthMethodsUrl)

      let authData = authMethodsResponse.data.docs.map((item: any) => ({
        name: item.name,
        id: item.id
      }))

      if (authData.length > 0) {
        authData.unshift({ name: 'Status', id: 'status' })
      }

      if (filter) {
        authData = authData.filter((item: any) =>
          item.name.toLowerCase().includes(filter)
        )
      }

      if (authData && authData.length > 0) {
        responseData.push({ authentication: authData })
      }
    } catch (error) {
      console.error('Error fetching authentication methods:', error)
    }

    try {
      const userManagementResponse =
        await this.environment.userService.getUserManagement(request)

      let userManagementData = userManagementResponse.UserManagement.map(
        (item: any) => ({
          name: item.name,
          id: item.id
        })
      )

      if (filter) {
        userManagementData = userManagementData.filter((item: any) =>
          item.name.toLowerCase().includes(filter)
        )
      }

      if (userManagementData && userManagementData.length > 0) {
        responseData.push({ userManagement: userManagementData })
      }
    } catch (error) {
      console.error('Error fetching user management:', error)
    }

    try {
      const technicalIntegrationResponse =
        await this.getTechnicalIntegration(request)

      let technicalIntegrationtData =
        technicalIntegrationResponse.technicalIntegration.map((item: any) => ({
          name: item.name,
          id: item.id
        }))

      if (filter) {
        technicalIntegrationtData = technicalIntegrationtData.filter(
          (item: any) => item.name.toLowerCase().includes(filter)
        )
      }

      if (technicalIntegrationtData && technicalIntegrationtData.length > 0) {
        responseData.push({ technicalIntegration: technicalIntegrationtData })
      }
    } catch (error) {
      console.error('Error fetching technical integration:', error)
    }

    return { configuration: responseData }
  }

  async getDailyDigest(): Promise<DailyDigest> {
    if (this.mustMock()) return Promise.resolve(MOCK_DAILY_DIGEST)

    return this._getJSON(Endpoint.DAILY_DIGEST).then(
      (response: DailyDigest) => {
        return response
      }
    )
  }

  private _getJSON = async (endpoint: Endpoint, urlTokens: Object = {}) => {
    let url = this._getApiGatewayUrl(endpoint)
    if (urlTokens) {
      //an associative array of URL tokens as keys and their replacements as the values
      Object.keys(urlTokens).forEach(key => {
        const value = urlTokens[key as keyof Object]
        url = url.replace(`{${key}}`, String(value))
      })
    }
    const result = await this.environment.fetchClient.get(url)
    return result.data
  }

  private _getApiGatewayUrl = (endpoint?: Endpoint) => {
    if (!this.appConfig.apiGatewayUrl) {
      throw new Error('API Gateway URL is not defined')
    }
    //console.log('API Gateway URL:', API_GATEWAY_URL)
    let result = this.appConfig.apiGatewayUrl
    if (endpoint) {
      //safely append the endpoint to the URL
      let sanitizeEndpoint = endpoint as string
      if (result.endsWith('/')) {
        result = result.slice(0, -1)
      }
      if (sanitizeEndpoint.startsWith('/')) {
        sanitizeEndpoint = sanitizeEndpoint.slice(1)
      }
      result += `/${sanitizeEndpoint}`
    }
    return result
  }
}
