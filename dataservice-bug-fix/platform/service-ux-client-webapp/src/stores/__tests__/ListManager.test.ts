import { ListManager } from '../ListManager'

describe('ListManager', () => {
  interface Item {
    id: string
    value: string
    createdAt: Date
  }
  const createNew = (): Item => ({
    id: 'new',
    value: '',
    createdAt: new Date('2020-01-01')
  })

  let manager: ListManager<Item>

  beforeEach(() => {
    manager = new ListManager<Item>(createNew)
  })

  it('initializes with an empty list', () => {
    expect(manager.list).toEqual([])
  })

  it('set() replaces the list with new items and generates ids', () => {
    const items = [
      { value: 'a', createdAt: new Date('2020-01-01') },
      { value: 'b', createdAt: new Date('2020-01-02') }
    ]
    manager.set(items)
    expect(manager.list.length).toBe(2)
    expect(manager.list[0].id).toBeDefined()
    expect(manager.list[0].value).toBe('a')
    expect(manager.list[1].value).toBe('b')
  })

  it('add() appends a new item', () => {
    manager.add({ value: 'foo', createdAt: new Date('2020-01-01') })
    expect(manager.list.length).toBe(1)
    expect(manager.list[0].value).toBe('foo')
  })

  it('update() updates an item by index', () => {
    manager.add({ value: 'foo', createdAt: new Date('2020-01-01') })
    manager.update(0, { value: 'bar' })
    expect(manager.list[0].value).toBe('bar')
  })

  it('remove() removes an item by index', () => {
    manager.add({ value: 'foo', createdAt: new Date('2020-01-01') })
    manager.add({ value: 'bar', createdAt: new Date('2020-01-02') })
    manager.remove(0)
    expect(manager.list.length).toBe(1)
    expect(manager.list[0].value).toBe('bar')
  })

  it('remove() creates a new item if list becomes empty', () => {
    manager.add({ value: 'foo', createdAt: new Date('2020-01-01') })
    manager.remove(0)
    expect(manager.list.length).toBe(1)
    expect(manager.list[0].id).toBe('new')
  })
})
