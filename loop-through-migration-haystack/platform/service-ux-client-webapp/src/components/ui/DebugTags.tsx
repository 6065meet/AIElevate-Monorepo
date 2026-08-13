import { observer } from 'mobx-react-lite'
import {
  BASIC_TAG_SHAPES,
  BASIC_TAG_SIZES,
  BASIC_TAG_VARIANTS,
  BasicTag,
  BasicTagGroup
} from '@/service-design-system'

// Use the design system's exported constants
const SIZES = Object.keys(BASIC_TAG_SIZES) as Array<
  keyof typeof BASIC_TAG_SIZES
>
const VARIANTS = Object.keys(BASIC_TAG_VARIANTS) as Array<
  keyof typeof BASIC_TAG_VARIANTS
>
const SHAPES = Object.keys(BASIC_TAG_SHAPES) as Array<
  keyof typeof BASIC_TAG_SHAPES
>

type Size = keyof typeof BASIC_TAG_SIZES

export default observer(() => {
  return (
    <div className="p-6 space-y-6">
      {/* All combinations grid */}
      <div className="space-y-4">
        <div className="grid gap-4">
          {VARIANTS.map(variant => (
            <div key={variant} className="space-y-2">
              <h4 className="font-medium text-sm">{variant} variant:</h4>
              {SHAPES.map(shape => (
                <div key={shape} className="flex gap-2 items-center">
                  <p>
                    <strong className="text-xl">{shape}:</strong>
                  </p>
                  <BasicTagGroup
                    items={SIZES.map(size => ({
                      id: `${variant}-${shape}-${size}`
                    }))}
                  >
                    {item => (
                      <BasicTag
                        key={item.id}
                        size={item.id.split('-')[2] as Size}
                        variant={variant}
                        shape={shape}
                        textValue={item.id.split('-')[2]}
                      >
                        {item.id.split('-')[2]}
                      </BasicTag>
                    )}
                  </BasicTagGroup>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})
