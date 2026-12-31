// Guarda tudo no próprio aparelho (banco de dados do navegador): gravações, fotos, o álbum, lições e o que o app aprendeu com elas. Nada vai para a internet.
let banco;
function abrir() {
  return banco ??= new Promise((ok, erro) => {
    const p = indexedDB.open('coaxo', 3);
    p.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) { p.result.createObjectStore('fichas', { keyPath: 'id', autoIncrement: true }); p.result.createObjectStore('sons'); }
      if (oldVersion < 2) { p.result.createObjectStore('licoes', { keyPath: 'id', autoIncrement: true }); p.result.createObjectStore('ensinadas', { keyPath: 'sci' }); }
      if (oldVersion < 3) { p.result.createObjectStore('encontros', { keyPath: 'id', autoIncrement: true }); p.result.createObjectStore('fotos', { autoIncrement: true }); }
    };
    p.onblocked = () => erro(new Error('feche as outras abas do Coaxo')); p.onerror = () => { banco = null; erro(p.error); };
    p.onsuccess = () => { p.result.onversionchange = () => { p.result.close(); banco = null; }; ok(p.result); };
  });
}
async function fazer(modo, ...resto) {
  const acao = resto.pop(), b = await abrir();
  return new Promise((ok, erro) => { const t = b.transaction(resto, modo); let r; t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => erro(t.error); r = acao(...resto.map(n => t.objectStore(n))); });
}
// tudo o que está guardado, para o arquivo de exportar: { loja: [{ key, value }] }. Uma transação só, para não sair ficha sem som
const LOJAS = ['fichas', 'sons', 'fotos', 'encontros', 'licoes', 'ensinadas'];
export const retrato = () => fazer('readonly', ...LOJAS, (...lojas) => {
  const pedidos = lojas.map(l => [l.getAllKeys(), l.getAll()]);
  return { get result() { return Object.fromEntries(pedidos.map(([chaves, valores], i) => [LOJAS[i], chaves.result.map((key, n) => ({ key, value: valores.result[n] }))])); } };
});
// ficha: data, duração, lugar e espécies; som: arquivo WAV
export async function guardar(ficha, som) {
  const id = await fazer('readwrite', 'fichas', f => f.add(ficha));
  try { await fazer('readwrite', 'sons', s => s.put(som, id)); } catch (e) { await apagar(id).catch(() => {}); throw e; }
  return { ...ficha, id };
}
export const guardarFicha = ficha => fazer('readwrite', 'fichas', f => f.add(ficha)).then(id => ({ ...ficha, id }));      // um registro só com foto não tem som
export const pegarFicha = id => fazer('readonly', 'fichas', f => f.get(id));
export const listar = () => fazer('readonly', 'fichas', f => f.getAll()).then(l => l.reverse());
export const pegarSom = id => fazer('readonly', 'sons', s => s.get(id));
export const apagar = id => fazer('readwrite', 'fichas', 'sons', (f, s) => { s.delete(id); return f.delete(id); });
export const atualizar = ficha => fazer('readwrite', 'fichas', f => f.put(ficha));

// as fotos da pessoa: { corte: o quadrado com o bicho, inteira: a foto toda, já reduzida }. Quem usa uma foto (registro, encontro) guarda só o número dela
export const guardarFoto = foto => fazer('readwrite', 'fotos', f => f.add(foto));
export const pegarFoto = id => fazer('readonly', 'fotos', f => f.get(id));
export const trocarFoto = (id, foto) => fazer('readwrite', 'fotos', f => f.put(foto, id));
export const apagarFoto = id => fazer('readwrite', 'fotos', f => f.delete(id));

// um encontro do álbum: { sci, quando, lugar, como: 'canto' | 'foto' | 'canto e foto' | 'visto', certeza: { pct, texto }, gravacao, foto }
export const encontros = () => fazer('readonly', 'encontros', e => e.getAll());
export const guardarEncontro = e => fazer('readwrite', 'encontros', s => s.put(e));
export const apagarEncontro = id => fazer('readwrite', 'encontros', s => s.delete(id));

// uma lição: { sci, quando, origem, credito, lugar, certeza, x }, em que x é o resumo do canto em números, não o som
export const licoes = () => fazer('readonly', 'licoes', l => l.getAll());
export const guardarLicao = licao => fazer('readwrite', 'licoes', l => l.add(licao));
export const apagarLicao = id => fazer('readwrite', 'licoes', l => l.delete(id));
// uma espécie ensinada: { sci, estado, am, teste, pesos, vies, parecidas, pontos, creditos, ficha }
export const ensinadas = () => fazer('readonly', 'ensinadas', e => e.getAll());
export const guardarEnsinada = e => fazer('readwrite', 'ensinadas', s => s.put(e));
export const esquecer = sci => fazer('readwrite', 'ensinadas', s => s.delete(sci));
