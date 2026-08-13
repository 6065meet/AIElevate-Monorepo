import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import type {
  KubeContextSuffix,
  KubeNamespace,
  PlatformEnvironment,
  ServiceName
} from '@/src/types'
import { logger } from '@/src/utils/logger'

const execAsync = promisify(exec)

type KubeClusterVars = {
  elasticContext: string
  platformContext: string
  akvVaultName: string
  akvEsUser: string
  akvEsPassword: string
  connectionSecretKey: string
  microsoftTenantId: string
  microsoftClientId: string
  microsoftClientSecret: string
  sendGridApiKey: string
  agGridLicenseKey: string
  launchDarklyKeySecret: string
  vllmApiUrl: string
  openAiApiKey: string
}

/**
 * Exposes helper functions to load and access Kubernetes cluster variables.
 */
export class KubeClusterHelper {
  private varsCache?: KubeClusterVars
  private varsPromise?: Promise<KubeClusterVars>
  private commandCache = new Map<string, Promise<string>>()
  private hasLoggedCliSetupHelp = false

  constructor(private _platformEnv: PlatformEnvironment) {}

  /**
   * Retrieves all necessary variables from the Kubernetes cluster.
   */
  async getVars() {
    if (this.varsCache) {
      return this.varsCache
    }

    if (this.varsPromise) {
      return this.varsPromise
    }

    this.varsPromise = this._loadVars()

    try {
      this.varsCache = await this.varsPromise
      return this.varsCache
    } finally {
      this.varsPromise = undefined
    }
  }

  /**
   * Builds kubectl port-forward args for a given service.
   */
  buildKubePortForwardArgs(
    service: ServiceName,
    localPort: string,
    remotePort?: string
  ): string[] {
    return [
      'port-forward',
      '--context',
      this._getKubeServiceContext(service),
      '-n',
      this._getServiceMapping()[service].namespace,
      `svc/${service}`,
      `${localPort}:${remotePort ?? localPort}`
    ]
  }

  /**
   * Private
   */

  /**
   * Loads all necessary variables from the Kubernetes cluster.
   */
  private async _loadVars(): Promise<KubeClusterVars> {
    const elasticContext = this._getElasticContext()
    const platformContext = this._getPlatformContext()

    const [
      akvVaultName,
      akvEsUser,
      akvEsPassword,
      connectionSecretKey,
      microsoftTenantId,
      microsoftClientId,
      microsoftClientSecret,
      sendGridApiKey,
      agGridLicenseKey,
      launchDarklyKeySecret,
      vllmApiUrl,
      openAiApiKey
    ] = await Promise.all([
      this._getAkvVaultName(),
      this._getAkvEsUser(),
      this._getAkvEsPassword(),
      this._getConnectionManagerConnectionSecretKey(),
      this._getMicrosoftTenantId(),
      this._getMicrosoftClientId(),
      this._getMicrosoftClientSecret(),
      this._getSendGridKeySecret(),
      this._getAgGridLicenseKey(),
      this._getLaunchDarklyKeySecret(),
      this._getVLLMApiUrl(),
      this._getOpenAiApiKey()
    ])

    return {
      akvVaultName,
      akvEsUser,
      akvEsPassword,
      connectionSecretKey,
      microsoftTenantId,
      microsoftClientId,
      microsoftClientSecret,
      sendGridApiKey,
      agGridLicenseKey,
      launchDarklyKeySecret,
      vllmApiUrl,
      openAiApiKey,
      elasticContext,
      platformContext
    }
  }

  /**
   * Returns the Kubernetes context name based on the environment and service type.
   */
  private _getKubeServiceContext(service: ServiceName) {
    return `ailevate-${this._platformEnv}-${this._getServiceMapping()[service].contextSuffix}`
  }

  /**
   * Returns the Kubernetes namespace and context suffix for a given service.
   */
  private _getServiceMapping() {
    const mapping: Record<
      ServiceName,
      { namespace: KubeNamespace; contextSuffix: KubeContextSuffix }
    > = {
      'platform-es-http': { namespace: 'elastic', contextSuffix: 'elastic' },
      'service-ux-client-webapp': {
        namespace: 'front',
        contextSuffix: 'platform'
      },
      'service-ux-api-webapp': {
        namespace: 'front',
        contextSuffix: 'platform'
      },
      'service-ux-report-generator': {
        namespace: 'front',
        contextSuffix: 'platform'
      },
      'service-ai-gateway': { namespace: 'ai', contextSuffix: 'platform' },
      'service-ai-data': { namespace: 'ai', contextSuffix: 'platform' },
      'service-ai-connection-manager': {
        namespace: 'ai',
        contextSuffix: 'platform'
      },
      'service-ai-workflow': { namespace: 'ai', contextSuffix: 'platform' },
      'service-ai-llm': { namespace: 'ai', contextSuffix: 'platform' }
    }

    return mapping
  }

