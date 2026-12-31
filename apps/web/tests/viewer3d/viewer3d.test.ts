import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Viewer3d } from '@/viewer3d/Viewer3d';

const html = (size?: 'regular' | 'wide' | 'scale' | 'pair') =>
  renderToStaticMarkup(
    createElement(Viewer3d, {
      mark: 'trio',
      label: 'Um sapo',
      items: [{ name: 'sapo', mm: 60 }],
      size,
    }),
  );

describe('Viewer3d', () => {
  it('has the marks, label and hint of palco()', () => {
    expect(html()).toContain('data-palco="trio"');
    expect(html()).toContain('tabindex="0" role="img" aria-label="Um sapo. Arraste para girar"');
    expect(html()).toMatch(/<p class="[^"]*gire" aria-hidden="true">Arraste para girar<\/p>/);
  });

  it('carries the classes of each size as marks', () => {
    expect(html()).toMatch(/class="\S+ palco"/);
    expect(html('wide')).toMatch(/ largo"/);
    expect(html('scale')).toMatch(/ escala"/);
    expect(html('pair')).toMatch(/ escala dois"/);
  });
});
