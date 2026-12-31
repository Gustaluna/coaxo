import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants';
import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '../next.config.ts';

// Next.js draws a random build id unless told otherwise, and that id ends up in file names
// and in the HTML: check-live-site.ts would never match a second build of the same commit.
describe('build id', () => {
  const buildId = () => config(PHASE_PRODUCTION_BUILD).generateBuildId?.();

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is the commit given to the build', () => {
    vi.stubEnv('NEXT_PUBLIC_BUILD_ID', 'abc1234def');
    expect(buildId()).toBe('abc1234def');
  });

  it('is the same "local" on every build with no commit', () => {
    vi.stubEnv('NEXT_PUBLIC_BUILD_ID', '');
    expect(buildId()).toBe('local');
  });
});

describe('addresses', () => {
  it('exports the app at the root of the site', () => {
    expect(config(PHASE_PRODUCTION_BUILD)).toMatchObject({
      basePath: '/coaxo',
      output: 'export',
      trailingSlash: true,
    });
  });

  it('borrows only the shared folders in development', async () => {
    const development = config(PHASE_DEVELOPMENT_SERVER);

    expect(development.output).toBeUndefined();
    expect(await development.rewrites?.()).toEqual([
      {
        source: '/coaxo/:folder(modelo|dados|cantos|fotos|fontes|icones|bichos3d|vendor)/:path*',
        destination: 'http://127.0.0.1:8000/:folder/:path*',
        basePath: false,
      },
    ]);
  });
});
