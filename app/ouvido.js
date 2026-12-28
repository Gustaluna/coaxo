// O "ouvido" do app: roda o modelo numa linha separada para a tela não travar.
import * as ort from './vendor/ort/ort.mjs';
import { D, ensinar, normalizar } from './aprender.js';
import { REGRAS } from './decisao.js';
import { juntarIguais } from './licoes.js';

const aqui = nome => new URL(nome, import.meta.url).href;
ort.env.wasm.wasmPaths = { wasm: aqui('./vendor/ort/ort.wasm') };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
ort.env.logLevel = 'error';

// dono: de quem é cada linha de pesos. 0, 1, 2... = espécie; -1, -2... = ruído (voz, música, chuva)
// base: as linhas do modelo aberto; extras: as linhas ensinadas, que olham o resumo normalizado (sem a média e sem o volume). teto: o máximo que uma linha pode dar
// portao: quanto a pergunta "tem algum anuro?" precisa dar para a nota de uma espécie valer, quando não é REGRAS.semAnuro (treino/ensinar.py mede)
// tetos: a maior nota que o modelo aberto pode dar sozinho às espécies que ele aprendeu com gravações de nome trocado
let ouvido, lugar, base, extras = [], portao = new Map(), tetos = new Map(), total, ruidos, comMapa, versao, media, anuro;

// Baixa um arquivo avisando quanto já chegou
async function baixar(nome, avisar) {
  const r = await fetch(aqui(nome));
  if (!r.ok) throw new Error(`não consegui baixar ${nome} (${r.status})`);
  const partes = []; let n = 0; const leitor = r.body.getReader();
  for (;;) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); n += value.length; avisar?.(value.length); }
  const s = new Uint8Array(n); let p = 0; for (const x of partes) { s.set(x, p); p += x.length; }
  return s;
}

// Números de 16 bits para 32 bits
function abrir16(bytes, n) {
  const e = new Uint16Array(bytes.buffer, bytes.byteOffset, n), s = new Float32Array(n), tabela = Float32Array.from({ length: 32 }, (_, k) => 2 ** (k - 15));
  for (let i = 0; i < n; i++) {
    const h = e[i], exp = (h >> 10) & 31, m = h & 1023, v = exp === 0 ? m * 2 ** -24 : (1 + m / 1024) * tabela[exp];
    s[i] = h & 0x8000 ? -v : v;
  }
  return s;
}

async function carregar({ info, somar, tamanho }) {
  let feito = 0; const avisar = n => { feito += n; postMessage({ tipo: 'progresso', parte: Math.min(1, feito / tamanho) }); };
  const n = info.dono.length; versao = '?v=' + info.versao; comMapa = info.com_mapa; ruidos = info.ruidos.length;
  const [a, b, c] = await Promise.all([baixar('modelo/ouvido.onnx' + versao, avisar), baixar('modelo/lugar.onnx' + versao, avisar), baixar('modelo/cabeca.bin' + versao, avisar)]);
  media = Float32Array.from(info.media); anuro = abrirPesos(info.anuro); base = { pesos: abrir16(c, n * D), vies: new Float32Array(c.slice(n * D * 2).buffer), dono: info.dono }; montar(somar);
  if (info.ajuste) info.dono.forEach((d, r) => { if (d >= 0) base.vies[r] += info.ajuste[d]; });          // a régua de cada espécie: com ela, 0,20 quer dizer o mesmo para todas
  const jeito = { executionProviders: ['wasm'], extra: { session: { disable_quant_qdq: '1' } } };
  ouvido = await ort.InferenceSession.create(a, jeito); lugar = await ort.InferenceSession.create(b, jeito);
}

// As linhas ensinadas: { total de espécies, linhas: [{ dono, pesos, vies }] }.
// O que foi ensinado se junta ao que o modelo já sabia da espécie: vale a maior nota.
const abrirPesos = l => typeof l.pesos === 'string' ? { ...l, pesos: abrir16(Uint8Array.from(atob(l.pesos), c => c.charCodeAt(0)), D) } : l;
function montar({ total: t, linhas, portao: p = [], tetos: m = [] }) { total = t; extras = linhas.map(abrirPesos); portao = new Map(p); tetos = new Map(m); }

const sigmoide = s => 1 / (1 + Math.exp(-s));
function notasDaBase(x, i, cada) { for (let r = 0, p = 0; r < base.dono.length; r++) { let s = base.vies[r]; for (let k = 0, q = i * D; k < D; k++, p++, q++) s += base.pesos[p] * x[q]; cada(base.dono[r], sigmoide(s)); } }

