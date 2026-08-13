import { describe, expect, it } from 'vitest'
import { KubeClusterHelper } from '../src/libs/helpers/KubeClusterHelper'

describe('KubeClusterHelper', () => {
  it('uses the default ailevate customer for platform contexts', () => {
    const helper = new KubeClusterHelper('dev')

    expect(helper.buildKubePortForwardArgs('service-ai-data', '8002')).toEqual([
      'port-forward',
      '--context',
      'ailevate-dev-platform',
      '-n',
      'ai',
      'svc/service-ai-data',
      '8002:8002'
    ])
  })

  it('uses the provided customer for prod platform contexts', () => {
    const helper = new KubeClusterHelper('prod', 'wacocardi')

    expect(
      helper.buildKubePortForwardArgs('service-ux-api-webapp', '3000')
    ).toEqual([
      'port-forward',
      '--context',
      'wacocardi-prod-platform',
      '-n',
      'front',
      'svc/service-ux-api-webapp',
      '3000:3000'
    ])
  })

  it('uses the provided customer for elastic contexts', () => {
    const helper = new KubeClusterHelper('prod', 'wacocardi')

    expect(helper.buildKubePortForwardArgs('platform-es-http', '9200')).toEqual(
      [
        'port-forward',
        '--context',
        'wacocardi-prod-elastic',
        '-n',
        'elastic',
        'svc/platform-es-http',
        '9200:9200'
      ]
    )
  })

  it('can source cx secrets from a different kube helper', async () => {
    const helper = new KubeClusterHelper('prod', 'wacocardi', {
      async getSendGridApiKey() {
        return 'sg-dev'
      },
      async getAgGridLicenseKey() {
        return 'ag-dev'
      },
      async getLaunchDarklyKeySecret() {
        return 'ld-dev'
      }
    })

    await expect(helper.getSendGridApiKey()).resolves.toBe('sg-dev')
    await expect(helper.getAgGridLicenseKey()).resolves.toBe('ag-dev')
    await expect(helper.getLaunchDarklyKeySecret()).resolves.toBe('ld-dev')
  })
})
