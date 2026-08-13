// import { UserManagementManager } from '../../managers/UserManagementManager'
// import { DataService } from '../../services/DataService'
// 
// describe('UserManagementManager', () => {
//   let manager: UserManagementManager
// 
//   beforeEach(() => {
//     jest.clearAllMocks()
//     manager = new UserManagementManager()
//   })
// 
//   describe('getRoleCounts', () => {
//     it('returns counts for roles that appear in buckets and defaults zero otherwise', async () => {
//       const roleDocs = [{ id: 'roleA' }, { id: 'roleB' }, { id: 'roleC' }]
//       const buckets = [
//         { key: 'roleA', doc_count: 3 },
//         { key: 'roleD', doc_count: 5 } // extra role not in roleDocs
//       ]
// 
//       jest
//         .spyOn(DataService.prototype, 'getDocuments')
//         .mockResolvedValue({ docs: roleDocs })
//       jest.spyOn(DataService.prototype, 'searchDocuments').mockResolvedValue({
//         aggregations: {
//           role_counts: { buckets }
//         }
//       })
// 
//       const result = await manager.getRoleCounts()
// 
//       // Only roleA gets 3, B and C default to 0. roleD is ignored.
//       expect(result).toEqual([
//         { roleId: 'roleA', userCount: 3 },
//         { roleId: 'roleB', userCount: 0 },
//         { roleId: 'roleC', userCount: 0 }
//       ])
// 
//       // Ensure we called ES with the correct size
//       expect(DataService.prototype.getDocuments).toHaveBeenCalledWith('roles')
//       expect(DataService.prototype.searchDocuments).toHaveBeenCalledWith(
//         'users',
//         {
//           size: 0,
//           aggs: {
//             role_counts: {
//               terms: { field: 'user.roles.keyword', size: roleDocs.length }
//             }
//           }
//         }
//       )
//     })
// 
//     it('returns an empty array when there are no roles', async () => {
//       jest
//         .spyOn(DataService.prototype, 'getDocuments')
//         .mockResolvedValue({ docs: [] })
//       jest.spyOn(DataService.prototype, 'searchDocuments').mockResolvedValue({
//         aggregations: {
//           role_counts: { buckets: [] }
//         }
//       })
// 
//       const result = await manager.getRoleCounts()
//       expect(result).toEqual([])
// 
//       // Even with zero roles, we still call searchDocuments with size 0
//       expect(DataService.prototype.searchDocuments).toHaveBeenCalledWith(
//         'users',
//         {
//           size: 0,
//           aggs: {
//             role_counts: {
//               terms: { field: 'user.roles.keyword', size: 0 }
//             }
//           }
//         }
//       )
//     })
// 
//     it('propagates if getDocuments throws', async () => {
//       jest
//         .spyOn(DataService.prototype, 'getDocuments')
//         .mockRejectedValue(new Error('DB error'))
// 
//       await expect(manager.getRoleCounts()).rejects.toThrow('DB error')
//     })
// 
//     it('propagates if searchDocuments throws', async () => {
//       jest
//         .spyOn(DataService.prototype, 'getDocuments')
//         .mockResolvedValue({ docs: [{ id: 'roleX' }] })
//       jest
//         .spyOn(DataService.prototype, 'searchDocuments')
//         .mockRejectedValue(new Error('Search error'))
// 
//       await expect(manager.getRoleCounts()).rejects.toThrow('Search error')
//     })
//   })
// 
//   describe('getUsersByRole', () => {
//     const mockRoleId = 'admin'
//     const mockPageSize = 10
// 
//     it('should build correct Elasticsearch query with pagination and sort params', async () => {
//       // Arrange
//       const searchSpy = jest
//         .spyOn(DataService.prototype, 'searchDocuments')
//         .mockResolvedValue({
//           hits: {
//             total: 15,
//             hits: [{ _id: 'user1' }, { _id: 'user2' }, { _id: 'user3' }]
//           }
//         })
// 
//       // Act
//       const result = await manager.getUsersByRole(
//         mockRoleId,
//         'asc',
//         3,
//         undefined
//       )
// 
//       // Assert
//       expect(searchSpy).toHaveBeenCalledWith('users', {
//         size: 4, // pageSize + 1 for look-ahead
//         sort: [{ 'user.email.keyword': { order: 'asc' } }],
//         query: { term: { 'user.roles.keyword': mockRoleId } }
//       })
// 
//       expect(result).toEqual({
//         users: ['user1', 'user2', 'user3']
//       })
//     })
// 
//     it('should include search_after when bookmark is provided', async () => {
//       // Arrange
//       const mockBookmark = 'last@example.com'
//       const searchSpy = jest
//         .spyOn(DataService.prototype, 'searchDocuments')
//         .mockResolvedValue({
//           hits: {
//             total: 20,
//             hits: [{ _id: 'user4' }, { _id: 'user5' }]
//           }
//         })
// 
//       // Act
//       await manager.getUsersByRole(mockRoleId, 'desc', 5, mockBookmark)
// 
//       // Assert
//       expect(searchSpy).toHaveBeenCalledWith('users', {
//         size: 6, // pageSize + 1
//         sort: [{ 'user.email.keyword': { order: 'desc' } }],
//         query: { term: { 'user.roles.keyword': mockRoleId } },
//         search_after: [mockBookmark]
//       })
//     })
// 
//     it('should handle pagination with more results (look-ahead)', async () => {
//       // Arrange: Create response with more hits than pageSize
//       const pageSize = 2
//       const hits = [
//         { _id: 'user1', sort: ['user1@example.com'] },
//         { _id: 'user2', sort: ['user2@example.com'] },
//         { _id: 'user3', sort: ['user3@example.com'] } // Extra hit for look-ahead
//       ]
// 
//       jest.spyOn(DataService.prototype, 'searchDocuments').mockResolvedValue({
//         hits: {
//           total: 10,
//           hits
//         }
//       })
// 
//       // Act
//       const result = await manager.getUsersByRole(
//         mockRoleId,
//         'asc',
//         pageSize,
//         undefined
//       )
// 
//       // Assert
//       expect(result).toEqual({
//         users: ['user1', 'user2'], // Only pageSize items
//         bookmark: 'user2@example.com' // From sort field of last returned hit
//       })
//     })
// 
//     it('should handle pagination with exact results (no more pages)', async () => {
//       // Arrange: Create response with exactly pageSize hits
//       const pageSize = 3
//       const hits = [{ _id: 'user1' }, { _id: 'user2' }, { _id: 'user3' }]
// 
//       jest.spyOn(DataService.prototype, 'searchDocuments').mockResolvedValue({
//         hits: {
//           total: 3,
//           hits
//         }
//       })
// 
//       // Act
//       const result = await manager.getUsersByRole(
//         mockRoleId,
//         'asc',
//         pageSize,
//         undefined
//       )
// 
//       // Assert
//       expect(result).toEqual({
//         users: ['user1', 'user2', 'user3'] // All items
//         // No bookmark since there are no more pages
//       })
//     })
// 
//     it('should handle empty search results', async () => {
//       // Arrange
//       jest.spyOn(DataService.prototype, 'searchDocuments').mockResolvedValue({
//         hits: {
//           total: 0,
//           hits: []
//         }
//       })
// 
//       // Act
//       const result = await manager.getUsersByRole(
//         mockRoleId,
//         'asc',
//         mockPageSize,
//         undefined
//       )
// 
//       // Assert
//       expect(result).toEqual({
//         users: [] // Empty users array
//       })
//     })
// 
//     it('should handle hits with missing sort property (fallback to _id)', async () => {
//       // Arrange: Create response with hits that don't have sort field
//       const pageSize = 2
//       const hits = [
//         { _id: 'user1' }, // No sort field
//         { _id: 'user2' }, // No sort field
//         { _id: 'user3' } // Extra hit for look-ahead, no sort field
//       ]
// 
//       jest.spyOn(DataService.prototype, 'searchDocuments').mockResolvedValue({
//         hits: {
//           total: 10,
//           hits
//         }
//       })
// 
//       // Act
//       const result = await manager.getUsersByRole(
//         mockRoleId,
//         'asc',
//         pageSize,
//         undefined
//       )
// 
//       // Assert
//       expect(result).toEqual({
//         users: ['user1', 'user2'],
//         bookmark: 'user2' // Fallback to _id when sort field missing
//       })
//     })
// 
//     it('should handle different total hits formats from Elasticsearch', async () => {
//       // Arrange: Create response with total as object (ES 7.x format)
//       jest.spyOn(DataService.prototype, 'searchDocuments').mockResolvedValue({
//         hits: {
//           total: { value: 5, relation: 'eq' }, // ES 7.x format
//           hits: [{ _id: 'user1' }, { _id: 'user2' }]
//         }
//       })
// 
//       // Act
//       const result = await manager.getUsersByRole(
//         mockRoleId,
//         'asc',
//         5,
//         undefined
//       )
// 
//       // Assert
//       expect(result).toEqual({
//         users: ['user1', 'user2']
//       })
//     })
// 
//     it('should handle malformed response with undefined hits', async () => {
//       // Arrange: Create response with undefined hits
//       jest.spyOn(DataService.prototype, 'searchDocuments').mockResolvedValue({
//         hits: {
//           total: 0,
//           hits: undefined
//         }
//       })
// 
//       // Act
//       const result = await manager.getUsersByRole(
//         mockRoleId,
//         'asc',
//         mockPageSize,
//         undefined
//       )
// 
//       // Assert
//       expect(result).toEqual({
//         users: [] // Should handle gracefully with empty array
//       })
//     })
// 
//     it('should propagate errors from searchDocuments', async () => {
//       // Arrange
//       jest
//         .spyOn(DataService.prototype, 'searchDocuments')
//         .mockRejectedValue(new Error('Elasticsearch error'))
// 
//       // Act & Assert
//       await expect(
//         manager.getUsersByRole(mockRoleId, 'asc', mockPageSize)
//       ).rejects.toThrow('Elasticsearch error')
//     })
//   })
// 
//   describe('bulkAction', () => {
//     const requestId = 'req-1'
//     const userId = 'user-1'
// 
//     it('calls bulkDeleteDocuments when action is delete', async () => {
//       const body = { doc_ids: ['id1', 'id2'] }
//       const resultMock = { success: true }
//       jest
//         .spyOn(DataService.prototype, 'bulkDeleteDocuments')
//         .mockResolvedValue(resultMock)
// 
//       const result = await manager.bulkAction('delete', body, requestId, userId)
//       expect(result).toBe(resultMock)
//     })
// 
//     it('calls bulkPutDocuments when action is update', async () => {
//       const body = [{ _id: 'id1', body: { user: { active: true } } }]
//       const resultMock = { updated: true }
//       jest
//         .spyOn(DataService.prototype, 'bulkPutDocuments')
//         .mockResolvedValue(resultMock)
// 
//       const result = await manager.bulkAction('update', body, requestId, userId)
//       expect(result).toBe(resultMock)
//     })
// 
//     it('throws error for unsupported action', async () => {
//       await expect(
//         manager.bulkAction('archive' as any, [], requestId, userId)
//       ).rejects.toThrow('Unsupported action: archive')
//     })
// 
//     it('propagates error from bulkDeleteDocuments', async () => {
//       const error = new Error('delete fail')
//       jest
//         .spyOn(DataService.prototype, 'bulkDeleteDocuments')
//         .mockRejectedValue(error)
//       await expect(
//         manager.bulkAction('delete', { doc_ids: ['a'] }, requestId, userId)
//       ).rejects.toThrow('delete fail')
//     })
// 
//     it('propagates error from bulkPutDocuments', async () => {
//       const error = new Error('update fail')
//       jest
//         .spyOn(DataService.prototype, 'bulkPutDocuments')
//         .mockRejectedValue(error)
//       await expect(
//         manager.bulkAction('update', [], requestId, userId)
//       ).rejects.toThrow('update fail')
//     })
//   })
// })
