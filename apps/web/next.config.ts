import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

const base: NextConfig = {
  basePath: '/coaxo/novo',
  trailingSlash: true,
  agentRules: false,
  // Without this, Next.js 16.5.3 still writes an AGENTS.md with upgrade reminders.
  experimental: { agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) {
    return { ...base, output: 'export' };
  }
  // The dev server borrows the legacy files from `bash iniciar.sh` (port 8000).
  return {
    ...base,
    rewrites: async () => [
      { source: '/coaxo/:path*', destination: 'http://127.0.0.1:8000/:path*', basePath: false },
    ],
  };
}
