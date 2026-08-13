import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import {
  BasicSelect,
  Button,
  ListBoxItem,
  TextField,
  type ToastPosition,
  type ToastVariant
} from '@/service-design-system'
import { useToast } from '@/src/hooks/useToast'

export default observer(() => {
  const { toast } = useToast()
  const [selectedPosition, setSelectedPosition] =
    useState<ToastPosition>('top center')
  const [selectedVariant, setSelectedVariant] =
    useState<ToastVariant>('default')
  const [duration, setDuration] = useState<number>(3000)
  const [title, setTitle] = useState('Test Toast')
  const [description, setDescription] = useState(
    'This is a test toast notification'
  )

  const positions: ToastPosition[] = [
    'top left',
    'top center',
    'top right',
    'middle left',
    'center',
    'middle right',
    'bottom left',
    'bottom center',
    'bottom right'
  ]

  const variants: ToastVariant[] = [
    'default',
    'destructive',
    'success',
    'warning',
    'info',
    'loading'
  ]

  const handleShowToast = () => {
    const durationText = duration === -1 ? 'Infinite' : `${duration}ms`
    toast({
      title: `${title} (${selectedPosition})`,
      description: `${description} - Duration: ${durationText}`,
      variant: selectedVariant,
      position: selectedPosition,
      duration: duration === -1 ? Number.POSITIVE_INFINITY : duration
    })
  }

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        <div>
          <TextField
            label="Title"
            value={title}
            onChange={setTitle}
            className="w-full"
          />
        </div>

        <div>
          <TextField
            label="Description"
            value={description}
            onChange={setDescription}
            className="w-full"
          />
        </div>

        <div>
          <BasicSelect
            label="Position"
            onSelectionChange={value => {
              // Narrow the react-aria Key back to a known position instead of casting
              const position = positions.find(p => p === value)

              if (position) setSelectedPosition(position)
            }}
            className="w-full"
          >
            {positions.map(position => (
              <ListBoxItem
                key={position}
                id={position}
                textValue={position.toString()}
              >
                {position}
              </ListBoxItem>
            ))}
          </BasicSelect>
        </div>

        <div>
          <BasicSelect
            label="Variant"
            selectedKey={selectedVariant}
            onSelectionChange={value => {
              // Narrow the react-aria Key back to a known variant instead of casting
              const variant = variants.find(v => v === value)

              if (variant) setSelectedVariant(variant)
            }}
            className="w-full"
          >
            {variants.map(variant => (
              <ListBoxItem key={variant} id={variant} textValue={variant}>
                {variant}
              </ListBoxItem>
            ))}
          </BasicSelect>
        </div>

        <div>
          <BasicSelect
            label="Duration (ms)"
            selectedKey={duration.toString()}
            onSelectionChange={value => setDuration(Number(value))}
            className="w-full"
          >
            <ListBoxItem id="1000">1 second</ListBoxItem>
            <ListBoxItem id="3000">3 seconds (default)</ListBoxItem>
            <ListBoxItem id="5000">5 seconds</ListBoxItem>
            <ListBoxItem id="10000">10 seconds</ListBoxItem>
            <ListBoxItem id="-1">Infinite</ListBoxItem>
          </BasicSelect>
        </div>
      </div>
      <div className="text-center pt-2">
        <Button onPress={handleShowToast} variant="default">
          Show Toast
        </Button>
      </div>
    </div>
  )
})
