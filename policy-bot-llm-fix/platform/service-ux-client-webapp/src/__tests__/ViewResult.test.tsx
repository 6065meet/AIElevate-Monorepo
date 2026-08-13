import { ViewResult } from '../libs/ViewResult'

test('ViewResult can be instantiated', () => {
  const viewResultInstance = new ViewResult()
  expect(viewResultInstance).toBeDefined()
})
