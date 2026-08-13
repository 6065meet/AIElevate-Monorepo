import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  IconaAileavateRev,
  IconaAilevate,
  IconaCircleAlert,
  IconaDentistry,
  IconaGoogle,
  IconaHealthAlert,
  IconaLocalAtm,
  IconaMedicalServices,
  IconaMicrosoft,
  IconaPayments,
  IconaScrollCheck,
  IconaShieldPlus,
  IconaSparkle
} from './index'

const meta: Meta = {
  title: 'Icons/Custom Icons',
  parameters: {
    layout: 'centered'
  }
}

export default meta
type Story = StoryObj

export const AllIcons: Story = {
  render: () => (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8 p-8">
      <div className="flex flex-col items-center gap-2">
        <IconaAilevate className="w-16 h-16" />
        <span className="text-sm text-center">Ailevate</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaAileavateRev className="w-16 h-16" />
        <span className="text-sm text-center">Ailevate Rev</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaCircleAlert className="w-16 h-16" />
        <span className="text-sm text-center">Circle Alert</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaGoogle className="w-16 h-16" />
        <span className="text-sm text-center">Google</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaHealthAlert className="w-16 h-16" />
        <span className="text-sm text-center">Health Alert</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaMicrosoft className="w-16 h-16" />
        <span className="text-sm text-center">Microsoft</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaScrollCheck className="w-16 h-16" />
        <span className="text-sm text-center">Scroll Check</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaDentistry className="w-16 h-16" />
        <span className="text-sm text-center">Dentistry</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaMedicalServices className="w-16 h-16" />
        <span className="text-sm text-center">Medical Services</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaLocalAtm className="w-16 h-16" />
        <span className="text-sm text-center">Local ATM</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaPayments className="w-16 h-16" />
        <span className="text-sm text-center">Payments</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaSparkle className="w-16 h-16" />
        <span className="text-sm text-center">Sparkle</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconaShieldPlus className="w-16 h-16" />
        <span className="text-sm text-center">Shield Plus</span>
      </div>
    </div>
  )
}

export const ScrollCheckIcon: Story = {
  render: () => (
    <div className="flex flex-col items-center gap-4 p-8">
      <h3 className="text-lg font-semibold">Scroll Check Icon</h3>
      <p className="text-sm text-gray-600 dark:text-gray-400 max-w-md text-center">
        Custom icon for True Pay navigation. Shows a document/scroll with a
        checkmark.
      </p>
      <div className="flex gap-8 items-center">
        <div className="flex flex-col items-center gap-2">
          <IconaScrollCheck className="w-8 h-8" />
          <span className="text-xs">Small (32px)</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <IconaScrollCheck className="w-16 h-16" />
          <span className="text-xs">Medium (64px)</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <IconaScrollCheck className="w-24 h-24" />
          <span className="text-xs">Large (96px)</span>
        </div>
      </div>
      <div className="flex gap-4 mt-4">
        <div className="flex flex-col items-center gap-2">
          <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded">
            <IconaScrollCheck className="w-12 h-12 text-blue-600" />
          </div>
          <span className="text-xs">Blue</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded">
            <IconaScrollCheck className="w-12 h-12 text-green-600" />
          </div>
          <span className="text-xs">Green</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded">
            <IconaScrollCheck className="w-12 h-12 text-orange-600" />
          </div>
          <span className="text-xs">Orange</span>
        </div>
      </div>
    </div>
  )
}

export const WithNavigationContext: Story = {
  render: () => (
    <div className="flex flex-col gap-4 p-8">
      <h3 className="text-lg font-semibold mb-2">Navigation Menu Example</h3>
      <div className="flex flex-col gap-2 w-64 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
        <button
          type="button"
          className="flex items-center gap-3 px-3 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <IconaScrollCheck className="w-4 h-4 inline" />
          <span>True Pay</span>
        </button>
        <button
          type="button"
          className="flex items-center gap-3 px-3 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <IconaHealthAlert className="w-4 h-4 inline" />
          <span>Health Status</span>
        </button>
        <button
          type="button"
          className="flex items-center gap-3 px-3 py-2 rounded bg-orange-100 dark:bg-orange-900 text-orange-900 dark:text-orange-100"
        >
          <IconaScrollCheck className="w-4 h-4 inline" />
          <span>True Pay (Selected)</span>
        </button>
      </div>
    </div>
  )
}
