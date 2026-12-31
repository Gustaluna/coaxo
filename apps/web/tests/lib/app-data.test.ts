import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ok = (body: unknown) => new Response(JSON.stringify(body));

describe('loadData', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let loadData: typeof import('@/lib/app-data').loadData;

  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal('fetch', fetchMock);
    ({ loadData } = await import('@/lib/app-data'));
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('downloads dados/<name>.json once, however many ask for it', async () => {
    fetchMock.mockImplementation(async () => ok({ a: 1 }));
    const [first, second] = await Promise.all([loadData('grupos'), loadData('grupos')]);
    await loadData('grupos');

    expect(first).toEqual({ a: 1 });
    expect(second).toBe(first);
    expect(fetchMock.mock.calls).toEqual([['/coaxo/dados/grupos.json']]);
  });

  it('tries again after a network failure', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(ok([2]));
    await expect(loadData('mundo')).rejects.toThrow('offline');
    await expect(loadData('mundo')).resolves.toEqual([2]);
  });

  it('treats an error status as a failure, named after the file', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('no', { status: 404 }))
      .mockResolvedValueOnce(ok(3));
    await expect(loadData('mundo')).rejects.toThrow('mundo.json');
    await expect(loadData('mundo')).resolves.toBe(3);
  });
});
