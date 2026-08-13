export function dragAndDropColumns(column1: string, column2: string) {
  cy.wait(3000)

  cy.get(column1).then($source => {
    cy.get(column2).then($target => {
      const source = $source[0].getBoundingClientRect()
      const target = $target[0].getBoundingClientRect()

      cy.wrap($source)
        .trigger('mousedown', {
          button: 0,
          force: true,
          clientX: source.left + 10,
          clientY: source.top + 10
        })
        .wait(100)
        .trigger('mousemove', { force: true, clientX: target.left + 10, clientY: target.top + 10 })
        .wait(100)
        .trigger('mouseup', { force: true })
    })
  })
}

export function validateOrderByIndex(
  firstColumnLocator: string,
  secondColumnLocator: string,
  expectedOrder: [string, string]
) {
  cy.get(firstColumnLocator)
    .invoke('text')
    .then(firstText => {
      cy.get(secondColumnLocator)
        .invoke('text')
        .then(secondText => {
          const clean = (text: string) => text.replace(/[0-9]/g, '').trim()

          const actualOrder = [clean(firstText), clean(secondText)]

          expect(actualOrder).to.deep.eq(expectedOrder)
        })
    })
}

export function staticWait(wait: number) {
  cy.wait(wait * 1000)
}

export function increaseColumnWidth(columnName: string) {
  cy.contains('.ag-header-cell-text', columnName)
    .closest('.ag-header-cell')
    .find('.ag-header-cell-resize')
    .then($resize => {
      const rect = $resize[0].getBoundingClientRect()

      cy.wrap($resize).trigger('mousedown', {
        button: 0,
        clientX: rect.right,
        clientY: rect.top + rect.height / 2,
        force: true
      })

      cy.get('body').trigger('mousemove', {
        button: 0,
        clientX: rect.right + 150,
        clientY: rect.top + rect.height / 2,
        force: true
      })

      cy.get('body').trigger('mouseup', { force: true })
    })
}
