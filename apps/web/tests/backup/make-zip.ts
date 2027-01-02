// Builds export files in memory: real ones with the code of the current app, and bad ones by
// changing what is in them. All the data is invented.

import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const LEGACY = resolve(import.meta.dirname, '../../../legacy');

type ZipWriter = {
  buildZip(entries: { path: string; blob: Blob; crc32: number; modifiedAt: number }[]): Blob;
  crc32OfBlob(blob: Blob): Promise<number>;
};
type Exported = { parts: { bytes: number; build(): Blob }[] };
type Exporter = {
  prepareExport(options: Record<string, unknown>): Promise<Exported>;
};

const load = <T>(name: string): Promise<T> => import(pathToFileURL(resolve(LEGACY, name)).href);

export const WHEN = Date.UTC(2026, 11, 20, 22, 0);
export const PLACE = { nome: 'Lugar <b>inventado</b>', lat: -8.05, lon: -34.9 };

export type Row = { key: unknown; value: unknown };
export type Snapshot = Record<string, Row[]>;

export const numbers = (seed: number, length = 1280) =>
  Float32Array.from({ length }, (_, i) => Math.sin(seed + i) / 7);

export const media = (text: string, type = 'image/jpeg') => new Blob([text], { type });

/** One item of each store, linked to each other. */
export function snapshot(): Snapshot {
  const record = {
    quando: WHEN,
    origem: 'microfone',
    titulo: '',
    taxa: 32000,
    duracao: 6,
    lugar: PLACE,
    achados: [
      {
        sci: 'Boana boans',
        melhor: 0.9,
        vezes: 2,
        momentos: [[0, 3]],
        situacao: 'esperada',
        treinada: true,
        uma: false,
        rivais: [],
      },
    ],
    duvida: [],
    anuro: true,
    barulho: null,
    fotos: [
      {
        id: 1,
        olhar: { versao: '2026-12-29', anuro: 0.9, outros: {}, especies: [['Boana boans', 0.8]] },
      },
    ],
  };
  return {
    fichas: [{ key: 1, value: { ...record, id: 1 } }],
    sons: [{ key: 1, value: media('sound one', 'audio/wav') }],
    fotos: [
      {
        key: 1,
        value: { corte: media('crop'), inteira: media('whole'), quadro: { x: 0.5, y: 0.5, z: 1 } },
      },
    ],
    encontros: [
      {
        key: 1,
        value: {
          id: 1,
          sci: 'Boana boans',
          quando: WHEN,
          lugar: PLACE,
          como: 'canto',
          certeza: { pct: 91, texto: 'muito provável' },
          gravacao: 1,
          foto: 1,
        },
      },
    ],
    licoes: [
      {
        key: 1,
        value: { id: 1, sci: 'Boana faber', quando: WHEN, origem: 'minha', x: numbers(1) },
      },
    ],
    ensinadas: [
      {
        key: 'Boana faber',
        value: {
          sci: 'Boana faber',
          estado: 'sabe',
          am: 1,
          pontos: [[PLACE.lat, PLACE.lon]],
          ficha: { sci: 'Boana faber', fam: 'Hylidae' },
          teste: { acertou: 1, de: 1, contra: 10, falsos: 0 },
          pesos: numbers(9),
          vies: -40,
        },
      },
    ],
  };
}

export async function exportParts(
  data: Snapshot,
  options: Record<string, unknown> = {},
): Promise<Blob[]> {
  const { prepareExport } = await load<Exporter>('album-export.js');
  const { parts } = await prepareExport({
    snapshot: data,
    preferences: {},
    appVersion: '10.2',
    now: WHEN,
    ...options,
  });
  return parts.map((part) => part.build());
}

export type Backup = {
  [field: string]: unknown;
  stores: Record<string, { key: unknown; value: Record<string, unknown> | null }[]>;
  files: Record<string, { part: number; bytes: number; crc32: string; type: string }>;
  counts: Record<string, number>;
};

export type Archive = { backup: Backup; files: Map<string, Blob> };

const hex = (crc: number) => crc.toString(16).padStart(8, '0');

export async function zip(entries: [string, Blob][]): Promise<Blob> {
  const { buildZip, crc32OfBlob } = await load<ZipWriter>('zip-writer.js');
  return buildZip(
    await Promise.all(
      entries.map(async ([path, blob]) => ({
        path,
        blob,
        crc32: await crc32OfBlob(blob),
        modifiedAt: WHEN,
      })),
    ),
  );
}

/** The export of snapshot(), opened to be changed. */
export async function openArchive(data = snapshot(), preferences = {}): Promise<Archive> {
  const [file] = await exportParts(data, { preferences });
  const { readZip } = await import('@/backup/zip-reader');
  const entries = await readZip(file as Blob);
  const backup = JSON.parse(await (entries.get('backup.json') as { file: Blob }).file.text());
  const files = new Map(
    [...entries].filter(([path]) => path !== 'backup.json').map(([path, one]) => [path, one.file]),
  );
  return { backup, files };
}

export function closeArchive({ backup, files }: Archive, text?: string): Promise<Blob> {
  const json = new Blob([text ?? JSON.stringify(backup)], { type: 'application/json' });
  return zip([['backup.json', json], ...files]);
}

/** Replaces one file and what backup.json says about it. */
export async function replaceFile(archive: Archive, path: string, blob: Blob): Promise<void> {
  const { crc32OfBlob } = await load<ZipWriter>('zip-writer.js');
  archive.files.set(path, blob);
  const listed = archive.backup.files[path];
  Object.assign(listed as object, { bytes: blob.size, crc32: hex(await crc32OfBlob(blob)) });
}
