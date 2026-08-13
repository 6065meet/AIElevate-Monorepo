import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, within } from 'storybook/test'
import { AreaChart, type AreaChartProps } from './AreaChart'

export default {
  //title: 'Design System/AreaChart',
  component: AreaChart,
  argTypes: {},
  parameters: {
    docs: {
      description: {
        component:
          '`AreaChart` is a component that displays data in a two-dimensional space, with the x-axis representing time and the y-axis representing the value of the data. The area under the line is filled with color to represent the volume of data over time.'
      }
    },
    actions: {
      argTypesRegex: '^on[A-Z].*'
    }
  },
  render: (args, context) => (
    <div className="w-[400px]">
      <AreaChart
        {...args}
        data-testid={context.viewMode === 'story' ? 'AreaChart' : undefined}
      />
    </div>
  ),
  decorators: [withActions]
} satisfies Meta<typeof AreaChart>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: AreaChartProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const areaChart = canvas.getByTestId('AreaChart')
  expect(areaChart).toBeTruthy()
  expect(areaChart).toBeVisible()
  const hasLegend =
    args.showLegend === true || (args.upperLabel && args.lowerLabel)
  if (hasLegend) {
    //find the upperLabel
    if (args.upperLabel) {
      //upper label is required but let's check anyway in case that changes
      const upperLabel = canvas.getByText(args.upperLabel)
      expect(upperLabel).toBeTruthy()
      expect(upperLabel).toBeVisible()
    }
    //find the lowerLabel
    if (args.lowerLabel) {
      const lowerLabel = canvas.getByText(args.lowerLabel)
      expect(lowerLabel).toBeTruthy()
      expect(lowerLabel).toBeVisible()
    }
  }
}
export const Default: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ]
    // No yAxis prop provided, so Y-axis will not be shown by default
    // No showYAxis prop provided, so visibility is determined by presence of yAxis
  },
  play
}

export const NoLowerSeries: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    data: [
      { key: 'January', upper: 186 },
      { key: 'February', upper: 305 },
      { key: 'March', upper: 237 },
      { key: 'April', upper: 210 },
      { key: 'May', upper: 209 },
      { key: 'June', upper: 214 }
    ]
  },
  play
}

export const WithoutXAxis: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    // Hide the X axis
    showXAxis: false
  },
  play
}
export const WithDefaultYAxis: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    // Show the Y axis with default configuration
    showYAxis: true
  },
  play
}

export const WithCustomYAxis: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    // Custom YAxis configuration with advanced styling and JSX label
    yAxis: {
      label: { value: 'Visitors' },
      domain: [0, 350],
      tickFormatter: (value: any) => `${value}k`
      // Custom Y-axis style
    } as React.ComponentPropsWithoutRef<typeof AreaChart>['yAxis']
  },
  play
}

export const NoAxes: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    // Hide both axes
    showXAxis: false,
    showYAxis: false
  },
  play
}

export const AutoYAxisVisibility: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    // Custom YAxis configuration without explicitly setting showYAxis
    // This will automatically show the Y-axis because yAxis is defined
    yAxis: {
      tickCount: 4,
      domain: [0, 400],
      tickFormatter: value => `${value}k`
    }
  },
  play
}

export const WithDeepMergedXAndYAxisProps: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    // Only override the label value while keeping other label properties
    xAxis: {
      label: {
        value: 'Month'
      }
    },
    yAxis: {
      label: {
        value: 'Unique Visitors'
      }
    }
  },
  play
}

export const DifferentSizes: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    yAxis: {
      label: {
        value: 'Visitors'
      }
    },
    xAxis: {
      label: {
        value: 'Month'
      }
    }
  },
  render: args => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">Small (200px width)</h3>
        <div className="w-[200px]">
          <AreaChart {...args} data-testid="AreaChart-small" />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Medium (400px width)</h3>
        <div className="w-[400px]">
          <AreaChart {...args} data-testid="AreaChart-medium" />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Large (600px width)</h3>
        <div className="w-[600px]">
          <AreaChart {...args} data-testid="AreaChart-large" />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Full Width</h3>
        <div className="w-full">
          <AreaChart {...args} data-testid="AreaChart-full" />
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'fullscreen'
  }
}

export const LegendVisibility: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ]
  },
  render: args => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">With Legend (Default)</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            showLegend={true}
            data-testid="AreaChart-with-legend"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Without Legend</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            showLegend={false}
            data-testid="AreaChart-without-legend"
          />
        </div>
      </div>
    </div>
  )
}

export const LegendAlignment: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    showLegend: true
  },
  render: args => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">Legend Aligned Left</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendAlign="left"
            data-testid="AreaChart-legend-left"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Legend Aligned Center (Default)
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendAlign="center"
            data-testid="AreaChart-legend-center"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Legend Aligned Right</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendAlign="right"
            data-testid="AreaChart-legend-right"
          />
        </div>
      </div>
    </div>
  )
}

