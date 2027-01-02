// When the count is made and which one counts. The model and the rules are fakes here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '@/lib/place';

const RECIFE: Place = { nome: 'Recife, PE', lat: -8.05, lon: -34.9 };
const MANAUS: Place = { nome: 'Manaus, AM', lat: -3.1, lon: -60.02 };

const fakes = vi.hoisted(() => ({
  open: vi.fn<() => Promise<void>>(),
  chances: vi.fn<(at: { lat: number }) => Promise<number[]>>(),
}));

vi.mock('@/model/model-client', () => ({ openModel: fakes.open, placeChances: fakes.chances }));
vi.mock('@/lib/app-species', () => ({
  loadAppSpecies: async () => [{ sci: 'Boana faber' }],
  loadNeighbours: async () => ({ similar: {}, twins: {}, alike: {} }),
}));
vi.mock('@/certainty/chance', () => ({ loadRuler: async () => ({}) }));
vi.mock('@/lib/regions', () => ({
  findRegion: async (lat: number) => ({ country: lat < 0 ? 'BR' : null, state: null }),
}));
vi.mock('@/region/situations', () => ({ situationsAt: async () => ['esperada'] }));

const body = { dataset: {} as Record<string, string> };

/** A fresh copy of the modules, which keep state. */
async function fresh() {
  vi.resetModules();
  const region = await import('@/region/region');
  const preferences = await import('@/preferences/preferences');
  return { ...region, choose: (p: Place | null) => preferences.savePreference('lugar', p) };
}

/** A promise answered by hand. */
function held<T>() {
  let answer!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    answer = done;
  });
  return { promise, answer };
}

const settle = () => new Promise((done) => setTimeout(done));

beforeEach(() => {
  body.dataset = {};
  vi.stubGlobal('document', { body });
  fakes.open.mockReset().mockResolvedValue();
  fakes.chances.mockReset().mockResolvedValue([0.5]);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the first count', () => {
  it('says why the model did not open, and never marks the body', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fakes.open.mockRejectedValue(new Error('não consegui baixar modelo/ouvido.onnx?v=6 (404)'));
    const app = await fresh();
    const heard = vi.fn();
    app.onModelState(heard);
    app.startRegion();
    await settle();
    expect(app.readModelState()).toEqual({
      step: 'failed',
      reason: 'não consegui baixar modelo/ouvido.onnx?v=6 (404)',
    });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(body.dataset.pronto).toBeUndefined();
  });

  it('without a place is ready with no region, and says so', async () => {
    const app = await fresh();
    const heard = vi.fn();
    app.onRegionChange(heard);
    app.startRegion();
    app.startRegion();
    expect(app.isRegionReady()).toBe(false);
    await settle();
    expect(app.isRegionReady()).toBe(true);
    expect(body.dataset.pronto).toBe('1');
    expect(app.readModelState()).toEqual({ step: 'ready' });
    expect(app.readRegion()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(fakes.open).toHaveBeenCalledTimes(1);
  });

  it('is made for the place chosen while the model opened', async () => {
    const opening = held<void>();
    fakes.open.mockReturnValue(opening.promise);
    const app = await fresh();
    app.choose(RECIFE);
    app.startRegion();
    app.choose(MANAUS);
    opening.answer();
    await settle();
    expect(app.readRegion()?.place).toEqual(MANAUS);
    expect(fakes.chances.mock.calls.map(([at]) => at.lat)).toEqual([MANAUS.lat]);
  });

  it('is made again when the place changes while it runs', async () => {
    const first = held<number[]>();
    fakes.chances.mockReturnValueOnce(first.promise);
    const app = await fresh();
    app.choose(RECIFE);
    app.startRegion();
    await settle();
    app.choose(MANAUS);
    first.answer([0.5]);
    await settle();
    expect(app.readRegion()?.place).toEqual(MANAUS);
    expect(app.isRegionReady()).toBe(true);
  });

  it('that fails leaves the app not ready', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // As model-client.ts: a model that did not open gives no chances either.
    fakes.open.mockRejectedValue(new Error('lugar.onnx'));
    fakes.chances.mockRejectedValue(new Error('lugar.onnx'));
    const app = await fresh();
    app.choose(RECIFE);
    app.startRegion();
    await settle();
    expect(app.isRegionReady()).toBe(false);
    expect(app.readRegion()).toBeNull();
    await expect(app.updateRegion()).resolves.toBeNull();
  });
});

describe('updateRegion', () => {
  it('gives the country of the place, or none', async () => {
    const app = await fresh();
    app.choose(RECIFE);
    await expect(app.updateRegion()).resolves.toMatchObject({ country: 'BR' });
    app.choose({ nome: 'Atlântico', lat: 30, lon: -40 });
    await expect(app.updateRegion()).resolves.toMatchObject({ country: null });
  });

  it('keeps the count of the second of two changes, whatever answers first', async () => {
    const app = await fresh();
    const heard = vi.fn();
    app.onRegionChange(heard);
    const slow = held<number[]>();
    fakes.chances.mockReturnValueOnce(slow.promise);
    app.choose(RECIFE);
    const first = app.updateRegion();
    app.choose(MANAUS);
    const second = app.updateRegion();
    await expect(second).resolves.toMatchObject({ place: MANAUS });
    slow.answer([0.5]);
    await expect(first).resolves.toBeNull();
    expect(app.readRegion()?.place).toEqual(MANAUS);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('tells when there is no place any more, and stops telling who left', async () => {
    const app = await fresh();
    app.choose(RECIFE);
    await app.updateRegion();
    const heard = vi.fn();
    const leave = app.onRegionChange(heard);
    app.choose(null);
    await expect(app.updateRegion()).resolves.toBeNull();
    expect(app.readRegion()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(1);
    leave();
    await app.updateRegion();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('keeps the count before when the new one fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = await fresh();
    app.choose(RECIFE);
    await app.updateRegion();
    fakes.chances.mockRejectedValueOnce(new Error('registros.json'));
    app.choose(MANAUS);
    await expect(app.updateRegion()).resolves.toBeNull();
    expect(app.readRegion()?.place).toEqual(RECIFE);
  });
});
