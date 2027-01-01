import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AppSpecies } from '@/lib/app-species';
import { OtherSpeciesRow, SpeciesRow } from '@/species/SpeciesRow';
import { readLegacy, sliceLegacy } from '../lib/legacy-source';
import { legacyModel } from './legacy-species';

vi.mock('@/frame/navigation', () => ({ useNavigation: () => ({ open: () => undefined }) }));

const legacyRows = new Function(
  'especies',
  'olhos',
  'RARIDADE',
  'REGRAS',
  `const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => \`&#\${c.charCodeAt(0)};\`);
   ${sliceLegacy('app.js', 'const emTeste', 'const medida')}
   ${sliceLegacy('app.js', 'const retrato', 'const legendaBolinhas')}
   ${sliceLegacy('app.js', 'const marcas', '// uma linha pelo nome')}
   return { linha, linhaDeFora };`,
);

// The drawing of the eyes is compared in tests/home/eyes.test.ts.
const EYES = '<eyes/>';
const MARKS = ['linha', 'sem-canto', 'mini', 'nome', 'sub', 'marca-teste'];

/** The HTML without what only the style needs: the module classes and type="button". */
function bare(html: string): string {
  return html
    .replace(/<svg.*?<\/svg>/g, EYES)
    .replace(/ type="button"/g, '')
    .replace(/ class="([^"]*)"/g, (_, names: string) => {
      const marks = names.split(/\s+/).filter((name) => MARKS.includes(name));
      return marks.length ? ` class="${marks.join(' ')}"` : '';
    })
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)));
}

const render = (node: ReactNode) => bare(renderToStaticMarkup(node));

describe('species rows', () => {
  const rules = sliceLegacy('decisao.js', 'poucasAmostras:', 'temAnuro:');
  const limits = new Function(`return {${rules}};`)();

  it('are those of linha(), with and without popular name, in testing or not', async () => {
    const { species } = await legacyModel();
    const { linha } = legacyRows(species, () => EYES, {}, limits);
    const sample = [true, false].flatMap((named) =>
      [true, false].flatMap((testing) =>
        species
          .map((one, i) => ({ one, i }))
          .filter(({ one }) => !!one.pop === named && (one.am as number) < 10 === testing)
          .slice(0, 5),
      ),
    );
    expect(sample.length).toBe(20);

    for (const { one, i } of sample) {
      const row = createElement(SpeciesRow, { species: one as unknown as AppSpecies });
      expect(render(row)).toBe(bare(linha(i)));
    }
  });

  it('are those of linhaDeFora()', () => {
    const { linhaDeFora } = legacyRows([], () => EYES, {}, limits);
    const world = JSON.parse(readLegacy('dados/mundo.json'));
    for (const [sci, index] of world.especies.slice(0, 20) as [string, number][]) {
      const family = world.familias[index] as string;
      for (const byPhoto of [true, false]) {
        const row = createElement(OtherSpeciesRow, { sci, family, byPhoto });
        expect(render(row)).toBe(bare(linhaDeFora(sci, family, byPhoto)));
      }
    }
  });
});
