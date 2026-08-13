import { join } from 'path';
import { config } from 'dotenv';

// Only load environment variables from test.env if not running in a test that explicitly sets them
beforeAll(() => {
  console.log('Jest setup running...');
  
  // Don't load test.env if we're in a test that's setting its own environment variables
  if (process.env.SKIP_TEST_ENV !== 'true') {
    config({ path: join(__dirname, 'test.env') });
    console.log('Loaded environment config from test.env');
  } else {
    console.log('Skipping test.env loading as requested by test');
  }
});

// This will run after all tests
afterAll(() => {
  console.log('Tests completed');
});
