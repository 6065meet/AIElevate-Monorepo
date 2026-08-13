import { CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import { Button, Heading, Paragraph, TextField } from '@/service-design-system'
import { OnboardingCard } from '@/src-onboarding/components/atoms/OnboardingCard'
import {
  OnboardingActionRow,
  OnboardingCardBody,
  OnboardingFieldsGrid,
  OnboardingIconButton
} from '@/src-onboarding/components/atoms/OnboardingContent'
import {
  handleContinueInitializationClick,
  handleTestConnectionClick
} from '@/src-onboarding/components/pages/datastore-credentials/handlers'
import { useStores } from '@/src-onboarding/hooks/useStores'

interface DatastoreCredentialsFormProps {
  subtitle: string
}

/**
 * Main credentials form before initialization starts.
 */
export const DatastoreCredentialsForm = observer(
  (props: DatastoreCredentialsFormProps) => {
    const { datastoreStore } = useStores()
    const [isPasswordVisible, setIsPasswordVisible] = useState(false)

    return (
      <OnboardingCard>
        <OnboardingCardBody>
          <Heading level={2} variant="h4">
            ElasticSearch credentials
          </Heading>

          <Paragraph variant="body">{props.subtitle}</Paragraph>

          <TextField
            label="Host"
            value={datastoreStore.form.getValue('host')}
            onChange={value => datastoreStore.form.setValue('host', value)}
            isInvalid={!!datastoreStore.form.getError('host')}
            errorMessage={datastoreStore.form.getError('host')}
          />

          <OnboardingFieldsGrid>
            <TextField
              label="Username"
              value={datastoreStore.form.getValue('basicUser')}
              onChange={value =>
                datastoreStore.form.setValue('basicUser', value)
              }
              isInvalid={!!datastoreStore.form.getError('basicUser')}
              errorMessage={datastoreStore.form.getError('basicUser')}
            />

            <TextField
              label="Password"
              type={isPasswordVisible ? 'text' : 'password'}
              value={datastoreStore.form.getValue('basicPass')}
              onChange={value =>
                datastoreStore.form.setValue('basicPass', value)
              }
              isInvalid={!!datastoreStore.form.getError('basicPass')}
              errorMessage={datastoreStore.form.getError('basicPass')}
              hasClearButton={false}
              itemsEnd={
                <OnboardingIconButton
                  onClick={() => {
                    setIsPasswordVisible(current => !current)
                  }}
                  aria-label={
                    isPasswordVisible ? 'Hide password' : 'Show password'
                  }
                >
                  {isPasswordVisible ? (
                    <EyeOff size={16} aria-hidden />
                  ) : (
                    <Eye size={16} aria-hidden />
                  )}
                </OnboardingIconButton>
              }
            />
          </OnboardingFieldsGrid>

          <TextField
            label="CA certificate"
            textArea
            resize="y"
            value={datastoreStore.form.getValue('caCerts')}
            onChange={value => datastoreStore.form.setValue('caCerts', value)}
            isInvalid={!!datastoreStore.form.getError('caCerts')}
            errorMessage={datastoreStore.form.getError('caCerts')}
            controlProps={{
              rows: 10,
              spellCheck: false,
              style: {
                fontFamily:
                  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'
              }
            }}
          />

          {datastoreStore.testConnectionFlags.isSuccess && (
            <Paragraph variant="body">
              <CheckCircle2 className="inline h-4 w-4 text-green-600 mr-1" />
              The connection test has been successful. You can now continue to
              the initialization step.
            </Paragraph>
          )}

          {datastoreStore.testConnectionFlags.isError && (
            <Paragraph variant="body" tone="error">
              {datastoreStore.testConnectionFlags.errorMessage}
            </Paragraph>
          )}

          <OnboardingActionRow paddingTop="md">
            <Button
              variant="outline"
              onClick={handleTestConnectionClick(datastoreStore)}
              isDisabled={datastoreStore.testConnectionFlags.isLoading}
            >
              {datastoreStore.testConnectionFlags.isLoading
                ? 'Testing...'
                : 'Test connection'}
            </Button>

            {datastoreStore.canApplyConfiguration && (
              <Button
                onClick={handleContinueInitializationClick(datastoreStore)}
              >
                Continue to initialization
              </Button>
            )}
          </OnboardingActionRow>
        </OnboardingCardBody>
      </OnboardingCard>
    )
  }
)
