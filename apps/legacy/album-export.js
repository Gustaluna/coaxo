// Turns a snapshot of what the app keeps in the browser into the "export my album" file:
// backup.json plus the media, split into ZIP parts. It only reads. The format is the contract with
// the new app: docs/specs/2026-12-31-exportar-album/spec.md, "Formato do arquivo, versão 1".
import { buildZip, crc32OfBlob } from './zip-writer.js';

// Chosen, not measured (see the spec).
export const MAX_PART_BYTES = 500_000_000;
export const MAX_PART_ENTRIES = 60_000;

const STORES = ['fichas', 'sons', 'fotos', 'encontros', 'licoes', 'ensinadas'];
// `fotos` is left out on purpose: it describes this device's cache.
const PREFERENCES = ['capas', 'lugar', 'pais', 'escopo', 'sensibilidade', 'teste', 'vermelha'];
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
// backup.json and README.txt go in every part.
const TEXT_ENTRIES = 2;

/** Takes a Storage and returns the saved preferences, named without the `coaxo-` prefix. */
export function readPreferences(storage) {
  const preferences = {};
  for (const name of PREFERENCES) {
    try {
      const text = storage.getItem(`coaxo-${name}`);
      if (text !== null) {
        preferences[name] = JSON.parse(text);
      }
    } catch {
      // Storage may be blocked or hold something the app cannot read either: same as not set.
    }
  }
  return preferences;
}

function floatsToBlob(list) {
  const view = new DataView(new ArrayBuffer(list.length * 4));
  list.forEach((value, i) => view.setFloat32(i * 4, value, true));
  return new Blob([view.buffer], { type: 'application/octet-stream' });
}

