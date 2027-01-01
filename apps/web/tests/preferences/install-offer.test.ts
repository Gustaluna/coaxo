import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

function Probe({ useOffer }: { useOffer: () => unknown }) {
  return createElement('i', null, String(useOffer()));
}

it('listens as soon as the module loads, and holds the browser prompt back', async () => {
  const listen = vi.fn();
  vi.stubGlobal('window', {});
  vi.stubGlobal('addEventListener', listen);
  vi.resetModules();
  await import('@/preferences/install-offer');

  expect(listen).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function));
  const event = { preventDefault: vi.fn(), prompt: vi.fn() };
  listen.mock.calls[0]?.[1](event);
  expect(event.preventDefault).toHaveBeenCalled();
  expect(event.prompt).not.toHaveBeenCalled();
});

it('offers nothing in the exported page', async () => {
  vi.resetModules();
  const { useInstallOffer } = await import('@/preferences/install-offer');
  expect(renderToStaticMarkup(createElement(Probe, { useOffer: useInstallOffer }))).toBe(
    '<i>null</i>',
  );
});
