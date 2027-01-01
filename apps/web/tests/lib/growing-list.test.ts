import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GrowingList } from '@/lib/GrowingList';

function render(length: number): string {
  const items = Array.from({ length }, (_, i) => `item ${i}`);
  return renderToStaticMarkup(
    createElement(GrowingList<string>, {
      items,
      itemKey: (item) => item,
      renderItem: (item) => item,
      className: 'lista',
      id: 'especies',
    }),
  );
}

const rows = (length: number) => Array.from({ length }, (_, i) => `<li>item ${i}</li>`).join('');

describe('GrowingList', () => {
  it('starts with the first 60 items and the empty end mark', () => {
    expect(render(200)).toBe(
      `<ul class="lista" id="especies">${rows(60)}<li class="fim"></li></ul>`,
    );
  });

  it.each([0, 1, 60])('has no end mark with %i items', (length) => {
    expect(render(length)).toBe(`<ul class="lista" id="especies">${rows(length)}</ul>`);
  });

  it('has it from the 61st item on', () => {
    expect(render(61)).toContain('<li class="fim"></li>');
  });
});
