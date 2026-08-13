let root: HTMLDivElement | null = null
const createRoot = () => {
  //create a root element using document.createElement with happy dom
  root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
}
createRoot()
beforeEach(() => {
  // create a root element
  if (!root) createRoot()
})
afterEach(() => {
  // remove the root element from the document body
  if (root?.parentElement) root.parentElement.removeChild(root)
  root = null
})

export const mockRootElement = () => {}
