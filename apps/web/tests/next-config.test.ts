import { PHASE_PRODUCTION_BUILD } from 'next/constants';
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
