// The texts of the import and its first sheet. The other steps need a browser: e2e/import.spec.ts.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ImportSheet } from '@/backup/ImportSheet';
import * as texts from '@/backup/import-texts';
import type { PlanCounts } from '@/backup/merge-plan';
import type { ValidBackup } from '@/backup/validate';

vi.mock('@/frame/navigation', () => ({
  useNavigation: () => ({ current: { tela: 'ouvir', n: 0 }, open: () => undefined }),
}));
vi.mock('@/frame/toast', () => ({ useToast: () => () => undefined }));

const backup = (more: Partial<ValidBackup> = {}): ValidBackup => ({
  createdAt: Date.UTC(2026, 11, 20, 12),
  parts: { total: 1, present: [1] },
  records: [],
  photos: [],
  encounters: [],
  lessons: [],
  taught: [],
  heldSpecies: [],
  preferences: {},
  covers: {},
  missing: [],
  leftOut: {},
  trimmed: {},
  ...more,
});

const count = (total: number, added: number) => ({ total, added, here: total - added });
const counts = (more: Partial<PlanCounts>): PlanCounts => ({
  fichas: count(0, 0),
  sons: count(0, 0),
  fotos: count(0, 0),
  encontros: count(0, 0),
  licoes: count(0, 0),
  ensinadas: count(0, 0),
  covers: count(0, 0),
  ...more,
});

describe('ImportSheet', () => {
  it('asks for the file, with the texts of the spec', () => {
    const html = renderToStaticMarkup(createElement(ImportSheet));
    for (const text of [
      'Importar um álbum',
      texts.INTRO,
      texts.SAME_BROWSER,
      texts.TRUST,
      'Escolher o arquivo',
      texts.ALL_PARTS,
      'Fechar',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('accept=".zip,application/zip"');
    expect(html).toContain('multiple=""');
  });
});

describe('the counts', () => {
  const file = backup({
    lessons: [
      { sci: 'A b', quando: 1, origem: '', x: new Float32Array() },
      { sci: 'A b', quando: 2, origem: '', x: new Float32Array() },
    ],
  });

  it('say what there is and how much is new, in the singular and the plural', () => {
    const found = counts({
      encontros: count(34, 30),
      fichas: count(1, 1),
      sons: count(2, 0),
      fotos: count(1, 0),
      licoes: count(2, 2),
    });
    expect(texts.contentLines(file, found)).toEqual([
      '34 encontros no álbum, 30 novos',
      '1 registro, 1 novo',
      '2 gravações, nenhuma nova',
      '1 foto, nenhuma nova',
      '2 cantos ensinados, de 1 espécie, 2 novos',
    ]);
    expect(texts.enteredLines(file, found)).toEqual([
      '30 encontros no álbum',
      '1 registro',
      '2 cantos ensinados, de 1 espécie',
    ]);
    expect(texts.hereLines(file, found)).toEqual(['4 encontros no álbum', '2 gravações', '1 foto']);
  });

  it('leaves out what is zero', () => {
    expect(texts.contentLines(file, counts({}))).toEqual([]);
  });
});

describe('the warnings', () => {
  it('names the parts that are missing', () => {
    expect(texts.notices(backup({ parts: { total: 3, present: [1, 3] } }))).toEqual([
      'Falta a parte 2 de 3. Os sons e as fotos dela não entram agora. Quando achar o arquivo, importe de novo: só entra o que falta.',
    ]);
    expect(texts.notices(backup({ parts: { total: 3, present: [2] } }))[0]).toBe(
      'Faltam as partes 1 e 3 de 3. Os sons e as fotos delas não entram agora. Quando achar os arquivos, importe de novo: só entra o que falta.',
    );
  });

  it('tells what the export could not read, once for each item', () => {
    const missing = [
      { store: 'sons' as const, key: 1 },
      { store: 'fotos' as const, key: 2 },
      { store: 'fotos' as const, key: 2 },
      { store: 'fotos' as const, key: 3 },
    ];
    expect(texts.notices(backup({ missing }))).toEqual([
      'Quando o arquivo foi feito, não deu para ler 1 gravação e 2 fotos.',
    ]);
  });

  it('counts the damaged items and the damaged fields', () => {
    expect(
      texts.notices(
        backup({
          leftOut: { fichas: 1, fotos: 2, ensinadas: 2 },
          trimmed: { encontros: 1, fichas: 2 },
        }),
      ),
    ).toEqual([
      '1 registro estava estragado no arquivo e ficou de fora.',
      '2 fotos estavam estragadas no arquivo e ficaram de fora.',
      'O que o app aprendeu de 2 espécies estava estragado no arquivo e ficou de fora.',
      '1 encontro entrou sem um dado que estava estragado.',
      '2 registros entraram sem um dado que estava estragado.',
    ]);
  });
});

it('adds the hint of one part at a time only when there are parts', () => {
  expect(texts.noSpaceText(1)).toBe(
    'Não há espaço neste aparelho para tudo isto. Nada foi importado.',
  );
  expect(texts.noSpaceText(2)).toBe(
    'Não há espaço neste aparelho para tudo isto. Nada foi importado. Tente uma parte de cada vez.',
  );
});
