import { createEnvironment } from '../../../environment';

describe('createEnvironment', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
    process.env = {};
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should create an environment with config', () => {
    const env = createEnvironment();

    expect(env).toBeDefined();
    expect(env.config).toBeDefined();
    expect(typeof env.config.PORT).toBe('number');
    expect(typeof env.config.HEADLESS).toBe('boolean');
    expect(env.config.PDF_FORMAT).toBeDefined();
    expect(typeof env.config.PDF_PRINT_BACKGROUND).toBe('boolean');
    expect(env.config.PDF_MARGIN).toBeDefined();
    expect(env.config.NAVIGATION_WAIT_UNTIL).toBeDefined();
    expect(env.config.ALLOWED_DOMAINS).toBeDefined();
    expect(Array.isArray(env.config.ALLOWED_DOMAINS)).toBe(true);
  });
});
