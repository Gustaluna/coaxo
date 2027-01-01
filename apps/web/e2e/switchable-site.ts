// A server for the tests with the service worker on: the folder behind one address can be
// changed, the connection cut and an answer delayed, which is what an update goes through.

import { constants } from 'node:fs';
import { cp } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { startSiteServer } from '../scripts/serve-site.ts';
import { fakeAnswer } from './fake-internet';

export const LEGACY_DIR = resolve(import.meta.dirname, '../../legacy');
export const NEW_DIR = resolve(import.meta.dirname, '../../../_site');
export const WEB_DIR = resolve(import.meta.dirname, '..');
export const HEAVY_FILE = /\.(onnx|bin|wasm|pac|mp3)(\?|$)/;

export type SwitchableSite = {
  address: string;
  serveFrom(siteDir: string): void;
  /** What was asked of the server, relative to /coaxo/, since the last clear(). */
  requests(): string[];
  clear(): void;
  /** Cuts or restores the connection, for the pages and for the service worker alike. */
  cut(context: BrowserContext, offline: boolean): Promise<void>;
  /** Delays the next answer to the address by the given time. */
  delayOnce(address: string, ms: number): void;
  /** Answers the requests to other addresses of the context, its service worker included. */
  fakeInternet(context: BrowserContext): Promise<void>;
  close(): Promise<void>;
};

export async function startSwitchableSite(siteDir: string): Promise<SwitchableSite> {
  const site = await startSiteServer({ siteDir, port: 0 });
  const { server } = site;
  const [handle] = server.listeners('request') as ((
    request: IncomingMessage,
    response: ServerResponse,
  ) => void)[];
  let asked: string[] = [];
  let down = false;
  const delays = new Map<string, number>();
  server.removeAllListeners('request');
  server.on('request', (request, response) => {
    const address = decodeURIComponent(request.url ?? '').replace('/coaxo/', '');
    if (down) {
      request.socket.destroy();
      return;
    }
    asked.push(address);
    const delay = delays.get(address);
    delays.delete(address);
    if (delay) {
      setTimeout(() => {
        // The browser may have given up meanwhile.
        if (!response.destroyed) {
          handle?.(request, response);
        }
      }, delay);
    } else {
      handle?.(request, response);
    }
  });
  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}/coaxo/`,
    serveFrom: site.serveFrom,
    requests: () => [...asked],
    clear: () => {
      asked = [];
    },
    cut: async (context, offline) => {
      down = offline;
      server.closeAllConnections();
      // For navigator.onLine; it does not reach the requests of a service worker.
      await context.setOffline(offline);
    },
    delayOnce: (address, ms) => delays.set(address, ms),
    fakeInternet: async (context) => {
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) =>
        down ? route.abort('internetdisconnected') : fakeAnswer(route),
      );
    },
    close: async () => {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    },
  };
}

/** A copy of a site to spoil; on macOS and Linux file systems that allow it, it takes no room. */
export const cloneSite = (from: string, to: string) =>
  cp(from, to, { recursive: true, mode: constants.COPYFILE_FICLONE });

/** The addresses in each cache, relative to /coaxo/. */
export const cacheContents = (page: Page) =>
  page.evaluate(async () => {
    const contents: Record<string, string[]> = {};
    for (const name of await caches.keys()) {
      const requests = await (await caches.open(name)).keys();
      contents[name] = requests.map((one) =>
        decodeURIComponent(one.url).replace(/^.*\/coaxo\//, ''),
      );
    }
    return contents;
  });

export const cacheNames = async (page: Page) => Object.keys(await cacheContents(page)).sort();

/** Says whether the new app has taken over: its cache is there and the current app's are not. */
export const takenOver = async (page: Page) => {
  const names = await cacheNames(page);
  return (
    names.some((name) => name.startsWith('coaxo-app-')) &&
    !names.some((name) => /^coaxo-\d/.test(name))
  );
};

export const controlled = (page: Page) =>
  page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, {
    timeout: 90_000,
  });

export const RECIFE = JSON.stringify({ nome: 'Recife, PE', lat: -8.05, lon: -34.9 });
export const COUNT = /^Em Recife, PE, em \S+: \d+ espécies esperadas/;
export const ASK = 'Guardar tudo daqui para usar sem internet';
export const KEPT = 'Guardado para usar sem internet';