function isPlainObject(value) {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// Copies the records into their JSON form. Every Blob and Float32Array becomes a `$file`
// reference and is listed in `media`, with the place to blank if it cannot be read.
function encodeSnapshot(snapshot) {
  const media = [];
  const usedPaths = new Set();

  const addMedia = (blob, extension, context, field) => {
    const suffix = field.map((part) => `-${String(part).replace(/[^\w-]/g, '_')}`).join('');
    let path = `${context.store}/${context.fileName}${suffix}.${extension}`;
    for (let n = 2; usedPaths.has(path); n += 1) {
      path = `${context.store}/${context.fileName}${suffix}-${n}.${extension}`;
    }
    usedPaths.add(path);
    const item = { path, blob, store: context.store, key: context.key, field: field.join('.') };
    media.push(item);
    return item;
  };

  const encode = (value, context, field, parent, name) => {
    if (value === null || ['boolean', 'number', 'string'].includes(typeof value)) {
      parent[name] = value;
    } else if (value instanceof Blob) {
      const extension = context.store === 'sons' ? 'wav' : (EXTENSIONS[value.type] ?? 'bin');
      const item = addMedia(value, extension, context, field);
      parent[name] = { $file: item.path };
      Object.assign(item, { parent, name });
    } else if (value instanceof Float32Array) {
      const item = addMedia(floatsToBlob(value), 'f32', context, field);
      parent[name] = { $file: item.path, array: 'float32', length: value.length };
      Object.assign(item, { parent, name });
    } else if (Array.isArray(value)) {
      parent[name] = [];
      value.forEach((entry, i) => {
        // JSON keeps the position of an empty slot as null.
        encode(entry === undefined ? null : entry, context, [...field, i], parent[name], i);
      });
    } else if (typeof value === 'object' && isPlainObject(value)) {
      parent[name] = {};
      for (const [property, entry] of Object.entries(value)) {
        if (entry !== undefined) {
          encode(entry, context, [...field, property], parent[name], property);
        }
      }
    } else {
      const type = Object.prototype.toString.call(value).slice(8, -1);
      const place = `${context.store} ${context.key} "${field.join('.')}"`;
      throw new TypeError(`Cannot export ${place}: unsupported value of type ${type}`);
    }
  };

  const stores = {};
  for (const store of STORES) {
    stores[store] = (snapshot[store] ?? []).map(({ key, value }, position) => {
      const record = { key };
      // The key of `ensinadas` is a species name, not safe in a path: use the position.
      const fileName = store === 'ensinadas' ? position : key;
      encode(value, { store, key, fileName }, [], record, 'value');
      return record;
    });
  }
  return { stores, media };
}

// Media is never split; one that is larger than the limit gets a part of its own.
function splitIntoParts(media, maxBytes, maxEntries) {
  const parts = [[]];
  let bytes = 0;
  for (const item of media) {
    const part = parts.at(-1);
    const full =
      bytes + item.blob.size > maxBytes || part.length + TEXT_ENTRIES + 1 > maxEntries;
    if (part.length > 0 && full) {
      parts.push([]);
      bytes = 0;
    }
    parts.at(-1).push(item);
    bytes += item.blob.size;
  }
  return parts;
}

/** Takes a snapshot and the preferences; returns the counts and the size shown before export. */
export function summarize(snapshot, preferences) {
  const count = (store) => snapshot[store]?.length ?? 0;
  const { media } = encodeSnapshot(snapshot);
  const covers = Object.keys(preferences.capas ?? {}).length;
  return {
    encontros: count('encontros'),
    registros: count('fichas'),
    gravacoes: count('sons'),
    fotos: count('fotos'),
    cantosEnsinados: count('licoes'),
    especiesEnsinadas: new Set((snapshot.licoes ?? []).map(({ value }) => value.sci)).size,
    capas: covers,
    estimatedBytes: media.reduce((total, item) => total + item.blob.size, 0),
    estimatedParts: splitIntoParts(media, MAX_PART_BYTES, MAX_PART_ENTRIES).length,
    isEmpty: covers === 0 && STORES.every((store) => count(store) === 0),
  };
}

function readme({ date, appVersion, number, total }) {
  const day = date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const partsNote =
    total > 1
      ? `Este é o arquivo ${number} de ${total}. Guarde todos juntos: cada um leva uma parte
dos sons e das fotos.
`
      : '';
  return `COAXO: CÓPIA DO SEU ÁLBUM

Feita em ${day}, pela versão ${appVersion} do Coaxo.
${partsNote}
O QUE É
Uma cópia do que o Coaxo guardava no navegador em que você a fez: o álbum,
os registros, as gravações, as fotos, os cantos que você ensinou e os seus
ajustes.

COMO GUARDAR
Guarde o arquivo .zip inteiro, sem mudar nada dentro dele, num lugar seguro.
Se o computador abriu o .zip sozinho e deixou só uma pasta, baixe de novo ou
guarde a pasta inteira. É o .zip que o Coaxo vai saber ler.

COMO USAR
O Coaxo atual ainda não abre este arquivo. A nova versão do app, que está
sendo feita, vai poder trazer tudo de volta a partir dele. Até lá, não apague
o que está no app.

O QUE TEM DENTRO
sons/         suas gravações, em WAV. Abrem em qualquer tocador.
fotos/        suas fotos. "corte" é o quadro com o bicho; "inteira", a foto
              toda, já reduzida pelo app.
licoes/       os cantos que você ensinou, resumidos em números. Não são sons.
ensinadas/    o que o app aprendeu com eles.
backup.json   as datas, os lugares, as espécies e as ligações entre tudo.
Uma pasta só aparece se houver algo nela.

CUIDADO AO COMPARTILHAR
O arquivo diz onde e quando você encontrou cada bicho, e as gravações podem
ter vozes. Não publique. Lugares de espécies ameaçadas não devem circular.

FOTOS DE OUTRAS PESSOAS
Se você escolheu uma foto do iNaturalist para uma figurinha, ela também está
aqui. O nome do autor e a licença estão em backup.json, junto da foto, no
campo "de". Respeite a licença.

As espécies que o app indicou são palpites, não identificações confirmadas.

https://gustaluna.github.io/coaxo/
`.replaceAll('\n', '\r\n');
}

function exportId() {
  // randomUUID only exists on https and localhost.
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function throwIfCancelled(signal) {
  if (signal?.aborted) {
    throw new DOMException('Export cancelled', 'AbortError');
  }
}

// Stored ZIP without extra fields: 30 bytes of local header and 46 of index per entry, each with
// the path once, and 22 bytes at the end. Lets us show the size without creating the part.
function zipSize(entries) {
  const encoder = new TextEncoder();
  return entries.reduce(
    (total, { path, blob }) => total + 30 + 46 + 2 * encoder.encode(path).length + blob.size,
    22,
  );
}

/**
 * Reads every medium once (for its CRC-32) and returns `{ parts, counts, missing }`. Each part has
 * `name`, `bytes` (final size) and `build()`, which returns the ZIP Blob. `onProgress` gets 0 to 1.
 * The two limits exist so tests can split small data.
 */
export async function prepareExport({
  snapshot,
  preferences,
  appVersion,
  now,
  onProgress,
  signal,
  maxPartBytes = MAX_PART_BYTES,
  maxPartEntries = MAX_PART_ENTRIES,
}) {
  throwIfCancelled(signal);
  const date = new Date(now);
  const { stores, media } = encodeSnapshot(snapshot);
  const totalBytes = media.reduce((total, item) => total + item.blob.size, 0);
  const missing = [];
  const readable = [];
  let doneBytes = 0;

  for (const item of media) {
    const before = doneBytes;
    const onBytes = (bytes) => {
      doneBytes += bytes;
      onProgress?.(doneBytes / totalBytes);
    };
    try {
      item.crc32 = await crc32OfBlob(item.blob, { onBytes, signal });
      readable.push(item);
    } catch (error) {
      throwIfCancelled(signal);
      item.parent[item.name] = null;
      missing.push({ store: item.store, key: item.key, path: item.field, reason: error.name });
      // Count an unreadable medium as done, so the bar still reaches the end.
      doneBytes = before + item.blob.size;
      onProgress?.(totalBytes ? doneBytes / totalBytes : 1);
    }
    throwIfCancelled(signal);
  }

  const parts = splitIntoParts(readable, maxPartBytes, maxPartEntries);
  const files = {};
  parts.forEach((part, i) => {
    for (const { path, blob, crc32 } of part) {
      files[path] = {
        part: i + 1,
        bytes: blob.size,
        crc32: crc32.toString(16).padStart(8, '0'),
        type: blob.type || 'application/octet-stream',
      };
    }
  });
  const counts = Object.fromEntries(STORES.map((store) => [store, stores[store].length]));
  const backup = {
    format: 'coaxo-backup',
    version: 1,
    exportId: exportId(),
    createdAt: date.getTime(),
    source: { app: 'legacy', appVersion, databaseVersion: 3 },
    part: { number: 1, total: parts.length },
    counts,
    stores,
    preferences,
    files,
    missing,
  };

  const twoDigits = (value) => String(value).padStart(2, '0');
  const stamp = [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())];
  const results = [];
  for (const [i, part] of parts.entries()) {
    const number = i + 1;
    const total = parts.length;
    const json = JSON.stringify({ ...backup, part: { number, total } });
    const texts = [
      { path: 'backup.json', blob: new Blob([json], { type: 'application/json' }) },
      {
        path: 'README.txt',
        blob: new Blob([readme({ date, appVersion, number, total })], { type: 'text/plain' }),
      },
    ];
    for (const text of texts) {
      text.crc32 = await crc32OfBlob(text.blob, { signal });
      throwIfCancelled(signal);
    }
    const entries = [...texts, ...part].map(({ path, blob, crc32 }) => ({
      path,
      blob,
      crc32,
      modifiedAt: date,
    }));
    const suffix = total > 1 ? `-parte-${number}-de-${total}` : '';
    results.push({
      name: `coaxo-album-${stamp.join('-')}${suffix}.zip`,
      bytes: zipSize(entries),
      build: () => buildZip(entries),
    });
  }
  onProgress?.(1);
  return { parts: results, counts, missing };
}
