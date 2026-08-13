import { Maximize2Icon, Minimize2Icon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import {
  Button,
  Dialog,
  Tab,
  TabList,
  TabPanel,
  Tabs
} from '@/service-design-system'
import DebugTags from './DebugTags'
import DebugToast from './DebugToast'

interface DebugTab {
  id: string
  label: string
  component: React.ComponentType
  isVisible: boolean
}

interface DebugPanelProps {
  isOpen: boolean
  onClose: () => void
}

export default observer(({ isOpen, onClose }: DebugPanelProps) => {
  const [isExpanded, setIsExpanded] = useState(false)

  const debugTabs: DebugTab[] = [
    {
      id: 'toast',
      label: 'Toast',
      component: DebugToast,
      isVisible: true
    },
    {
      id: 'tags',
      label: 'Tags',
      component: DebugTags,
      isVisible: true
    }
    // Add more tabs here as needed
  ].filter(tab => tab.isVisible)
  const [activeTab, setActiveTab] = useState(debugTabs[0]?.id || '')
  if (!isOpen) {
    return null
  }

  return (
    <Dialog
      isOpen={true}
      modal={isExpanded}
      onOpenChange={open => {
        if (!open) {
          setIsExpanded(false)
          onClose()
        }
      }}
      aria-label="Debug Panel"
      side={isExpanded ? undefined : 'bottom'}
      className={
        isExpanded
          ? 'w-[95vw] max-w-none h-[95vh] max-h-none'
          : 'p-1 max-h-[25vh] opacity-50 hover:opacity-100 transition-opacity'
      }
      contentWrapper={{ className: 'flex flex-col overflow-auto h-full' }}
      title={
        <div>
          {isExpanded && 'Debug Panel'}
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsExpanded(!isExpanded)}
            iconBefore={
              isExpanded ? (
                <Minimize2Icon size={16} />
              ) : (
                <Maximize2Icon size={16} />
              )
            }
            className="absolute top-2 right-8 z-10"
            aria-label={
              isExpanded ? 'Collapse to bottom panel' : 'Expand to full screen'
            }
          >
            {isExpanded ? 'Collapse to bottom panel' : 'Expand to full screen'}
          </Button>
        </div>
      }
    >
      <div className={isExpanded ? '' : 'pt-4 h-[25vh] overflow-auto relative'}>
        {/* Tabs */}
        <Tabs
          selectedKey={activeTab}
          onSelectionChange={key => setActiveTab(key.toString())}
        >
          <TabList aria-label="Debug Panel Tabs">
            {debugTabs.map(tab => (
              <Tab key={tab.id} id={tab.id}>
                {tab.label}
              </Tab>
            ))}
          </TabList>
          {/* Content */}

          {debugTabs.map(tab => (
            <TabPanel key={tab.id} id={tab.id}>
              {<tab.component />}
            </TabPanel>
          ))}
        </Tabs>
      </div>
    </Dialog>
  )
})
