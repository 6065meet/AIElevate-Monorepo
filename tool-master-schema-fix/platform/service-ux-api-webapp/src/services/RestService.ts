import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class RestService extends BaseEnvironment {
  async getLoginMethods(
    request: LoginDomain.LoginMethodsGetRequest
  ): Promise<LoginDomain.LoginMethodsGetResponse> {
    const result = await this.environment.dataService.getDocuments(
      `${this.appConfigEntity.getEsIndex('authentication_configurations')}`
    )

    const loginMethodsPromises = result.docs.map(async (doc: { id: any }) => {
      try {
        const docResponse = await this.environment.dataService.getDocument(
          `${this.appConfigEntity.getEsIndex('authentication_configurations')}`,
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
}
