import { env } from 'node:process'
import { zocker } from 'zocker'
import type { ZodSchema, z } from 'zod'
import { getSchemaName } from '../../utils/logging/getSchemaName'

/**
 * Creates a single fixture based on the provided Zod schema.
 */
export function createFixture<T extends ZodSchema>(
  schema: T,
  options: {
    seedd?: number
    randomizeFixtureValues?: boolean
  } = {}
): z.infer<T> {
  const fixture = createFixtures(schema, {
    ...options,
    count: 1
  })[0]

  return fixture
}

/**
 * Creates an array of fixtures based on the provided Zod array schema.
 */
export function createFixtures<T extends ZodSchema>(
  schema: T,
  options: {
    seed?: number
    randomizeFixtureValues?: boolean
    count?: number
  } = {}
): z.infer<T>[] {
  const {
    seed = 123,
    randomizeFixtureValues = env.RANDOM_FIXTURE_VALUES === 'true',
    count = 3
  } = options

  const zckr = randomizeFixtureValues
    ? zocker(schema)
    : zocker(schema).setSeed(seed)

  if (randomizeFixtureValues) {
    console.log(
      `😈 RUNNING WILD 😈 Generating random fixture values for ${getSchemaName(schema)}...`
    )
  }

  return zckr.generateMany(count) as z.infer<T>[]
}

export { zocker }