  /**
   * Builds Kubernetes elastic context name for a given environment.
   */
  private _getElasticContext() {
    return `ailevate-${this._platformEnv}-elastic`
  }

  /**
   * Builds Kubernetes platform context name for a given environment.
   */
  private _getPlatformContext() {
    return `ailevate-${this._platformEnv}-platform`
  }

  /**
   * Reads AKV vault name from the live service deployment.
   */
  private async _getAkvVaultName(): Promise<string> {
    const vaultName = await this._runCommand(
      `kubectl exec --context ${this._getPlatformContext()} -n ai svc/service-ai-data -- printenv AKV_VAULT_NAME`
    )

    if (!vaultName) {
      throw new Error('AKV vault name is empty')
    }

    return vaultName
  }

  /**
   * Reads AKV ES user from the live service deployment.
   */
  private async _getAkvEsUser(): Promise<string> {
    const user = await this._getAkvSecret('es-user')

    if (!user) {
      throw new Error('AKV ES user is empty')
    }

    return user
  }

  /**
   * Reads AKV ES password from the live service deployment.
   */
  private async _getAkvEsPassword(): Promise<string> {
    const password = await this._getAkvSecret('es-password')

    if (!password) {
      throw new Error('AKV ES password is empty')
    }

    return password
  }

  /**
   * Reads a secret value from Azure Key Vault using the vault resolved from service-ai-data.
   */
  private async _getAkvSecret(secretName: string): Promise<string> {
    const vaultName = await this._getAkvVaultName()
    const subscriptionId = await this._runCommand(
      'az account show --query id -o tsv'
    )

    return this._runCommand(
      `az keyvault secret show --name "${secretName}" --vault-name "${vaultName}" --subscription "${subscriptionId}" --query value -o tsv`
    )
  }

  /**
   * Reads connection manager secret key from the live service deployment.
   */
  private async _getConnectionManagerConnectionSecretKey(): Promise<string> {
    const connectionSecret = await this._runCommand(
      `kubectl exec --context ${this._getPlatformContext()} -n ai svc/service-ai-connection-manager -- printenv CONNECTION_SECRET_KEY`
    )

    if (!connectionSecret) {
      throw new Error('Secret key is empty')
    }

    return connectionSecret
  }

  /**
   * Reads Microsoft tenant ID from the live service deployment.
   */
  private async _getMicrosoftTenantId(): Promise<string> {
    const tenantId = await this._runCommand(
      `kubectl exec --context ${this._getPlatformContext()} -n front svc/service-ux-api-webapp -- printenv MICROSOFT_TENANT_ID`
    )

    if (!tenantId) {
      throw new Error('Microsoft tenant ID is empty')
    }

    return tenantId
  }

  /**
   * Reads Microsoft client ID from the live service deployment.
   */
  private async _getMicrosoftClientId(): Promise<string> {
    const clientId = await this._runCommand(
      `kubectl exec --context ${this._getPlatformContext()} -n front svc/service-ux-api-webapp -- printenv MICROSOFT_CLIENT_ID`
    )

    if (!clientId) {
      throw new Error('Microsoft client ID is empty')
    }

    return clientId
  }

  /**
   * Reads Microsoft client secret from the live service deployment.
   */
  private async _getMicrosoftClientSecret(): Promise<string> {
    const clientSecret = await this._runCommand(
      `kubectl exec --context ${this._getPlatformContext()} -n front svc/service-ux-api-webapp -- printenv MICROSOFT_CLIENT_SECRET`
    )

    if (!clientSecret) {
      throw new Error('Microsoft client secret is empty')
    }

    return clientSecret
  }

  /**
   * Reads SendGrid API key from the live service deployment.
   */
  private async _getSendGridKeySecret(): Promise<string> {
    const key = await this._runCommand(
      `kubectl exec --context ${this._getPlatformContext()} -n front svc/service-ux-api-webapp -- printenv SEND_GRID_API_KEY`
    )

    if (!key) {
      throw new Error('SendGrid API key is empty')
    }

    return key
  }

