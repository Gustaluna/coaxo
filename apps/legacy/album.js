// O álbum de figurinhas: cada anuro que a pessoa encontrou, por família e gênero, com a foto que ela escolher e a história dos encontros.
// Fica só no aparelho. Uma figurinha entra quando a pessoa confirma; depois disso, cada novo encontro com ela é contado sozinho.
import { dados } from './catalogo.js';
import { credito, fotosDe, paginaDaFoto } from './fotos.js';
import * as cofre from './gravacoes.js';
import { RARIDADE } from './juntar.js';
import { desenharMapa } from './mapa.js';
import { olhos } from './olhos.js';
import { quandoChegar, silabas } from './vigia.js';

const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
const dia = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }), diaHora = t => new Date(t).toLocaleString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// De ovo a adulto: a fase cresce com o número de espécies diferentes
export const FASES = [[0, 'Ovo'], [1, 'Girino'], [5, 'Girino com pernas'], [12, 'Filhote fora d’água'], [25, 'Adulto'], [50, 'Dono do brejo'], [100, 'Lenda do brejo']];
const faseDe = n => { const k = FASES.findLastIndex(([m]) => n >= m); return { nome: FASES[k][1], de: FASES[k][0], ate: FASES[k + 1]?.[0] ?? null, proxima: FASES[k + 1]?.[1] ?? null }; };