async function ouvir({ som, comResumo }) {
  const { embeddings } = await ouvido.run({ input: new ort.Tensor('float32', som, [1, som.length]) }), x = embeddings.data, notas = new Float32Array(total), barulho = new Float32Array(ruidos);
  const u = normalizar(x, media), nota = l => { let s = l.vies; for (let k = 0; k < D; k++) s += l.pesos[k] * u[k]; return sigmoide(s); };
  // se nada soa como anuro, só valem as notas de que o modelo não tem dúvida e as do que foi ensinado neste celular
  const a = nota(anuro), abre = (d, teto) => a >= Math.min(portao.get(d) ?? REGRAS.semAnuro, teto);
  notasDaBase(x, 0, (d, n) => { if (d < 0) barulho[-1 - d] = Math.max(barulho[-1 - d], n); else { n = Math.min(n, tetos.get(d) ?? 1); if (n > notas[d] && (n >= REGRAS.certa || abre(d, REGRAS.semAnuro))) notas[d] = n; } });
  for (const e of extras) if (e.aqui || abre(e.dono, 1)) notas[e.dono] = Math.max(notas[e.dono], Math.min(e.teto ?? 1, nota(e)));
  return { notas, barulho, anuro: a, resumo: comResumo ? Float32Array.from(x) : undefined };
}

// Chance de cada espécie viver neste lugar, nesta época. Sem dado no mapa: null.
async function chances({ lat, lon, semana }) {
  const { probabilities } = await lugar.run({ input: new ort.Tensor('float32', Float32Array.of(lat, lon, semana), [1, 3]) }), s = new Array(total).fill(null);
  comMapa.forEach((i, k) => { s[i] = probabilities.data[k]; });
  return s;
}

// Contraexemplos: 1.100 sons sem anuro e um canto de cada um de centenas de outros anuros (nomes em contraste.json)
let contraste;
const abrirContraste = () => contraste ??= Promise.all([baixar('modelo/contraste.bin' + versao), baixar('modelo/contraste.json')]).then(([b, j]) => { const [f, s] = new Uint32Array(b.slice(0, 8).buffer); return { f, n: f + s, x: abrir16(b.slice(8), (f + s) * D), nomes: JSON.parse(new TextDecoder().decode(j)) }; }).catch(e => { contraste = null; throw e; });
const notaBase = (x, i, especie) => { let m = 0; for (let r = 0; r < base.dono.length; r++) if (base.dono[r] === especie) { let s = base.vies[r]; for (let k = 0; k < D; k++) s += base.pesos[r * D + k] * x[i * D + k]; m = Math.max(m, sigmoide(s)); } return m; };

const agrupar = async ({ licoes }) => juntarIguais(licoes.map(x => normalizar(x, media)));

// licoes: uma lista de linhas por gravação diferente; outras: linhas de outras espécies ensinadas; especie: o número dela no modelo, ou null; sci: o nome
async function aprender({ licoes, outras, especie, sci }) {
  const c = await abrirContraste(), fica = [], blocos = [];
  for (let i = 0; i < c.n; i++) if (i < c.f || (c.nomes[i - c.f] !== sci && (especie === null || notaBase(c.x, i, especie) < 0.2))) { fica.push(i); blocos.push(i); }     // um canto da própria espécie não pode servir de contraexemplo
  const M = outras.reduce((s, o) => s + o.length / D, 0), contra = new Float32Array((fica.length + M) * D); let p = 0;
  for (const i of fica) contra.set(c.x.subarray(i * D, i * D + D), D * p++); outras.forEach((o, k) => { contra.set(o, D * p); for (let i = 0; i < o.length / D; i++) blocos.push(k); p += o.length / D; });
  const r = ensinar(licoes.map(x => normalizar(x, media)), normalizar(contra, media), blocos, { avisar: parte => postMessage({ tipo: 'aula', parte }) });
  const antes = licoes.map(x => { let m = 0; if (especie !== null) for (let i = 0; i < x.length / D; i++) m = Math.max(m, notaBase(x, i, especie)); return m >= 0.2; });
  return { ...r, antes };
}

const tarefas = { carregar, montar, ouvir, chances, agrupar, aprender };
let fila = Promise.resolve();
onmessage = ({ data: { id, tarefa, dados } }) => {
  fila = fila.then(async () => {
    const t = performance.now();
    try { postMessage({ tipo: 'feito', id, valor: await tarefas[tarefa](dados), ms: performance.now() - t }); }
    catch (e) { postMessage({ tipo: 'erro', id, erro: String(e?.message || e) }); }
  });
};
