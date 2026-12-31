import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import { SHARED_FOLDERS } from './src/lib/site-paths';

const base: NextConfig = {
  basePath: '/coaxo',
  trailingSlash: true,
  // The default id is random, and it goes into file names and HTML: two builds of the same
  // commit would differ, and check-live-site.ts would report every file of the new app.
  generateBuildId: () => process.env.NEXT_PUBLIC_BUILD_ID || 'local',
  agentRules: false,
  // Without this, Next.js 16.5.3 still writes an AGENTS.md with upgrade reminders.
  experimental: { agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) {
    return { ...base, output: 'export' };
  }
  // The dev server borrows the shared folders from `bash iniciar.sh` (port 8000). Only those:
  // at the same address, a catch-all would serve the legacy app.js and sw.js as if they were ours.
  return {
    ...base,
    rewrites: async () => [
      {
        source: `/coaxo/:folder(${SHARED_FOLDERS.join('|')})/:path*`,
        destination: 'http://127.0.0.1:8000/:folder/:path*',
        basePath: false,
      },
    ],
  };
}
