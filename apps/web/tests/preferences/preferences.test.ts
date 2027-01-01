import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const DEFAULTS = {
  lugar: null,
  sensibilidade: 'normal',
  vermelha: false,
  teste: true,
  pais: null,
  escopo: 'aqui',
};
const NAMES = ['lugar', 'sensibilidade', 'vermelha', 'teste', 'pais', 'escopo'] as const;
const RECIFE = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };

let stored: Map<string, string>;

function fakeStorage() {
  return {
    getItem: vi.fn((key: string) => stored.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      stored.set(key, value);
    }),
  };
}

/** A fresh copy of the module, as when the app opens. */
async function open() {
  vi.resetModules();
  return import('@/preferences/preferences');
}

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal('localStorage', fakeStorage());
});

afterEach(() => vi.unstubAllGlobals());

describe('reading', () => {
  it('gives the defaults when nothing is stored, and writes nothing', async () => {
    const { readPreferences } = await open();
    expect(readPreferences()).toEqual(DEFAULTS);
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it.each(NAMES)('gives the default of "%s" for a stored null or broken text', async (name) => {
    for (const text of ['null', '{"nome":', 'alta', '']) {
      stored.set(`coaxo-${name}`, text);
      const { readPreferences } = await open();
      expect(readPreferences()[name], text).toEqual(DEFAULTS[name]);
    }
  });

  it('reads what the current app wrote, keeping the other values when one is broken', async () => {
    stored.set('coaxo-lugar', JSON.stringify(RECIFE));
    stored.set('coaxo-sensibilidade', '"alta"');
    stored.set('coaxo-vermelha', 'true');
    stored.set('coaxo-teste', 'false');
    stored.set('coaxo-pais', '{');
    stored.set('coaxo-escopo', '"minhas"');
    const { readPreferences } = await open();
    expect(readPreferences()).toEqual({
      lugar: RECIFE,
      sensibilidade: 'alta',
      vermelha: true,
      teste: false,
      pais: null,
      escopo: 'minhas',
    });
  });

  it('reads the device once', async () => {
    const { readPreferences } = await open();
    readPreferences();
    stored.set('coaxo-sensibilidade', '"baixa"');
    expect(readPreferences().sensibilidade).toBe('normal');
    expect(localStorage.getItem).toHaveBeenCalledTimes(NAMES.length);
  });

  it('gives the defaults when the browser forbids the storage', async () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    const { readPreferences, savePreference } = await open();
    expect(readPreferences()).toEqual(DEFAULTS);
    // The choice holds until the app closes, with no warning.
    savePreference('sensibilidade', 'alta');
    expect(readPreferences().sensibilidade).toBe('alta');
  });
});

describe('saving', () => {
  it('writes only the key that changed, with the text of the current app', async () => {
    const { readPreferences, savePreference } = await open();
    const before = readPreferences();
    savePreference('lugar', RECIFE);
    expect([...stored]).toEqual([['coaxo-lugar', '{"nome":"Recife, PE","lat":-8.05,"lon":-34.9}']]);
    expect(readPreferences().lugar).toEqual(RECIFE);
    // A new object, so that React sees the change.
    expect(readPreferences()).not.toBe(before);
  });

  it('writes "null" when the place is removed, keeping the key', async () => {
    const { savePreference } = await open();
    savePreference('lugar', null);
    expect(stored.get('coaxo-lugar')).toBe('null');
  });
});
