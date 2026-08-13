import type { Request, Response } from 'express'

const metrics = async (req: Request, res: Response) => {
  res.json({ metric: 'test' })
}

export default metrics
