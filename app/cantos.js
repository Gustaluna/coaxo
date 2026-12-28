// Os cantos que vêm no app: os trechos mais claros de cada espécie, limpos e separados por tipo de canto. Funcionam sem internet.
import { dados } from './catalogo.js';
import { desenharParado } from './espectrograma.js';
import { LICENCAS } from './fotos.js';
import { TAXA, abrirArquivo, mono, para16bits } from './som.js';

const PACOTES = false;        // verdadeiro só na cópia de teste que roda dentro do Claude, onde os cantos vão juntos em poucos arquivos
const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), aqui = nome => new URL(nome, import.meta.url).href;
export const tipos = () => dados('tipos'); const lista = () => dados('cantos').catch(() => ({}));

const pacotes = new Map();
async function endereco(arquivo) {
  if (!PACOTES) return aqui(`cantos/${arquivo}.mp3`); const { pacote, de, ate } = (await dados('pacotes'))[arquivo];
  if (!pacotes.has(pacote)) pacotes.set(pacote, fetch(aqui(`cantos/${pacote}.pac`)).then(r => r.arrayBuffer())); return URL.createObjectURL(new Blob([(await pacotes.get(pacote)).slice(de, ate)], { type: 'audio/mpeg' }));
}

// todos os cantos de uma espécie: primeiro o de anúncio, que é o que mais se ouve
export async function cantosDoApp(sci) {
  const [c, t] = await Promise.all([lista(), tipos()]), l = (c[sci] || []).map(([arquivo, tipo, segundos, quem, lic, link, onde, nota]) => ({ arquivo, tipo, nome: t.tipos[tipo].nome, segundos, quem, lic, link, onde, nota }));
  l.sort((a, b) => t.ordem.indexOf(a.tipo) - t.ordem.indexOf(b.tipo)); await Promise.all(l.map(async x => { x.url = await endereco(x.arquivo); })); return l;
}
export const temCanto = async sci => !!(await lista())[sci];
export const cantoPrincipal = async sci => (await cantosDoApp(sci).catch(() => []))[0] || null;       // o que serve para conferir de ouvido
export const credito = x => `Gravado por ${limpo(x.quem)}${x.onde ? ` em ${limpo(x.onde)}` : ''}, <a target="_blank" rel="noopener" href="${limpo(x.link)}">${LICENCAS[x.lic] || limpo(x.lic)}</a>. Trecho cortado e limpo.`;

// o desenho de um canto, para comparar com os olhos também
export async function sonograma(tela, url) {
  try { const x = para16bits(mono(await abrirArquivo(await (await fetch(url)).arrayBuffer()))); if (tela.isConnected) desenharParado(tela, x, TAXA); } catch { tela.classList.add('vazia'); }
}

// Escreve os botões de canto na página da espécie. Devolve quantos cantos há
export async function mostrarCantos(caixa, sci, { tocar, TOCAR, vivo }) {
  const [l, t] = await Promise.all([cantosDoApp(sci), tipos()]); if (!vivo()) return 0; const tenho = new Set(l.map(x => x.tipo)), falta = (t.especies[sci] || []).filter(([k]) => !tenho.has(k)), conta = {};
  caixa.innerHTML = `${l.map((x, k) => { const n = conta[x.tipo] = (conta[x.tipo] || 0) + 1, varios = l.filter(y => y.tipo === x.tipo).length > 1; return `<div class="canto-cartao"><h3>${x.nome}${varios ? `, exemplo ${n}` : ''}</h3>${n === 1 ? `<p class="suave">${x.tipo === 'anuncio' ? 'O macho chama a fêmea e avisa os outros. É o que você mais vai ouvir.' : limpo(t.tipos[x.tipo].texto)}</p>` : ''}${x.nota ? `<p class="suave">${limpo(x.nota)}</p>` : ''}<div class="canto-app"><button class="bola" data-canto-app="${k}" aria-label="Tocar: ${x.nome.toLowerCase()}">${TOCAR}</button><canvas data-tela="${k}" aria-hidden="true"></canvas></div><p class="fonte">${credito(x)}</p></div>`; }).join('')}
    ${falta.length ? `<details class="outros-cantos"><summary>${falta.length === 1 ? 'Outro canto já descrito' : `Outros ${falta.length} cantos já descritos`}</summary><p class="suave">A ciência já gravou, mas ainda não achei uma gravação aberta para pôr aqui.</p><ul>${falta.map(([k, texto, f]) => `<li><b>${t.tipos[k].nome}</b>${limpo(`: ${t.tipos[k].curto}. ${texto}`.trim())} <a class="fonte" target="_blank" rel="noopener" href="${limpo(t.fontes[f][1])}">${limpo(t.fontes[f][0].split('.')[0])}</a></li>`).join('')}</ul></details>` : ''}
    ${l.length || falta.length ? '<button class="ligado" data-tipos-de-canto>Que tipos de canto existem?</button>' : ''}`;
  const v = new IntersectionObserver(q => { for (const x of q) if (x.isIntersecting) { v.unobserve(x.target); sonograma(x.target, l[x.target.dataset.tela].url); } }, { rootMargin: '200px' }); caixa.querySelectorAll('[data-tela]').forEach(x => v.observe(x));
  caixa.onclick = e => { const b = e.target.closest('[data-canto-app]'); if (b) tocar(l[b.dataset.cantoApp].url, b); }; return l.length;
}

// A explicação dos tipos de canto, com um exemplo de cada para ouvir
export async function explicarTipos({ folha, tocar, TOCAR, nome }) {
  const t = await tipos(), usadas = new Set(), l = await Promise.all(t.ordem.map(async k => { const sci = t.exemplos?.[k], x = sci && (await cantosDoApp(sci)).find(y => y.tipo === k); t.tipos[k].fontes.forEach(f => usadas.add(f)); return { k, ...t.tipos[k], sci, x }; }));
  folha(`<div><h2>Que tipos de canto existem?</h2><p class="suave" style="margin-top:8px">Quase tudo o que se ouve no brejo é canto de anúncio. Mas o mesmo sapo pode ter outros sons, para outras horas.</p></div>${l.map((x, i) => `<section class="tipo"><h3>${x.nome}</h3><p>${limpo(x.texto)}</p>${x.x ? `<div class="canto-app"><button class="bola" data-exemplo="${i}" aria-label="Ouvir um exemplo de ${x.nome.toLowerCase()}">${TOCAR}</button><p>Um exemplo: ${nome(x.sci)}<span class="fonte">${credito(x.x)}</span></p></div>` : ''}</section>`).join('')}
    <p class="fonte">Fontes: ${[...usadas].map(f => `<a target="_blank" rel="noopener" href="${limpo(t.fontes[f][1])}">${limpo(t.fontes[f][0])}</a>`).join('; ')}.</p><button class="quieto" data-fechar style="justify-self:start">Fechar</button>`);
  document.querySelectorAll('#conteudo-folha [data-exemplo]').forEach(b => { b.onclick = () => tocar(l[b.dataset.exemplo].x.url, b); });
}

// guarda no aparelho os cantos das espécies da região (o sw.js guarda sozinho o que passa por ele)
export async function guardarCantos(quais, avisar) {
  const c = await lista(), urls = PACOTES ? [] : quais.flatMap(sci => (c[sci] || []).map(x => aqui(`cantos/${x[0]}.mp3`))); let n = 0;
  for (let i = 0; i < urls.length; i += 6) { await Promise.allSettled(urls.slice(i, i + 6).map(u => fetch(u).then(r => r.arrayBuffer()))); n += 6; avisar?.(Math.min(1, n / urls.length)); }
}
