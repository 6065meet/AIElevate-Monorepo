/**
 * Generated Zod validator for master_schema/entities/physical_exam.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const physicalExam = z
  .object({
    ExamFindings: z.string().describe('Examination findings').optional(),
    ExamName: z.string().describe('Examination name').optional(),
    ExamResult: z.string().describe('Examination result').optional(),
    create_timestamp: z
      .string()
      .describe('Record creation timestamp')
      .optional()
  })
  .describe('Physical examination record')
