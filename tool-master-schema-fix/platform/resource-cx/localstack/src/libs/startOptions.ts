import type { StartOptions } from 'pm2'
import { getLocalAkvEnvVars } from '@/src/libs/envVars/localakv'
import { serviceAiClaimEnvVars } from '@/src/libs/envVars/serviceAiClaim'
import { serviceAiConnectionManagerEnvVars } from '@/src/libs/envVars/serviceAiConnectionManager'
import { getServiceAiDataEnvVars } from '@/src/libs/envVars/serviceAiData'
import { serviceAiExecutorEnvVars } from '@/src/libs/envVars/serviceAiExecutor'
import { getServiceAiFeatureFlagEnvVars } from '@/src/libs/envVars/serviceAiFeatureFlag'
import { getServiceAiGatewayEnvVars } from '@/src/libs/envVars/serviceAiGateway'
import { serviceAiLlmEnvVars } from '@/src/libs/envVars/serviceAiLlm'
import { getServiceAiRelationalDataEnvVars } from '@/src/libs/envVars/serviceAiRelationalData'
import { serviceAiWorkflowEnvVars } from '@/src/libs/envVars/serviceAiWorkflow'
import { getServiceUxApiWebappEnvVars } from '@/src/libs/envVars/serviceUxApiWebapp'
import { getServiceUxClientWebappEnvVars } from '@/src/libs/envVars/serviceUxClientWebapp'
import { getServiceUxClientWebappOnboardingEnvVars } from '@/src/libs/envVars/serviceUxClientWebappOnboarding'
import { getServiceUxReportGeneratorEnvVars } from '@/src/libs/envVars/serviceUxReportGenerator'
import { KubeClusterHelper } from '@/src/libs/helpers/KubeClusterHelper'
import { PresetLoader } from '@/src/libs/helpers/PresetLoader'
import { ElasticSearchStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/ElasticSearchStartOptionsBuilder'
import { HaproxyReplicaLoadBalancerStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/HaproxyReplicaLoadBalancerStartOptionsBuilder'
import { LocalAkvStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/LocalAkvStartOptionsBuilder'
import { NodeJsServiceStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/NodeJsServiceStartOptionsBuilder'
import { OllamaStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/OllamaStartOptionsBuilder'
import { PostgreSqlStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/PostgreSqlStartOptionsBuilder'
import { PythonServiceStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/PythonServiceStartOptionsBuilder'
import { RedisStartOptionsBuilder } from '@/src/libs/startOptionsBuilder/RedisStartOptionsBuilder'
import type { Arguments } from '@/src/types'
import { assertSupportedCustomerConfiguration } from './customerConfiguration'

export type GeneratedStartOptions = {
  preset: PresetLoader
  startOptions: StartOptions[]
}

/**
 * Builds all PM2 start options from the selected preset/environment.
 */
export async function generateStartOptions(
  args: Arguments
): Promise<GeneratedStartOptions> {
  assertSupportedCustomerConfiguration(args)

  const preset = await PresetLoader.create(args)
  const kube = createKubeAccessor(args)

  const serviceStartOptions: StartOptions[] = [
    ...new ElasticSearchStartOptionsBuilder(preset).build(),
    ...new PostgreSqlStartOptionsBuilder(preset).build(),
    ...new RedisStartOptionsBuilder(preset).build(),
    ...new OllamaStartOptionsBuilder(preset).build(),

    ...new LocalAkvStartOptionsBuilder(preset).build(
      preset.getValue('localakv'),
      await getLocalAkvEnvVars(preset, kube)
    ),

    ...new NodeJsServiceStartOptionsBuilder(preset).build(
      'service-ux-client-webapp',
      preset.getValue('serviceUxClientWebapp'),
      await getServiceUxClientWebappEnvVars(preset, kube)
    ),
    ...new NodeJsServiceStartOptionsBuilder(preset).build(
      'service-ux-client-webapp-onboarding',
      preset.getValue('serviceUxClientWebappOnboarding'),
      await getServiceUxClientWebappOnboardingEnvVars(preset, kube)
    ),
    ...new NodeJsServiceStartOptionsBuilder(preset).build(
      'service-ux-api-webapp',
      preset.getValue('serviceUxApiWebapp'),
      await getServiceUxApiWebappEnvVars(preset, kube)
    ),
    ...new NodeJsServiceStartOptionsBuilder(preset).build(
      'service-ux-report-generator',
      preset.getValue('serviceUxReportGenerator'),
      await getServiceUxReportGeneratorEnvVars(preset)
    ),

    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-gateway',
      preset.getValue('serviceAiGateway'),
      await getServiceAiGatewayEnvVars(preset)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-feature-flag',
      preset.getValue('serviceAiFeatureFlag'),
      await getServiceAiFeatureFlagEnvVars(preset, kube)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-data',
      preset.getValue('serviceAiData'),
      await getServiceAiDataEnvVars(preset, kube)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-relational-data',
      preset.getValue('serviceAiRelationalData'),
      await getServiceAiRelationalDataEnvVars(preset, kube)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-connection-manager',
      preset.getValue('serviceAiConnectionManager'),
      await serviceAiConnectionManagerEnvVars(preset, kube)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-workflow',
      preset.getValue('serviceAiWorkflow'),
      await serviceAiWorkflowEnvVars(preset, kube)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-llm',
      preset.getValue('serviceAiLlm'),
      await serviceAiLlmEnvVars(preset, kube)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-claim',
      preset.getValue('serviceAiClaim'),
      await serviceAiClaimEnvVars(preset)
    ),
    ...new PythonServiceStartOptionsBuilder(preset).build(
      'service-ai-executor',
      preset.getValue('serviceAiExecutor'),
      await serviceAiExecutorEnvVars(preset, kube)
    )
  ]

  const loadBalancerStartOptions =
    new HaproxyReplicaLoadBalancerStartOptionsBuilder().build(
      serviceStartOptions
    )

  const startOptions: StartOptions[] = [
    ...serviceStartOptions,
    ...loadBalancerStartOptions
  ]

  return { preset, startOptions }
}

/**
 * Builds the kube accessor for the current run.
 * In non-ailevate CX/prod mode, port-forwards stay on the target customer/env
 * while the few shared CX secrets are read from ailevate-dev.
 */
function createKubeAccessor(args: Arguments): KubeClusterHelper {
  if (args.customer === 'ailevate') {
    return new KubeClusterHelper(args.env, args.customer)
  }

  const ailevateDevKube = new KubeClusterHelper('dev', 'ailevate')

  return new KubeClusterHelper(args.env, args.customer, ailevateDevKube)
}