export const LegendVerticalAlignment: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    showLegend: true
  },
  render: args => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">
          Legend Vertically Aligned Top
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendVerticalAlign="top"
            data-testid="AreaChart-legend-top"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Legend Vertically Aligned Middle
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendVerticalAlign="middle"
            data-testid="AreaChart-legend-middle"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Legend Vertically Aligned Bottom (Default)
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendVerticalAlign="bottom"
            data-testid="AreaChart-legend-bottom"
          />
        </div>
      </div>
    </div>
  )
}

export const CombinedLegendPositions: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    showLegend: true
  },
  render: args => (
    <div className="grid grid-cols-3 gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">Top Left</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="left"
            legendVerticalAlign="top"
            data-testid="AreaChart-top-left"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Top Center</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="center"
            legendVerticalAlign="top"
            data-testid="AreaChart-top-center"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Top Right</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="right"
            legendVerticalAlign="top"
            data-testid="AreaChart-top-right"
          />
        </div>
      </div>

      <div className="p-1 border border-red-600 border-dashed">
        <h3 className="text-lg font-medium mb-2">Middle Left (UNSUPPORTED)</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="left"
            legendVerticalAlign="middle"
            data-testid="AreaChart-middle-left"
          />
        </div>
      </div>

      <div className="p-1 border border-orange-200 border-dashed">
        <h3 className="text-lg font-medium mb-2">Middle Center (WEIRD)</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="center"
            legendVerticalAlign="middle"
            data-testid="AreaChart-middle-center"
          />
        </div>
      </div>

      <div className="p-1 border border-red-600 border-dashed">
        <h3 className="text-lg font-medium mb-2">Middle Right (UNSUPPORTED)</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="right"
            legendVerticalAlign="middle"
            data-testid="AreaChart-middle-right"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Bottom Left</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="left"
            legendVerticalAlign="bottom"
            data-testid="AreaChart-bottom-left"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Bottom Center (Default)</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="center"
            legendVerticalAlign="bottom"
            data-testid="AreaChart-bottom-center"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Bottom Right</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="right"
            legendVerticalAlign="bottom"
            data-testid="AreaChart-bottom-right"
          />
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'fullscreen'
  }
}

export const isLegendReversedDemo: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    showLegend: true
  },
  render: args => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">
          Normal Legend Order (Default)
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            isLegendReversed={false}
            data-testid="AreaChart-normal-legend"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Reversed Legend Order</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            isLegendReversed={true}
            data-testid="AreaChart-reversed-legend"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-8">
        <div>
          <h3 className="text-lg font-medium mb-2">
            Left Aligned, Normal Order
          </h3>
          <div className="w-[300px]">
            <AreaChart
              {...args}
              legendAlign="left"
              isLegendReversed={false}
              data-testid="AreaChart-left-normal"
            />
          </div>
        </div>
        <div>
          <h3 className="text-lg font-medium mb-2">
            Left Aligned, Reversed Order
          </h3>
          <div className="w-[300px]">
            <AreaChart
              {...args}
              legendAlign="left"
              isLegendReversed={true}
              data-testid="AreaChart-left-reversed"
            />
          </div>
        </div>
        <div>
          <h3 className="text-lg font-medium mb-2">
            Right Aligned, Normal Order
          </h3>
          <div className="w-[300px]">
            <AreaChart
              {...args}
              legendAlign="right"
              isLegendReversed={false}
              data-testid="AreaChart-right-normal"
            />
          </div>
        </div>
        <div>
          <h3 className="text-lg font-medium mb-2">
            Right Aligned, Reversed Order
          </h3>
          <div className="w-[300px]">
            <AreaChart
              {...args}
              legendAlign="right"
              isLegendReversed={true}
              data-testid="AreaChart-right-reversed"
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export const LegendCustomStyling: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    showLegend: true
  },
  render: args => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">Default Legend Style</h3>
        <div className="w-[400px]">
          <AreaChart {...args} data-testid="AreaChart-default-legend-style" />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Custom Legend Style (Bold, Italic)
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendClassName="font-bold italic"
            data-testid="AreaChart-custom-legend-style-1"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Custom Legend Style (Text Color)
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendClassName="text-blue-600 dark:text-blue-400"
            data-testid="AreaChart-custom-legend-style-2"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Custom Legend Style (Border and Padding)
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendClassName="border border-gray-200 dark:border-gray-700 p-2 rounded-md"
            data-testid="AreaChart-custom-legend-style-3"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Combined Custom Styles</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendClassName="font-semibold text-emerald-600 dark:text-emerald-400 bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-full"
            data-testid="AreaChart-custom-legend-style-4"
          />
        </div>
      </div>
    </div>
  )
}

