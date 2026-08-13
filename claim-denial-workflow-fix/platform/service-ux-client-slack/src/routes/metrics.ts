import type { Request, Response } from 'express'

const metrics = async (_req: Request, res: Response) => {
  res.json({ metric: 'test' })
}

export default metrics
