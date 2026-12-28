// O "olho" do app: olha uma foto e diz quanto ela parece com cada anuro. Roda numa linha separada para a tela não travar,
// e só é aberto quando alguém usa uma foto. Quem treina é treino/olho/; dizer quanto confiar é trabalho de juntar.js.
import * as ort from './vendor/ort/ort.mjs';

const aqui = nome => new URL(nome, import.meta.url).href;
ort.env.wasm.wasmPaths = { wasm: aqui('./vendor/ort/ort.wasm') };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
ort.env.logLevel = 'error';

let olho, info;
async function carregar({ info: i }) {
  info = i; const r = await fetch(aqui('modelo/olho.onnx?v=' + info.versao)); if (!r.ok) throw new Error(`não consegui baixar o modelo das fotos (${r.status})`);
  const partes = [], leitor = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); n += value.length; postMessage({ tipo: 'progresso', parte: Math.min(1, n / info.tamanho) }); }
  const b = new Uint8Array(n); let p = 0; for (const x of partes) { b.set(x, p); p += x.length; }
  olho = await ort.InferenceSession.create(b, { executionProviders: ['wasm'], extra: { session: { disable_quant_qdq: '1' } } });
}

// pixels: um quadrado de info.lado por info.lado, em RGBA
async function rodar(pixels, saida) {
  const L = info.lado, x = new Float32Array(3 * L * L); for (let c = 0; c < 3; c++) for (let i = 0, k = c * L * L; i < L * L; i++, k++) x[k] = (pixels[i * 4 + c] - info.media[c]) / info.desvio[c];
  return (await olho.run({ foto: new ort.Tensor('float32', x, [1, 3, L, L]) }, [saida]))[saida].data;
}
// vistas: a mesma foto em um ou mais quadrados. Olha cada um e tira a média das notas
async function olhar({ vistas }) {
  const s = new Float64Array(info.sci.length + info.outros.length); for (const pixels of vistas) { const z = await rodar(pixels, 'notas'); for (let k = 0; k < s.length; k++) s[k] += z[k] / vistas.length; }
  let m = -Infinity, soma = 0; for (const v of s) m = Math.max(m, v); for (let k = 0; k < s.length; k++) soma += s[k] = Math.exp((s[k] - m) / info.temperatura);
  const p = Float32Array.from(s, v => v / soma); return { p: p.slice(0, info.sci.length), outros: p.slice(info.sci.length) };
}
// o mapa de onde, na foto, vieram os pontos da resposta: 7 linhas de 7 números
const achar = async ({ pixels }) => Array.from(await rodar(pixels, 'onde'));

const tarefas = { carregar, olhar, achar }; let fila = Promise.resolve();
onmessage = ({ data: { id, tarefa, dados } }) => { fila = fila.then(async () => { try { postMessage({ tipo: 'feito', id, valor: await tarefas[tarefa](dados) }); } catch (e) { postMessage({ tipo: 'erro', id, erro: String(e?.message || e) }); } }); };
