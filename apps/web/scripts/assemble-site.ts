// Joins apps/legacy and the exported new app into _site/. See "Programas" in the spec.

export type AssembleOptions = {
  legacyDir: string;
  webDir: string;
  destDir: string;
};

export async function assembleSite(_options: AssembleOptions): Promise<void> {
  throw new Error('assemble-site is not implemented yet (P3).');
}

// P3: call assembleSite when run from the command line.
if (import.meta.main) {
  console.error('assemble-site is not implemented yet (P3).');
  process.exitCode = 1;
}
