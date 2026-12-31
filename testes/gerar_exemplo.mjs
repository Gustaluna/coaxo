// Writes testes/exemplos/backup-v1.zip: a small export with invented data, made by the same code
// the app uses. The new app tests its import with it. Every person, place and record is made up.
// Run: node testes/gerar_exemplo.mjs (only the export id changes from one run to the next)
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const legacy = path.join(root, 'apps', 'legacy');
const app = existsSync(legacy) ? legacy : path.join(root, 'app');
const { prepareExport } = await import(pathToFileURL(path.join(app, 'album-export.js')));

// 8 x 8 pixels of one colour each
const GREEN =
  '/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYyLjI4LjEwMgD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgY'
  + 'HBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABMAAEBAAAAAAAAAAAAAAAAAAAABgEBAQAAA'
  + 'AAAAAAAAAAAAAAABQYQAQAAAAAAAAAAAAAAAAAAAAARAQAAAAAAAAAAAAAAAAAAAAD/wAARCAAIAAgDASIAAhEAAxE'
  + 'A/9oADAMBAAIRAxEAPwCcADp1/9k=';
const GOLD =
  '/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYyLjI4LjEwMgD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgY'
  + 'HBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABMAAEBAAAAAAAAAAAAAAAAAAAAAwEBAQAAA'
  + 'AAAAAAAAAAAAAAABgcQAQAAAAAAAAAAAAAAAAAAAAARAQAAAAAAAAAAAAAAAAAAAAD/wAARCAAIAAgDASIAAhEAAxE'
  + 'A/9oADAMBAAIRAxEAPwC4Cckb/9k=';
const jpeg = (base64) => new Blob([Buffer.from(base64, 'base64')], { type: 'image/jpeg' });

// A tenth of a second of tone, as the app records it: mono, 16 bits, 32 kHz
function wav(hertz) {
  const rate = 32000;
  const samples = 3200;
  const bytes = Buffer.alloc(44 + samples * 2);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(36 + samples * 2, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) {
    bytes.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * hertz * i) / rate)), 44 + i * 2);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

// stands for a sound the browser can no longer read
const unreadable = wav(500);
unreadable.slice = () => {
  throw new DOMException('gone', 'NotReadableError');
};

const floats = (start) => Float32Array.from({ length: 1280 }, (_, i) => Math.sin(start + i) / 7);
const when = Date.UTC(2026, 11, 20, 22, 0);
const place = { nome: 'Lugar <b>inventado</b>, São João', lat: -8.05, lon: -34.9 };
const record = {
  quando: when,
  origem: 'microfone',
  titulo: '',
  taxa: 32000,
  duracao: 0.1,
  lugar: place,
  achados: [],
  duvida: [],
  anuro: true,
};
const found = {
  sci: 'Boana boans',
  melhor: 0.92,
  vezes: 2,
  momentos: [[0, 3]],
  situacao: 'esperada',
  treinada: false,
  uma: false,
  rivais: [],
};
const frame = { x: 0.5, y: 0.5, z: 1 };
// what the photo model saw, as kept with a record's photo
const seenInPhoto = {
  versao: 1,
  anuro: 0.97,
  outros: {},
  especies: [
    ['Boana boans', 0.81],
    ['Boana faber', 0.12],
  ],
};
const seen = {
  lugar: place,
  como: 'canto',
  certeza: { pct: 91, texto: 'muito provável' },
  situacao: 'esperada',
  foto: null,
};
const taught = (sci, estado) => ({
  sci,
  estado,
  quando: when,
  gravacoes: 1,
  am: 1,
  teste: { acertou: 1, de: 1, contra: 10, falsos: 0 },
  parecidas: [],
  pontos: [[place.lat, place.lon]],
  creditos: ['Pessoa <b>inventada</b> da Conceição'],
  ficha: { sci, pop: 'perereca de exemplo', fam: 'Hylidae', grupo: 'perereca', pa: 'BR' },
});
const numbered = (values) =>
  values.map((value, i) => ({ key: i + 1, value: { id: i + 1, ...value } }));

const snapshot = {
  fichas: [
    {
      key: 1,
      value: {
        ...record,
        id: 1,
        titulo: '<b>Brejo</b> à noite',
        achados: [found],
        fotos: [{ id: 1, olhar: seenInPhoto }],
      },
    },
    { key: 2, value: { ...record, id: 2, quando: when + 60_000 } },
    // a record with only a photo
    {
      key: 3,
      value: {
        id: 3,
        quando: when + 120_000,
        origem: 'foto',
        titulo: '',
        duracao: 0,
        lugar: place,
        achados: [],
        fotos: [{ id: 2, olhar: seenInPhoto }],
        resumo: 'Boana boans',
        parece: 'Anuro sem nome certo',
      },
    },
  ],
  sons: [
    { key: 1, value: wav(1000) },
    { key: 2, value: unreadable },
  ],
  fotos: [
    {
      key: 1,
      value: { corte: jpeg(GREEN), inteira: jpeg(GOLD), quadro: frame },
    },
    {
      key: 2,
      value: {
        corte: jpeg(GOLD),
        inteira: jpeg(GOLD),
        quadro: frame,
        de: { id: 1, autor: 'Autora <b>inventada</b>', lic: 'cc-by' },
      },
    },
  ],
  encontros: numbered([
    { ...seen, sci: 'Boana boans', quando: when, gravacao: 1 },
    // record 9 was deleted: the sticker stays
    { ...seen, sci: 'Boana faber', quando: when - 86_400_000, gravacao: 9 },
    { ...seen, sci: 'Scinax x-signatus', quando: when + 1000, como: 'foto', gravacao: 1, foto: 1 },
  ]),
  licoes: numbered(
    ['Boana boans', 'Boana boans', 'Boana faber', 'Scinax x-signatus'].map((sci, i) => ({
      sci,
      quando: when + i,
      origem: 'arquivo',
      credito: 'Conceição',
      lugar: place,
      certeza: 'sei',
      x: floats(i),
    })),
  ),
  ensinadas: [
    {
      key: 'Boana boans',
      value: { ...taught('Boana boans', 'sabe'), pesos: floats(9), vies: -40 },
    },
    { key: 'Boana faber', value: taught('Boana faber', 'sabia') },
    { key: 'Scinax x-signatus', value: taught('Scinax x-signatus', 'ainda nao') },
  ],
};
const preferences = {
  capas: { 'Boana boans': 2, 'Boana faber': 'app' },
  lugar: place,
  escopo: 'minhas',
  vermelha: false,
};

const { parts, missing } = await prepareExport({
  snapshot,
  preferences,
  appVersion: '10.2',
  now: when,
});
mkdirSync(path.join(here, 'exemplos'), { recursive: true });
const out = path.join(here, 'exemplos', 'backup-v1.zip');
writeFileSync(out, Buffer.from(await parts[0].build().arrayBuffer()));
console.log(`${out}: ${parts[0].bytes} bytes, ${missing.length} item missing`);
