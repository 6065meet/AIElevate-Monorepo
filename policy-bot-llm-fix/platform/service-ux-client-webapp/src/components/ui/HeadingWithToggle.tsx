import { observer } from 'mobx-react-lite'
import { HeadingWithToggleSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Heading, Switch } from '@/service-design-system'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'

export default observer(
  ({
    title,
    description,
    value,
    onChange,
    isDisabled = false,
    titleTestIdKey,
    descriptionTestIdKey,
    toggleTestIdKey
  }: {
    title: string
    description: string
    value: boolean
    isDisabled?: boolean
    onChange: (value: boolean) => void
    titleTestIdKey?: string
    descriptionTestIdKey?: string
    toggleTestIdKey?: string
  }) => {
    return (
      <div
        className="flex gap-4"
        data-testid={HeadingWithToggleSelectors.container}
      >
        <div className="flex-1">
          <Heading
            level={2}
            variant="h5"
            className="flex-1"
            testIdKey={titleTestIdKey}
          >
            {title}
          </Heading>
          <SectionSubtitle testIdKey={descriptionTestIdKey}>
            {description}
          </SectionSubtitle>
        </div>
        <div className="flex-none flex items-center">
          <Switch
            isSelected={value}
            isDisabled={isDisabled}
            onChange={onChange}
            testIdKey={toggleTestIdKey}
          />
        </div>
      </div>
    )
  }
)
