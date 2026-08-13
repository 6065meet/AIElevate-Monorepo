import type { Request, Response } from 'express'
import { requireRole } from '../../middlewares/requireRole'

describe('requireRole middleware', () => {
  const mockNext = jest.fn()
  const mockStatus = jest.fn()
  const mockJson = jest.fn()
  const mockRes = {
    status: mockStatus,
    json: mockJson
  } as unknown as Response

  beforeEach(() => {
    jest.clearAllMocks()
    mockStatus.mockReturnValue(mockRes)
  })

  it('calls next() if user has one of the allowed roles', () => {
    const mockReq = {
      user: {
        user: {
          roles: ['role_admin', 'role_user']
        }
      }
    } as unknown as Request

    const middleware = requireRole('role_admin', 'role_editor')

    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).toHaveBeenCalled()
    expect(mockStatus).not.toHaveBeenCalled()
    expect(mockJson).not.toHaveBeenCalled()
  })

  it('returns 403 if user lacks required roles', () => {
    const mockReq = {
      user: {
        user: {
          roles: ['role_viewer']
        }
      }
    } as unknown as Request

    const middleware = requireRole('role_admin', 'role_editor')

    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockStatus).toHaveBeenCalledWith(403)
    expect(mockJson).toHaveBeenCalledWith({ error: 'Forbidden' })
  })

  it('returns 403 if user or roles are missing', () => {
    const mockReq = {
      user: {}
    } as unknown as Request

    const middleware = requireRole('role_admin')

    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockStatus).toHaveBeenCalledWith(403)
    expect(mockJson).toHaveBeenCalledWith({ error: 'Forbidden' })
  })

  it('works with single role as argument', () => {
    const mockReq = {
      user: {
        user: {
          roles: ['role_editor']
        }
      }
    } as unknown as Request

    const middleware = requireRole('role_editor')

    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).toHaveBeenCalled()
  })

  it('returns 403 when req.user is undefined', () => {
    const mockReq = {} as unknown as Request

    const middleware = requireRole('role_admin')
    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockStatus).toHaveBeenCalledWith(403)
    expect(mockJson).toHaveBeenCalledWith({ error: 'Forbidden' })
  })

  it('returns 403 when req.user.user is undefined', () => {
    const mockReq = {
      user: {}
    } as unknown as Request

    const middleware = requireRole('role_admin')
    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockStatus).toHaveBeenCalledWith(403)
    expect(mockJson).toHaveBeenCalledWith({ error: 'Forbidden' })
  })

  it('returns 403 when req.user.user.roles is undefined', () => {
    const mockReq = {
      user: {
        user: {}
      }
    } as unknown as Request

    const middleware = requireRole('role_admin')
    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockStatus).toHaveBeenCalledWith(403)
    expect(mockJson).toHaveBeenCalledWith({ error: 'Forbidden' })
  })

  it('returns 403 when req.user.user.roles is an empty array', () => {
    const mockReq = {
      user: {
        user: {
          roles: []
        }
      }
    } as unknown as Request

    const middleware = requireRole('role_admin')
    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockStatus).toHaveBeenCalledWith(403)
    expect(mockJson).toHaveBeenCalledWith({ error: 'Forbidden' })
  })
})
