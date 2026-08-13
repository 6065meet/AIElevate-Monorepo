import React, { useState } from 'react'
import { BasicPicker } from './BasicPicker'

interface Option {
  id: string
  name: string
}

export const BasicPickerLabelFormatDemo = () => {
  const options: Option[] = [
    { id: '1', name: 'Apple' },
    { id: '2', name: 'Banana' },
    { id: '3', name: 'Cherry' },
    { id: '4', name: 'Durian' },
    { id: '5', name: 'Elderberry' }
  ]

  const [_selected, setSelected] = useState<Option[]>([])

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-bold">
        BasicPicker Label Formatting Examples
      </h2>

      {/* Traditional usage with string labels */}
      <div>
        <h3 className="font-medium mb-2">Traditional Format (suffix):</h3>
        <BasicPicker
          options={options}
          selectedCountLabel="selected"
          totalCountLabel="total"
          onChange={items => setSelected(items)}
        />
        <p className="mt-2 text-sm text-gray-500">
          Shows: "5 total" or "3 selected"
        </p>
      </div>

      {/* Example with callback functions for label formatting */}
      <div>
        <h3 className="font-medium mb-2">Callback Function Format:</h3>
        <BasicPicker
          options={options}
          selectedCountLabel={count => (
            <span className="flex items-center">
              Selected:{' '}
              <span className="font-bold text-green-600 mx-1">{count}</span>{' '}
              items
            </span>
          )}
          totalCountLabel={count => (
            <span className="flex items-center">
              Total options:{' '}
              <span className="font-bold text-blue-600 mx-1">{count}</span>
            </span>
          )}
          onChange={items => setSelected(items)}
        />
        <p className="mt-2 text-sm text-gray-500">
          Shows formatted labels with the counts in different positions
        </p>
      </div>

      {/* Right-to-left language example */}
      <div>
        <h3 className="font-medium mb-2">Right-to-Left Language Support:</h3>
        <BasicPicker
          options={options}
          selectedCountLabel={count => (
            <span dir="rtl" className="text-right block">
              العناصر المحددة: {count}
            </span>
          )}
          totalCountLabel={count => (
            <span dir="rtl" className="text-right block">
              إجمالي العناصر: {count}
            </span>
          )}
          onChange={items => setSelected(items)}
        />
        <p className="mt-2 text-sm text-gray-500">
          Demonstrates RTL language support with number at the end
        </p>
      </div>
    </div>
  )
}
