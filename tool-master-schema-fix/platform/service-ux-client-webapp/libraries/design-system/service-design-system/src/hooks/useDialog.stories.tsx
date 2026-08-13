import { Button } from '@/service-design-system/index'
import { useDialog } from './useDialog'

export default {
  title: 'Hooks/useDialog',
  component: useDialog
}

export const Confirm = () => {
  const { showConfirm, DialogPortal } = useDialog()

  const handleClick = async () => {
    try {
      await showConfirm('Are you sure you want to continue?')
      console.log('Confirmed!')
    } catch (_e) {
      console.log('Cancelled!')
    }
  }

  return (
    <>
      <Button onClick={handleClick}>Open Confirm Dialog</Button>
      {DialogPortal}
    </>
  )
}

Confirm.storyName = 'confirm'

export const ConfirmWithCustomOptions = () => {
  const { showConfirm, DialogPortal } = useDialog()

  const handleClick = async () => {
    try {
      await showConfirm('Delete this item?', {
        confirmLabel: 'Delete',
        cancelLabel: 'Cancel',
        title: 'Delete Item'
      })
      console.log('Item deleted!')
    } catch (_e) {
      console.warn('Delete cancelled!')
    }
  }

  return (
    <>
      <Button onClick={handleClick}>Open Danger Dialog</Button>
      {DialogPortal}
    </>
  )
}

ConfirmWithCustomOptions.storyName = 'confirm: customized'

export const Alert = () => {
  const { showAlert, AlertPortal } = useDialog()

  const handleClick = async () => {
    await showAlert('This is an alert!')
    console.log('Alert closed!')
  }

  return (
    <>
      <Button onClick={handleClick}>Open Alert Dialog</Button>
      {AlertPortal}
    </>
  )
}

Alert.storyName = 'alert'

export const AlertWithCustomOptions = () => {
  const { showAlert, AlertPortal } = useDialog()

  const handleClick = async () => {
    await showAlert('Something went wrong.', {
      title: 'Error',
      okLabel: 'Understood'
    })
    console.log('Error alert closed!')
  }

  return (
    <>
      <Button onClick={handleClick}>Open Error Alert</Button>
      {AlertPortal}
    </>
  )
}

AlertWithCustomOptions.storyName = 'alert: customized'

export const CustomDialog = () => {
  const { showDialog, DialogCustomPortal } = useDialog()

  const handleClick = async () => {
    await showDialog(
      <div style={{ minWidth: 300 }}>
        <h2>Custom Dialog Content</h2>
        <p>
          This is a fully custom dialog body. You can put any React nodes here.
        </p>
      </div>,
      {
        title: 'Custom Dialog',
        footerCloseButtonLabel: 'Close'
        // You can add more DialogProps here as needed
      }
    )
    console.log('Dialog closed!')
  }

  return (
    <>
      <Button onClick={handleClick}>Open Custom Dialog</Button>
      {DialogCustomPortal}
    </>
  )
}

CustomDialog.storyName = 'custom dialog'
