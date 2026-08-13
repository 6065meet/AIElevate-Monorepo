import { observer } from 'mobx-react-lite'
import { Heading, Switch } from '@/service-design-system'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'

export default observer(
  ({
    title,
    description,
    value,
    onChange,
    isDisabled = false
  }: {
    title: string
    description: string
    value: boolean
    isDisabled?: boolean
    onChange: (value: boolean) => void
  }) => {
    return (
      <div className="flex gap-4">
        <div className="flex-1">
          <Heading level={2} variant="h5" className="flex-1">
            {title}
          </Heading>
          <SectionSubtitle>{description}</SectionSubtitle>
        </div>
        <div className="flex-none flex items-center">
          <Switch
            isSelected={value}
            isDisabled={isDisabled}
            onChange={onChange}
          />
        </div>
      </div>
    )
  }
)