  /**
   * Reads LaunchDarkly SDK key from Kubernetes secret for a given environment.
   */
  private async _getLaunchDarklyKeySecret(): Promise<string> {
    const key = await this._runCommand(
      `kubectl get secret ld-secret -n front --context ${this._getPlatformContext()} -o jsonpath='{.data.ld_sdk_key}' | base64 -d`
    )

    if (!key) {
      throw new Error('LaunchDarkly SDK key is empty')
    }

    return key
  }

  /**
   * Reads AG Grid license key from Kubernetes secret.
   */
  private async _getAgGridLicenseKey(): Promise<string> {
    const key = await this._runCommand(
      `kubectl get secret fe-secret -n front --context ${this._getPlatformContext()} -o jsonpath='{.data.aggridsecret}' | base64 -d`
    )

    if (!key) {
      throw new Error('AG Grid license key is empty')
    }

    return key
  }

  /**
   * Reads VLLM API URL from the live service deployment. This is used by other services to call VLLM API in case it's not exposed outside of the cluster.
   */
  private async _getVLLMApiUrl(): Promise<string> {
    const apiUrl = await this._runCommand(
      `kubectl exec --context ${this._getPlatformContext()} -n ai svc/service-ai-llm -- printenv VLLM_API_URL`
    )

    if (!apiUrl) {
      throw new Error('VLLM API URL is empty')
    }

    return apiUrl
  }

  /**
   * Reads OpenAI API key from the live service deployment.
   */
  private async _getOpenAiApiKey(): Promise<string> {
    const apiKey = await this._runCommand(
      `kubectl exec --context ${this._getPlatformContext()} -n ai svc/service-ai-llm -- printenv CHAT_OPENAI_API_KEY`
    )

    if (!apiKey) {
      throw new Error('OpenAI API key is empty')
    }

    return apiKey
  }

  /**
   * Runs a shell command and returns trimmed stdout. Times out after 5 seconds.
   */
  private async _runCommand(command: string): Promise<string> {
    const cachedCommand = this.commandCache.get(command)
    if (cachedCommand) {
      return cachedCommand
    }

    logger.debug('Running command:', command)

    const commandPromise = this._executeCommand(command)
    this.commandCache.set(command, commandPromise)

    try {
      return await commandPromise
    } catch (error) {
      this.commandCache.delete(command)
      throw error
    }
  }

  /**
   * Executes a shell command and returns trimmed stdout. Times out after 5 seconds.
   */
  private async _executeCommand(command: string): Promise<string> {
    try {
      const { stdout } = await execAsync(command, { timeout: 5000 })
      return stdout.trim()
    } catch (error) {
      const err = error as NodeJS.ErrnoException & {
        signal?: string
        stderr?: string
        stdout?: string
      }

      const helpMessage = this._getKubeAndAzSetupHelpMessage()
      if (!this.hasLoggedCliSetupHelp) {
        logger.error(helpMessage)
        this.hasLoggedCliSetupHelp = true
      }

      if (err?.code === 'ETIMEDOUT' || err?.signal === 'SIGTERM') {
        throw new Error(
          `Command timed out after 5s: ${command}\nOriginal error: ${this._formatCommandError(err)}\nSee setup helper above.`
        )
      }

      throw new Error(
        `Command failed: ${command}\nOriginal error: ${this._formatCommandError(err)}\nSee setup helper above.`
      )
    }
  }

  private _formatCommandError(
    err: NodeJS.ErrnoException & { stderr?: string; stdout?: string }
  ): string {
    return err?.stderr?.trim() || err?.message || 'Unknown command error'
  }

  private _getKubeAndAzSetupHelpMessage(): string {
    return [
      '',
      'An error occurred while fetching data with kubectl or Azure CLI.',
      'Make sure you are connected to the company VPN first.',
      'Then authenticate with Azure and merge the AKS contexts into your kubeconfig:',
      '',
      'az login',
      '',
      'az aks get-credentials --resource-group ailevate-staging --name ailevate-staging-platform',
      'az aks get-credentials --resource-group ailevate-staging --name ailevate-staging-elastic',
      '',
      'az aks get-credentials --resource-group ailevate-test --name ailevate-test-platform',
      'az aks get-credentials --resource-group ailevate-test --name ailevate-test-elastic',
      '',
      'az aks get-credentials --resource-group ailevate-dev --name ailevate-dev-platform',
      'az aks get-credentials --resource-group ailevate-dev --name ailevate-dev-elastic',
      '',
    ].join('\n')
  }
}
