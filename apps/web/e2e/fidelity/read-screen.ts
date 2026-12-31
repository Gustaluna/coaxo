// Everything that is compared besides the image.

import type { Page } from '@playwright/test';

// Read by parts, not as a whole: Next.js adds <next-route-announcer>, which a screen reader sees.
const PARTS = {
  header: 'body > header',
  main: 'body > main',
  nav: 'body > nav',
  '#folha': '#folha',
  '#recado': '#recado',
};

export type Reading = Record<string, unknown>;

/** innerText and ariaSnapshot of each part; a part that is not shown reads as empty. */
async function readParts(page: Page): Promise<Reading> {
  const reading: Reading = {};
  for (const [name, selector] of Object.entries(PARTS)) {
    const part = page.locator(selector).first();
    if ((await part.count()) === 0) {
      reading[`innerText of ${name}`] = null;
      reading[`ariaSnapshot of ${name}`] = null;
      continue;
    }
    // innerText of an element that is not rendered gives its whole text, hidden or not.
    reading[`innerText of ${name}`] = await part.evaluate((element) =>
      // biome-ignore lint/performance/useDomNodeTextContent: the spec compares the rendered text
      element.checkVisibility() ? (element as HTMLElement).innerText : '',
    );
    reading[`ariaSnapshot of ${name}`] = await part.ariaSnapshot();
  }
  return reading;
}

/** What is visible outside the parts: nothing should be. */
export function visibleOutsideParts(page: Page): Promise<string[]> {
  return page.evaluate((parts) => {
    const inside = parts.join(',');
    const found: string[] = [];
    for (const element of document.body.querySelectorAll('*')) {
      if (element.closest(inside)) {
        continue;
      }
      if (element.querySelector(inside)) {
        continue;
      }
      const box = element.getBoundingClientRect();
      const visible = element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
      if (visible && box.width > 0 && box.height > 0) {
        found.push(element.outerHTML.slice(0, 120));
      }
    }
    for (const node of document.body.childNodes) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
        found.push(node.textContent.trim().slice(0, 120));
      }
    }
    return found;
  }, Object.values(PARTS));
}

/** localStorage, databases, address and scroll positions. */
function readState(page: Page): Promise<Reading> {
  return page.evaluate(async () => {
    const hash = async (bytes: BufferSource) =>
      [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('');
    // Turns a stored value into plain data, with files and numbers in bulk replaced by a hash.
    const plain = async (value: unknown): Promise<unknown> => {
      if (value instanceof Blob) {
        return {
          blob: value.type,
          size: value.size,
          sha256: await hash(await value.arrayBuffer()),
        };
      }
      if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
        return { bytes: value.byteLength, sha256: await hash(value as BufferSource) };
      }
      if (value instanceof Date) {
        return value.toISOString();
      }
      if (Array.isArray(value)) {
        return Promise.all(value.map(plain));
      }
      if (value !== null && typeof value === 'object') {
        const entries = Object.entries(value).map(async ([k, v]) => [k, await plain(v)]);
        return Object.fromEntries(await Promise.all(entries));
      }
      return value;
    };
    const ask = <T>(request: IDBRequest<T>) =>
      new Promise<T>((done, fail) => {
        request.onsuccess = () => done(request.result);
        request.onerror = () => fail(request.error);
      });

    const databases: Record<string, unknown> = {};
    for (const { name } of await indexedDB.databases()) {
      if (!name) {
        continue;
      }
      // No version: asking for one would create or upgrade the database.
      const database = await ask(indexedDB.open(name));
      const stores: Record<string, unknown> = {};
      let rows = 0;
      for (const storeName of database.objectStoreNames) {
        const store = database.transaction(storeName).objectStore(storeName);
        const [keys, values] = await Promise.all([ask(store.getAllKeys()), ask(store.getAll())]);
        rows += values.length;
        stores[storeName] = await plain({ keys, values });
      }
      // An empty database counts as one that does not exist: the current app creates it on opening.
      if (rows > 0) {
        databases[name] = { version: database.version, stores };
      }
      database.close();
    }

    const scrolled = [...document.querySelectorAll('*')]
      .filter((element) => element.scrollTop > 0 || element.scrollLeft > 0)
      .map((element) => ({
        element: element.id || element.tagName.toLowerCase(),
        top: Math.round(element.scrollTop),
        left: Math.round(element.scrollLeft),
      }));

    const storage = Object.entries({ ...localStorage }).sort(([a], [b]) => a.localeCompare(b));
    return {
      localStorage: Object.fromEntries(storage),
      databases,
      address: location.pathname + location.search + location.hash,
      'history length': history.length,
      scroll: scrolled,
    };
  });
}

/** Reads the screen as it is now. Animations exist only in scenes with motion. */
export async function readScreen(page: Page, motion: boolean): Promise<Reading> {
  const reading = { ...(await readParts(page)), ...(await readState(page)) };
  if (motion) {
    reading.animations = await page.evaluate(() => {
      const { fidelityAnimations } = window as unknown as {
        fidelityAnimations: Map<string, number>;
      };
      return [...fidelityAnimations].map(([text, elements]) => `${elements} x ${text}`).sort();
    });
  }
  return reading;
}