// desenho de cada medalha: um traço simples em 24 por 24
const MEDALHAS = [
  { id: 'primeiro', nome: 'Primeiro coaxo', regra: 'Cole a primeira figurinha', quanto: a => [a.especies.size, 1], d: 'M12 4v9M8.5 9.5 12 13l3.5-3.5M6 18h12' },
  { id: 'trio', nome: 'Trio da noite', regra: 'Três espécies na mesma gravação', quanto: a => [Math.max(0, ...a.porGravacao.values()), 3], d: 'M5 15v-4M12 18V6M19 15v-4' },
  { id: 'coruja', nome: 'Coruja', regra: 'Um encontro entre meia-noite e 4 da manhã', quanto: a => [a.encontros.some(e => new Date(e.quando).getHours() < 4) ? 1 : 0, 1], d: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z' },
  { id: 'olho', nome: 'Olho vivo', regra: 'Cinco espécies com foto sua', quanto: a => [new Set(a.encontros.filter(e => e.foto).map(e => e.sci)).size, 5], d: 'M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6ZM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z' },
  { id: 'dupla', nome: 'Som e imagem', regra: 'A mesma espécie pela foto e pelo canto, no mesmo encontro', quanto: a => [a.encontros.some(e => e.como === 'canto e foto') ? 1 : 0, 1], d: 'M4 10v4M7.5 8v8M11 10v4M14 7h6v10h-6zM14 14l2-2 4 4' },
  { id: 'viajante', nome: 'Viajante', regra: 'Encontros em três lugares', quanto: a => [new Set(a.encontros.map(e => e.lugar?.nome).filter(Boolean)).size, 3], d: 'M12 21s6-5.6 6-10A6 6 0 0 0 6 11c0 4.4 6 10 6 10ZM12 9v4M10 11h4' },
  { id: 'raridade', nome: 'Raridade', regra: 'Uma espécie incomum ou rara no lugar', quanto: a => [a.encontros.some(e => RARIDADE[e.situacao]) ? 1 : 0, 1], d: 'm12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9Z' },
  { id: 'fiel', nome: 'Velho conhecido', regra: 'A mesma espécie dez vezes', quanto: a => [Math.max(0, ...[...a.especies.values()].map(l => l.length)), 10], d: 'M12 20s-7-4.4-7-9.5A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.5C19 15.6 12 20 12 20Z' },
  { id: 'genero', nome: 'Gênero completo', regra: 'Todas as espécies de um gênero da sua região (três ou mais)', quanto: a => [a.generoCompleto ? 1 : 0, 1], d: 'M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z' },
];

/* app: o que o maestro empresta. daqui() devolve as espécies do lugar escolhido: [{ sci, situacao }] */
export function criarAlbum(app) {
  const { $, folha, recado, especies, indice, prefs, lembrar, anotar } = app; let E = [], por = new Map(), escopo = lembrar('escopo', 'aqui'), mostrar = 'todas';
  const organizar = l => { E = l.sort((a, b) => a.quando - b.quando); por = new Map(); for (const e of E) por.set(e.sci, [...(por.get(e.sci) || []), e]); };
  // A leitura da abertura pode falhar e o banco voltar depois: antes de colar, mover ou apagar, lê de novo. Quem apaga não segue se ela falhar
  const reler = () => cofre.encontros().then(organizar);
  const pronto = reler().catch(() => {});
  const relido = () => reler().then(() => true, () => { recado('Não consegui ler o álbum agora. Tente de novo.'); return false; });
  const ficha = sci => especies()[indice().get(sci)], capas = () => lembrar('capas', {});
  const nome = sci => { const e = ficha(sci); return e?.pop ? limpo(e.pop) : `<i>${limpo(sci)}</i>`; };

  /* ------------------------------------------------------------- colar */

  // encontro: { sci, quando, lugar, como, certeza, gravacao, foto, situacao }
  async function guardar(encontro) { const id = await cofre.guardarEncontro(encontro); organizar([...E.filter(e => e.id !== id), { ...encontro, id }]); return id; }
  async function colar(encontro) {
    await pronto; if (!await relido()) return false; const primeira = !por.has(encontro.sci);
    if (encontro.gravacao && E.some(e => e.sci === encontro.sci && e.gravacao === encontro.gravacao)) return false;
    try { await guardar(encontro); } catch { recado('Sem espaço para guardar no álbum.'); return false; }
    if (primeira) festa(encontro.sci); else recado(`Encontro anotado: ${plural(por.get(encontro.sci).length, 'vez', 'vezes')} com ${ficha(encontro.sci)?.pop || encontro.sci}.`);
    return true;
  }
  // As que já estão no álbum contam sozinhas quando o app as ouve com segurança
  async function contar(encontros) { await pronto; if (!await relido()) return []; const l = encontros.filter(e => por.has(e.sci) && !E.some(x => x.sci === e.sci && x.gravacao && x.gravacao === e.gravacao)); for (const e of l) await guardar(e).catch(() => {}); return l.map(e => e.sci); }

  async function festa(sci) {
    const l = await lista('aqui'), n = l.findIndex(x => x.sci === sci) + 1, g = sci.split(' ')[0], irmas = l.filter(x => x.sci.startsWith(g + ' ')), faltam = irmas.filter(x => !por.has(x.sci)).length, f = faseDe(por.size), subiu = f.de === por.size && por.size > 0;
    folha(`<div class="festa">${figurinha({ sci, n: n || null }, { nova: true })}</div><div><h2>Figurinha nova!</h2><p style="margin-top:6px"><b>${nome(sci)}</b> entrou no seu álbum.${irmas.length > 1 ? faltam ? ` Falta${faltam > 1 ? 'm' : ''} ${faltam} do gênero <i>${limpo(g)}</i> na sua região.` : ` Você completou o gênero <i>${limpo(g)}</i> na sua região!` : ''}</p>${subiu ? `<p style="margin-top:6px">Você passou de fase: <b>${f.nome}</b>.</p>` : ''}${por.size <= 12 ? '<p class="suave" style="margin-top:6px">Na mata da primeira tela, mais um par de olhos se acendeu.</p>' : ''}</div>
      <button class="cheio" data-fig="${limpo(sci)}">Ver a figurinha</button><button class="quieto" data-fechar>Continuar</button>`);
    retratos($('conteudo-folha'));
  }

  /* ------------------------------------------------------- a lista do álbum */

  async function lista(qual) {
    await pronto; const { especies: mundo, familias } = await dados('mundo'), outras = await dados('outras').catch(() => ({})), linha = new Map(mundo.map(m => [m[0], m]));
    const inteira = (sci, situacao = null) => { const e = ficha(sci), m = linha.get(sci); return { sci, situacao, fam: e?.fam || (m && familias[m[1]]) || 'Família a definir', grupo: e?.grupo || outras[sci]?.grupo || 'Rã' }; };
    let l; const pais = prefs.lugar && app.pais();
    if (qual === 'minhas') l = [...por.keys()].map(s => inteira(s));
    else if (qual === 'pais') l = pais ? mundo.filter(m => `${m[3]},${m[4]}`.split(',').includes(pais)).map(m => inteira(m[0])) : [];
    else l = app.daqui().map(x => inteira(x.sci, x.situacao));
    const n = {}; for (const x of l) n[x.fam] = (n[x.fam] || 0) + 1;
    return l.sort((a, b) => n[b.fam] - n[a.fam] || a.fam.localeCompare(b.fam) || a.sci.localeCompare(b.sci));
  }

  // noGenero: debaixo do nome do gênero, basta a inicial dele (D. minutus)
  const figurinha = ({ sci, n, situacao, grupo }, { nova = false, noGenero = false } = {}) => {
    const e = ficha(sci), tem = por.has(sci), r = RARIDADE[situacao], vezes = por.get(sci)?.length || 0;
    return `<button class="figurinha${tem ? ' colada' : ''}${nova ? ' nova' : ''}" data-fig="${limpo(sci)}" aria-label="${limpo(e?.pop || sci)}, ${tem ? 'no álbum' : 'falta no álbum'}"><span class="retrato" data-retrato="${limpo(sci)}" data-grupo-de="${limpo(grupo || e?.grupo)}"></span>${n ? `<span class="numero">${n}</span>` : ''}${r ? `<span class="bolinha ${r.cor}" title="${r.texto}"></span>` : ''}${vezes > 1 ? `<span class="vezes">${vezes}×</span>` : ''}<span class="legenda-fig">${e?.pop ? silabas(limpo(e.pop)) : `<i>${silabas(limpo(noGenero ? sci.replace(/^(.)\S+/, '$1.') : sci))}</i>`}</span></button>`;
  };

  // os olhos e a foto só entram quando a figurinha está para aparecer: num país inteiro são mais de mil. O tamanho de cada uma não muda com isso, e a página não pula
  const retratos = raiz => raiz.querySelectorAll('[data-retrato]:not([data-visto])').forEach(s => { s.dataset.visto = 1; quandoChegar(s, () => { s.insertAdjacentHTML('afterbegin', olhos(s.dataset.retrato, s.dataset.grupoDe)); if (por.has(s.dataset.retrato)) retrato(s); }, 1200); });
  // de vez em quando, um par de olhos pisca, só entre os que estão à vista. Uma animação por figurinha pesava na rolagem
  let rolou = 0; const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  $('tela-album').addEventListener('scroll', () => { rolou = Date.now(); }, { passive: true });
  setInterval(() => {
    const t = $('tela-album'); if (t.hidden || document.hidden || calmo.matches || $('folha').open || Date.now() - rolou < 600) return;
    const r = t.getBoundingClientRect(), o = document.elementFromPoint(r.left + Math.random() * r.width, r.top + r.height * (.12 + Math.random() * .76))?.closest('.figurinha:not(.colada)')?.querySelector('.acesos');
    if (o) { o.classList.add('piscando'); setTimeout(() => o.classList.remove('piscando'), 320); }
  }, 750);
  async function fotoDe(sci) {       // a que a pessoa escolheu; sem escolha, a dela mais nova; sem nenhuma, a do app
    const c = capas()[sci], id = c === 'app' ? null : c || (por.get(sci) || []).filter(e => e.foto).at(-1)?.foto;
    if (id) { const x = await cofre.pegarFoto(id).catch(() => null); if (x) return { url: URL.createObjectURL(x.corte), minha: true, id, app: x.de || null }; }      // de: quando a pessoa escolheu uma foto do iNaturalist, o crédito
    const e = ficha(sci), f = e && await app.miniatura(e).catch(() => null); return f ? { url: f.cartao || f.media || f.mini, foco: f.foco, app: f } : null;
  }
  async function retrato(s) {
    const f = await fotoDe(s.dataset.retrato); if (!f || !s.isConnected) return; const img = Object.assign(new Image(), { alt: '', decoding: 'async' }); if (f.foco) img.style.objectPosition = `${f.foco[0] * 100}% ${f.foco[1] * 100}%`;
    img.onload = () => { s.querySelector('img')?.remove(); s.append(img); if (f.minha) setTimeout(() => URL.revokeObjectURL(f.url), 1000); }; img.src = f.url;
  }

  /* --------------------------------------------------------------- telas */

  async function conta() {
    const l = await lista('aqui'), generos = {}; for (const x of l) (generos[x.sci.split(' ')[0]] ??= []).push(x.sci); const porGravacao = new Map(); for (const e of E) if (e.gravacao) porGravacao.set(e.gravacao, (porGravacao.get(e.gravacao) || 0) + 1);
    return { especies: por, encontros: E, porGravacao, generoCompleto: Object.values(generos).some(g => g.length >= 3 && g.every(s => por.has(s))) };
  }

  let vez = 0, montado = '';
  async function abrir() {
    const t = $('tela-album'), minha = ++vez; await pronto; await reler().catch(() => {}); const semLugar = !prefs.lugar, qual = semLugar && escopo !== 'minhas' ? 'minhas' : escopo, [l, a] = await Promise.all([lista(qual), conta()]); if (minha !== vez) return;
    // nada mudou desde a última vez: a página fica como estava, no mesmo ponto da rolagem
    const como = JSON.stringify([qual, mostrar, prefs.lugar?.nome, app.pais(), l.length, l[0]?.sci, l.at(-1)?.sci, E.length, E.at(-1)?.id, capas()]); if (como === montado && t.querySelector('.folha-album')) return; montado = como;
    const tenho = l.filter(x => por.has(x.sci)).length, f = faseDe(por.size), parte = f.ate ? (por.size - f.de) / (f.ate - f.de) : 1, familias = new Map(); l.forEach((x, i) => { x.n = i + 1; if (mostrar === 'coladas' ? por.has(x.sci) : mostrar === 'faltam' ? !por.has(x.sci) : true) familias.set(x.fam, [...(familias.get(x.fam) || []), x]); });
    // as que a pessoa encontrou e não são da lista deste lugar também precisam aparecer
    const deFora = qual === 'minhas' || mostrar === 'faltam' ? [] : (await lista('minhas')).filter(x => !l.some(y => y.sci === x.sci));
    const totais = {}; for (const x of l) { const q = totais[x.fam] ??= [0, 0]; q[1]++; if (por.has(x.sci)) q[0]++; }
    const textos = (await dados('fichas')).familias, onde = { aqui: prefs.lugar ? `em ${limpo(prefs.lugar.nome)}` : '', pais: app.pais() ? `em ${limpo((await dados('mundo')).paises[app.pais()] || '')}` : '', minhas: '' }[qual];
    t.innerHTML = `<h1>Álbum</h1>
      <div class="fase"><div class="ovo" style="--parte:${parte.toFixed(3)}"><b>${por.size}</b></div><div><p class="nome">${f.nome}</p><p class="suave">${por.size ? `${plural(por.size, 'espécie', 'espécies')}, ${plural(E.length, 'encontro', 'encontros')}.` : 'Nenhuma figurinha ainda.'}${f.ate ? ` Falta${f.ate - por.size > 1 ? 'm' : ''} ${f.ate - por.size} para “${f.proxima}”.` : ''}</p></div></div>
      ${semLugar ? '<div class="vazio" style="padding-inline:0">Escolha o seu lugar para ver quais figurinhas dá para colar por aí.<button class="cheio" data-abrir-lugar>Escolher lugar</button></div>' : `<div class="troca" role="group" aria-label="Que figurinhas mostrar">${[['aqui', 'Da região'], ['pais', 'Do país'], ['minhas', 'As minhas']].map(([k, r]) => `<button data-escopo="${k}" aria-pressed="${k === qual}">${r}</button>`).join('')}</div>`}
      ${qual === 'minhas' ? '' : `<div class="placar"><p><b>${tenho.toLocaleString('pt-BR')}</b> de ${l.length.toLocaleString('pt-BR')} ${onde}</p><div class="barra"><span style="width:${(l.length ? tenho / l.length * 100 : 0).toFixed(1)}%"></span></div></div>
      <div class="fichas" role="group" aria-label="Filtrar">${[['todas', 'Todas'], ['coladas', 'Coladas'], ['faltam', 'Faltam']].map(([k, r]) => `<button data-mostrar="${k}" aria-pressed="${k === mostrar}">${r}</button>`).join('')}</div>`}
      <details class="medalhas"><summary>Conquistas: ${MEDALHAS.filter(m => { const [q, de] = m.quanto(a); return q >= de; }).length} de ${MEDALHAS.length}</summary><ul>${MEDALHAS.map(m => { const [q, de] = m.quanto(a), ok = q >= de; return `<li${ok ? ' class="ganha"' : ''}><span class="medalha"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${m.d}"/></svg></span><span><b>${m.nome}</b><span class="sub">${m.regra}${!ok && de > 1 ? ` (${Math.min(q, de)} de ${de})` : ''}</span></span></li>`; }).join('')}</ul></details>
      ${familias.size || deFora.length ? '' : `<p class="vazio" style="padding-inline:0">${mostrar === 'faltam' ? 'Não falta nenhuma. O álbum está completo!' : qual === 'minhas' || mostrar === 'coladas' ? 'Grave um canto ou tire uma foto. Quando o app reconhecer a espécie, toque em “Colar no álbum”.' : 'Preparando a lista da sua região…'}</p>`}`;
    // as famílias entram aos poucos: num país inteiro são centenas de figurinhas
    if (deFora.length) t.insertAdjacentHTML('beforeend', `<section class="folha-album"><header><h2>De outros lugares</h2><span class="tanto">${deFora.length}</span></header><p class="suave">Você encontrou, mas não ${deFora.length === 1 ? 'é esperada' : 'são esperadas'} por aqui.</p><div class="figurinhas">${deFora.map(x => figurinha(x)).join('')}</div></section>`), retratos(t);
    // o convite para guardar uma cópia só entra depois da última família: antes disso ele fugiria do dedo
    const convidar = () => t.insertAdjacentHTML('beforeend', '<div class="guardar-copia"><p class="suave">Seu álbum fica só neste aparelho.<br>Guarde uma cópia dele num arquivo.</p><button class="quieto" data-exportar>Exportar meu álbum</button></div>');
    const fila = [...familias]; const mais = () => {
      if (minha !== vez) return; const g = fila.shift(); if (!g) return convidar(); const [fam, xs] = g, generos = new Map(); for (const x of xs) generos.set(x.sci.split(' ')[0], [...(generos.get(x.sci.split(' ')[0]) || []), x]);
      const titulo = `<h2>${limpo(fam)}</h2><span class="tanto">${totais[fam][0]} de ${totais[fam][1]}</span>`;
      t.insertAdjacentHTML('beforeend', `<section class="folha-album" data-familia="${limpo(fam)}"><header>${familias.size > 2 ? `<button data-familias aria-label="${limpo(fam)}, ${totais[fam][0]} de ${totais[fam][1]}. Ir para outra família">${titulo}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button>` : titulo}</header>${textos[fam] ? `<p class="suave">${limpo(textos[fam][0])}</p>` : ''}${[...generos].map(([g, ys]) => `<h3><i>${limpo(g)}</i></h3><div class="figurinhas">${ys.map(x => figurinha(x, { noGenero: true })).join('')}</div>`).join('')}</section>`);
      retratos(t); prender(t, t.lastElementChild.firstElementChild); fila.length ? setTimeout(mais, 0) : convidar();
    }; soltar(); mais();
  }

  // o nome da família só ganha fundo quando gruda no alto, com as figurinhas passando por baixo
  let vigia = null; const soltar = () => { vigia?.disconnect(); vigia = null; };
  const prender = (t, alto) => { vigia ??= new IntersectionObserver(l => { for (const x of l) x.target.classList.toggle('presa', !!x.rootBounds && x.boundingClientRect.top < x.rootBounds.top); }, { root: t, rootMargin: `${-1 - parseFloat(getComputedStyle(t).paddingTop) - parseFloat(getComputedStyle(alto).top)}px 0px 0px`, threshold: [0, .5, 1] }); vigia.observe(alto); };

  // a lista de um país é comprida: o nome da família fica no alto enquanto se passa por ela, e um toque nele leva a qualquer outra
  function folhaFamilias() {
    folha(`<h2>Ir para uma família</h2><ul class="lista">${[...$('tela-album').querySelectorAll('[data-familia]')].map(s => `<li><button class="cartao familia-linha" data-ir-familia="${limpo(s.dataset.familia)}"><span class="nome">${limpo(s.dataset.familia)}</span><span class="tanto">${s.querySelector('.tanto').textContent}</span></button></li>`).join('')}</ul>`);
  }
  function irPara(fam) { $('folha').close(); const s = $('tela-album').querySelector(`[data-familia="${CSS.escape(fam)}"]`); s?.scrollIntoView({ block: 'start' }); s?.querySelector('header button')?.focus({ preventScroll: true }); }

  // Uma figurinha: a foto, os números dos encontros e cada um deles
  async function abrirFigurinha(s, vivo) {
    const t = $('tela-figurinha'); t.scrollTop = 0; t.innerHTML = '<button class="voltar" data-voltar>‹ Voltar</button>'; await pronto; await reler().catch(() => {}); if (!vivo()) return; const sci = s.sci, l = por.get(sci) || [], e = ficha(sci);
    if (!l.length) {
      t.innerHTML = `<button class="voltar" data-voltar>‹ Voltar</button><div class="festa">${figurinha({ sci, grupo: e?.grupo })}</div><div class="titulo"><h1>${nome(sci)}</h1>${e?.pop ? `<p class="cientifico"><i>${limpo(sci)}</i></p>` : ''}<p>Esta ainda falta no seu álbum. ${app.reconhece(sci) ? '' : 'O app ainda não reconhece o canto desta espécie, mas você pode anotar se a encontrar.'}</p></div>
        <div class="acoes"><button class="cheio" data-sci="${limpo(sci)}">Ver como ela é e ouvir o canto</button><button class="quieto" data-anotar="${limpo(sci)}">Eu já encontrei esta</button></div>`; retratos(t); return;
    }
    const horas = Array(24).fill(0), meses = Array(12).fill(0), lugares = new Map(); for (const x of l) { const d = new Date(x.quando); horas[d.getHours()]++; meses[d.getMonth()]++; const k = x.lugar?.nome || 'Lugar não informado', q = lugares.get(k) || { n: 0, lugar: x.lugar }; q.n++; lugares.set(k, q); }
    const ouvida = l.filter(x => x.como.includes('canto')).length, vista = l.filter(x => x.como.includes('foto') || x.como === 'visto').length, pontos = [...lugares.values()].filter(q => q.lugar).map(q => [q.lugar.lat, q.lugar.lon]);
    t.innerHTML = `<button class="voltar" data-voltar>‹ Voltar</button><div class="festa">${figurinha({ sci, grupo: e?.grupo }).replace('data-fig=', 'data-trocar-foto=')}</div>
      <div class="titulo"><h1>${nome(sci)}</h1>${e?.pop ? `<p class="cientifico"><i>${limpo(sci)}</i></p>` : ''}<p class="suave">No álbum desde ${dia(l[0].quando)}.<span data-credito-foto></span></p><div class="acoes"><button class="quieto" data-trocar-foto="${limpo(sci)}">Trocar a foto</button><button class="quieto" data-sci="${limpo(sci)}">Página da espécie</button></div></div>
      <section class="bloco"><h2>Seus encontros</h2><ul class="numeros"><li><b>${l.length}</b>${l.length === 1 ? 'encontro' : 'encontros'}</li><li><b>${ouvida}</b>${ouvida === 1 ? 'vez pelo canto' : 'vezes pelo canto'}</li><li><b>${vista}</b>${vista === 1 ? 'vez vista' : 'vezes vista'}</li><li><b>${pontos.length}</b>${pontos.length === 1 ? 'lugar' : 'lugares'}</li></ul></section>
      <section class="bloco"><h2>A que horas</h2>${barras([...horas.slice(12), ...horas.slice(0, 12)], i => `${(i + 12) % 24} h`, i => (i + 12) % 24 % 6 === 0 ? `${(i + 12) % 24} h` : '')}<p class="suave">${quandoMais(horas)}</p></section>
      <section class="bloco"><h2>Em que meses</h2>${barras(meses, i => MESES[i], i => MESES[i][0].toUpperCase())}</section>
      <section class="bloco"><h2>Onde</h2>${pontos.length ? '<div class="mapa"><canvas data-mapa role="img" aria-label="Mapa dos seus encontros"></canvas></div>' : ''}<ul class="lugares">${[...lugares].sort((a, b) => b[1].n - a[1].n).map(([k, q]) => `<li><span>${limpo(k)}</span><b>${plural(q.n, 'vez', 'vezes')}</b></li>`).join('')}</ul></section>
      <section class="bloco"><h2>Um por um</h2><ul class="lista encontros">${l.slice().reverse().map(x => `<li><${x.gravacao ? `button class="cartao" data-gravacao="${x.gravacao}"` : 'div class="cartao"'}><span class="nome">${diaHora(x.quando)}</span><span class="sub">${{ canto: 'Pelo canto', foto: 'Pela foto', 'canto e foto': 'Pelo canto e pela foto', visto: 'Anotado por você' }[x.como] || ''}${x.certeza ? `, ${x.certeza.pct}% (${x.certeza.texto})` : ''}${x.lugar ? `<br>${limpo(x.lugar.nome)}` : ''}</span></${x.gravacao ? 'button' : 'div'}><button class="tirar" data-tirar="${x.id}" aria-label="Tirar este encontro do álbum">Não era ela</button></li>`).join('')}</ul></section>
      <div class="acoes"><button class="quieto" data-anotar="${limpo(sci)}">Anotar outro encontro</button></div>`;
    retratos(t); fotoDe(sci).then(f => { if (f?.minha) URL.revokeObjectURL(f.url); const c = t.querySelector('[data-credito-foto]'); if (f?.app && c && vivo()) c.innerHTML = ` Foto: <a target="_blank" rel="noopener" href="${paginaDaFoto(f.app)}">${limpo(credito(f.app))}</a>.`; }); const tela = t.querySelector('[data-mapa]');
    if (tela) { tela.dataset.sci = sci; const m = (await dados('mundo')).especies.find(x => x[0] === sci); if (vivo()) desenharMapa(tela, { sci, paises: m ? m[3].split(',').filter(Boolean) : [], meus: pontos, online: false }); }
  }
  // barras de uma cor só, com o número ao tocar
  const barras = (v, titulo, eixo) => { const m = Math.max(1, ...v); return `<div class="barras" role="img" aria-label="${v.map((n, i) => n ? `${titulo(i)}: ${n}` : '').filter(Boolean).join('; ') || 'nenhum'}">${v.map((n, i) => `<span class="coluna" data-dica="${titulo(i)}: ${plural(n, 'vez', 'vezes')}" tabindex="${n ? 0 : -1}"><i style="height:${n ? Math.max(6, n / m * 100).toFixed(1) : 0}%"></i><small>${eixo(i)}</small></span>`).join('')}</div>`; };
  function quandoMais(h) { const n = h.reduce((s, x) => s + x, 0); if (n < 3) return 'Com mais encontros, aparece aqui o melhor horário para procurar.'; let melhor = 0, q = -1; for (let i = 0; i < 24; i++) { const s = h[i] + h[(i + 1) % 24] + h[(i + 2) % 24]; if (s > q) { q = s; melhor = i; } } return `${Math.round(q / n * 100)}% dos seus encontros foram entre ${melhor} h e ${(melhor + 3) % 24} h.`; }

  /* ----------------------------------------------------------- escolher a foto */

  async function trocarFoto(sci) {
    const c0 = capas()[sci], minhas = [...new Set([...(por.get(sci) || []).filter(e => e.foto).map(e => e.foto), ...(typeof c0 === 'number' ? [c0] : [])])]; folha(`<div><h2>A foto da figurinha</h2><p class="suave" style="margin-top:8px">Use uma foto sua, a que vem no app ou uma do iNaturalist.</p></div><div class="escolhas" id="escolhas"></div><button class="cheio" data-foto-nova="${limpo(sci)}">Escolher uma foto minha</button>`);
    const c = $('escolhas'); for (const id of minhas) { const b = (await cofre.pegarFoto(id).catch(() => null))?.corte; if (b && $('escolhas')) c.insertAdjacentHTML('beforeend', `<button data-capa="${id}" data-de="${limpo(sci)}"><img alt="Sua foto" src="${URL.createObjectURL(b)}"></button>`); }
    const e = ficha(sci), f = e && await app.miniatura(e).catch(() => null); if (f && $('escolhas')) c.insertAdjacentHTML('beforeend', `<button data-capa="app" data-de="${limpo(sci)}"><img alt="Foto do app" src="${limpo(f.cartao || f.media || f.mini)}"><small>${limpo(credito(f))}</small></button>`);
    if (!e) return; const { fotos } = await fotosDe(e).catch(() => ({ fotos: [] })); doInat = fotos.filter(x => !x.local); if ($('escolhas')) $('escolhas').insertAdjacentHTML('beforeend', doInat.map((x, k) => `<button data-do-inat="${k}" data-de="${limpo(sci)}"><img alt="Foto do iNaturalist" src="${limpo(x.mini)}"><small>${limpo(credito(x))}</small></button>`).join(''));
  }
  let doInat = [];
  async function usarDoInat(sci, k) {      // guarda uma cópia no aparelho, com o crédito, para a figurinha não depender da internet
    const x = doInat[k]; try { const b = await (await fetch(x.media, { mode: 'cors' })).blob(); definirCapa(sci, await cofre.guardarFoto({ corte: b, inteira: b, quadro: { x: .5, y: .5, z: 1 }, de: { id: x.id, autor: x.autor, lic: x.lic } })); $('folha').close(); app.renovar(); recado('Foto trocada.'); } catch { recado('Não consegui baixar esta foto agora.'); }
  }
  const definirCapa = (sci, qual) => { anotar('capas', { ...capas(), [sci]: qual }); };
  // uma foto da galeria, só para ilustrar: o app não a usa para identificar
  async function receberImagem(sci, arquivo) {
    try { const b = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }), m = Math.min(b.width, b.height), L = Math.min(1024, m), c = new OffscreenCanvas(L, L); c.getContext('2d').drawImage(b, (b.width - m) / 2, (b.height - m) / 2, m, m, 0, 0, L, L); const corte = await c.convertToBlob({ type: 'image/jpeg', quality: .88 }); definirCapa(sci, await cofre.guardarFoto({ corte, inteira: corte, quadro: { x: .5, y: .5, z: 1 } })); app.renovar(); recado('Foto trocada.'); }
    catch { recado('Não consegui usar esta foto. Tente uma em JPG ou PNG.'); }
  }
  // um registro só de foto que ganhou o canto vira outro registro: os encontros acompanham
  // Devolve falso se algum encontro pode ter ficado no registro antigo: aí ele não pode ser apagado
  async function mudarRegistro(de, para) {
    await pronto; if (!await relido()) return false; let todos = true;
    for (const e of E) if (e.gravacao === de) try { await cofre.guardarEncontro({ ...e, gravacao: para }); e.gravacao = para; } catch { todos = false; }
    return todos;
  }

  // o que os botões do álbum fazem; devolve verdadeiro quando o toque era daqui
  async function toque(d) {
    if (d.escopo) { escopo = d.escopo; anotar('escopo', escopo); return abrir(), true; }
    if (d.mostrar) { mostrar = d.mostrar; return abrir(), true; }
    if ('familias' in d) return folhaFamilias(), true;
    if (d.irFamilia) return irPara(d.irFamilia), true;
    if (d.trocarFoto) return trocarFoto(d.trocarFoto), true;
    if (d.doInat) { await usarDoInat(d.de, +d.doInat); return true; }
    if (d.capa) { definirCapa(d.de, d.capa === 'app' ? 'app' : +d.capa); $('folha').close(); app.renovar(); return true; }
    if (d.tirar) { if (!await relido()) return true; const x = E.find(e => e.id === +d.tirar); if (!x) return true; try { await cofre.apagarEncontro(x.id); } catch { recado('Não consegui apagar agora. Tente de novo.'); return true; } organizar(E.filter(e => e !== x)); recado(por.has(x.sci) ? 'Encontro apagado.' : 'Encontro apagado. A figurinha saiu do álbum.'); app.renovar(); return true; }
    if (d.anotar) { await colar({ sci: d.anotar, quando: Date.now(), lugar: prefs.lugar, como: 'visto', situacao: app.situacaoDe(d.anotar) }); app.renovar(); return true; }
    return false;
  }

  return { pronto, quantas: () => por.size, tem: sci => por.has(sci), vezes: sci => por.get(sci)?.length || 0, encontroDe: g => E.filter(e => e.gravacao === g), usaFoto: id => E.some(e => e.foto === id), reler, colar, contar, abrir, abrirFigurinha, toque, receberImagem, mudarRegistro };
}
