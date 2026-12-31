import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import NotFound, { metadata } from '@/app/not-found';

// The default 404 of Next.js renders its own <title>, which lands before or after the other
// tags from one build to the next: check-live-site.ts would report false differences.
describe('not found page', () => {
  it('leaves the title to the metadata', () => {
    expect(metadata.title).toBe('Página não encontrada · Coaxo');
    expect(renderToStaticMarkup(createElement(NotFound))).not.toContain('<title');
  });
});
