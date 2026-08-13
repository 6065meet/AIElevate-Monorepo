import { createLazyFileRoute } from '@tanstack/react-router'

export const Route = createLazyFileRoute('/email-digest-report/$reportId')({
  component: () => null
})
