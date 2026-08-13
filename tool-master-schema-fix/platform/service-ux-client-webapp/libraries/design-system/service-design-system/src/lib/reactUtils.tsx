import { Fragment, type ReactNode } from 'react'

export const renderReactNodeArray = (content: Array<ReactNode>) => {
  //possible utility function?
  if (!content.length) return null
  // create a new list with keys we can use to render the array
  const arrayWithIds: Array<{ id: number; node: ReactNode }> = content.map(
    (node, index) => {
      return {
        id: index,
        node
      }
    }
  )
  return arrayWithIds.map(({ id, node }) => {
    return <Fragment key={id}>{node}</Fragment>
  })
}
