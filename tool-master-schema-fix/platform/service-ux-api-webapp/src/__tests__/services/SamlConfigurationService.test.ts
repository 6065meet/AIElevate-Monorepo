import { ValidationError } from '@/library-common-resources/errors/exceptions'
import { SamlAuthenticationConfigPutSchema } from '@/library-common-resources/validators/domains/Login/entities'
import { TestUtils } from '@/src/lib/tests/TestUtils'
import type {
  ImportMetadataFilePayload,
  ImportMetadataUrlPayload
} from '@/src/types/saml'

describe('SamlConfigurationService', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const samlConfigurationService = testEnvironment.samlConfigurationService

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
  })

  it.each([
    'http://idp.example.com/metadata',
    'https://127.0.0.1/metadata',
    'https://169.254.169.254/metadata',
    'https://[::1]/metadata'
  ])('rejects unsafe metadata URL %s before making a request', async metadataUrl => {
    const payload = {
      metadata_url: metadataUrl
    } satisfies ImportMetadataUrlPayload

    await expect(
      samlConfigurationService.importMetadataFromUrl(payload)
    ).rejects.toBeInstanceOf(ValidationError)
  })

  it('does not accept an SP private key in persisted SAML configuration', () => {
    const parsed = SamlAuthenticationConfigPutSchema.safeParse({
      sp_private_key: '-----BEGIN PRIVATE KEY-----'
    })

    expect(parsed.success).toBe(false)
  })

  it('imports values from the selected IdP descriptor', async () => {
    const payload = {
      metadata_xml: `
        <md:EntitiesDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata">
          <md:EntityDescriptor entityID="https://sp.example.com">
            <md:SPSSODescriptor />
          </md:EntityDescriptor>
          <md:EntityDescriptor entityID="https://idp.example.com">
            <md:IDPSSODescriptor>
              <md:SingleSignOnService
                Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect"
                Location="https://idp.example.com/sso"
              />
              <md:KeyDescriptor>
                <ds:KeyInfo xmlns:ds="http://www.w3.org/2000/09/xmldsig#">
                  <ds:X509Data>
                    <ds:X509Certificate>MIIC TEST CERTIFICATE</ds:X509Certificate>
                  </ds:X509Data>
                </ds:KeyInfo>
              </md:KeyDescriptor>
            </md:IDPSSODescriptor>
          </md:EntityDescriptor>
        </md:EntitiesDescriptor>
      `
    } satisfies ImportMetadataFilePayload

    await expect(
      samlConfigurationService.importMetadataFromFile(payload)
    ).resolves.toEqual({
      entity_id: 'https://idp.example.com',
      sso_url: 'https://idp.example.com/sso',
      slo_url: null,
      certificate: 'MIICTESTCERTIFICATE'
    })
  })

  it('does not accept metadata fields embedded in comments', async () => {
    const payload = {
      metadata_xml: `
        <!--
          <md:EntityDescriptor entityID="https://attacker.example.com">
            <md:IDPSSODescriptor>
              <md:SingleSignOnService Location="https://attacker.example.com/sso" />
            </md:IDPSSODescriptor>
          </md:EntityDescriptor>
        -->
        <md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" entityID="https://sp.example.com">
          <md:SPSSODescriptor />
        </md:EntityDescriptor>
      `
    } satisfies ImportMetadataFilePayload

    await expect(
      samlConfigurationService.importMetadataFromFile(payload)
    ).rejects.toBeInstanceOf(ValidationError)
  })
})