export const LegendPositionAndStyling: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    showLegend: true
  },
  render: args => (
    <div className="grid grid-cols-3 gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">Top Left + Bold</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="left"
            legendVerticalAlign="top"
            legendClassName="font-bold"
            data-testid="AreaChart-top-left-bold"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Top Center + Underline</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="center"
            legendVerticalAlign="top"
            legendClassName="underline"
            data-testid="AreaChart-top-center-underline"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Top Right + Italic</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="right"
            legendVerticalAlign="top"
            legendClassName="italic"
            data-testid="AreaChart-top-right-italic"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Bottom Left + Text Color</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="left"
            legendVerticalAlign="bottom"
            legendClassName="text-purple-600 dark:text-purple-400"
            data-testid="AreaChart-bottom-left-color"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Bottom Center + Background</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="center"
            legendVerticalAlign="bottom"
            legendClassName="bg-gray-100 dark:bg-gray-800 rounded-md px-2"
            data-testid="AreaChart-bottom-center-bg"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Bottom Right + Border</h3>
        <div className="w-[300px]">
          <AreaChart
            {...args}
            legendAlign="right"
            legendVerticalAlign="bottom"
            legendClassName="border border-gray-200 dark:border-gray-700 rounded-md px-2"
            data-testid="AreaChart-bottom-right-border"
          />
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'fullscreen'
  }
}

export const LegendSwatchStyling: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    showLegend: true
  },
  render: args => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">
          Default Legend Swatch Style
        </h3>
        <div className="w-[400px]">
          <AreaChart {...args} data-testid="AreaChart-default-swatch" />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Rounded Legend Swatches</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendSwatchClassName="rounded-full"
            data-testid="AreaChart-rounded-swatch"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Larger Legend Swatches</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendSwatchClassName="h-3 w-3"
            data-testid="AreaChart-large-swatch"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Custom Border on Legend Swatches
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendSwatchClassName="border border-gray-400 dark:border-gray-600"
            data-testid="AreaChart-bordered-swatch"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Styled Legend Swatches with Shadow
        </h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            legendSwatchClassName="h-3 w-3 rounded-md shadow-sm"
            data-testid="AreaChart-shadow-swatch"
          />
        </div>
      </div>
    </div>
  )
}

export const CombinedLegendAndSwatchStyling: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    showLegend: true
  },
  render: args => (
    <div className="grid grid-cols-2 gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">
          Styled Legend with Styled Swatches
        </h3>
        <div className="w-[350px]">
          <AreaChart
            {...args}
            legendClassName="font-semibold bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-md"
            legendSwatchClassName="h-3 w-3 rounded-full"
            data-testid="AreaChart-styled-legend-and-swatch"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Top Position + Custom Swatches
        </h3>
        <div className="w-[350px]">
          <AreaChart
            {...args}
            legendVerticalAlign="top"
            legendSwatchClassName="h-3 w-6 rounded-sm"
            data-testid="AreaChart-top-legend-custom-swatch"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Left Align + Diamond Swatches
        </h3>
        <div className="w-[350px]">
          <AreaChart
            {...args}
            legendAlign="left"
            legendSwatchClassName="h-3 w-3 rotate-45"
            data-testid="AreaChart-left-legend-diamond-swatch"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">
          Right Align + Thin Bar Swatches
        </h3>
        <div className="w-[350px]">
          <AreaChart
            {...args}
            legendAlign="right"
            legendSwatchClassName="h-4 w-1.5 rounded-none"
            data-testid="AreaChart-right-legend-bar-swatch"
          />
        </div>
      </div>
    </div>
  )
}

export const AnimationControl: StoryObj<typeof AreaChart> = {
  args: {
    upperLabel: 'Desktop',
    lowerLabel: 'Mobile',
    data: [
      { key: 'January', upper: 186, lower: 80 },
      { key: 'February', upper: 305, lower: 200 },
      { key: 'March', upper: 237, lower: 120 },
      { key: 'April', upper: 210, lower: 190 },
      { key: 'May', upper: 209, lower: 130 },
      { key: 'June', upper: 214, lower: 140 }
    ],
    yAxis: {
      label: {
        value: 'Visitors'
      }
    }
  },
  render: args => (
    <div className="flex flex-col gap-8">
      <div>
        <h3 className="text-lg font-medium mb-2">With Animation (Default)</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            isAnimationActive={true}
            data-testid="AreaChart-with-animation"
          />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Without Animation</h3>
        <div className="w-[400px]">
          <AreaChart
            {...args}
            isAnimationActive={false}
            data-testid="AreaChart-without-animation"
          />
        </div>
      </div>

      <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          <strong>Note:</strong> The difference between animated and
          non-animated charts is most visible when the chart first loads or when
          data changes. Animated charts will smoothly transition areas from zero
          to their final values, while non-animated charts appear instantly.
        </p>
      </div>
    </div>
  )
}
