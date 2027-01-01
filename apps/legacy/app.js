// O maestro do app: liga os botões, as telas, o microfone e os modelos.
import { criarAlbum } from './album.js';
import { credito as creditoDoCanto, explicarTipos } from './cantos.js';
import { dados, ondeFica, semAcento, situacoesEm } from './catalogo.js';
import { Decisor, REGRAS, certeza, conferirNome } from './decisao.js';
import { apagar3d } from './bicho3d.js';
import { criarEnsino } from './ensino.js';
import { Espectrograma } from './espectrograma.js';
import { asDaFoto, camera, criarFoto } from './foto.js';
import { credito, miniatura, paginaDaFoto } from './fotos.js';
import * as cofre from './gravacoes.js';
import { RARIDADE, abrirRegua, chanceDaCandidata, chanceDoCanto } from './juntar.js';
import { buscarCidade, nomeDoPonto, semanaDoAno } from './lugar.js';
import { acordar, perereca, plantar } from './mata.js';
import { olhos } from './olhos.js';
import { abrirPagina } from './pagina.js';
import { criarGrupos } from './grupos.js';
import { criarPerto } from './perto.js';
import { criarRegistro } from './registro.js';
import { quandoChegar } from './vigia.js';
import { Escuta, JANELA, TAXA, abrirArquivo, duracaoDe, emJanelas, fazerWav, mono, para16bits, para32k, volume } from './som.js';

const $ = id => document.getElementById(id);
const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const relogio = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const milhar = n => n.toLocaleString('pt-BR');
const LIMITE = 15 * 60;   // uma gravação para sozinha em 15 minutos
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// preferências guardadas no aparelho
const VERSAO = '10.4, de 1º de janeiro de 2027';      // aparece no fim dos Ajustes; mude junto com o CACHE de sw.js
const lembrar = (nome, padrao) => { try { return JSON.parse(localStorage.getItem('coaxo-' + nome)) ?? padrao; } catch { return padrao; } };
const anotar = (nome, valor) => { try { localStorage.setItem('coaxo-' + nome, JSON.stringify(valor)); } catch {} };
const prefs = { lugar: lembrar('lugar', null), sensibilidade: lembrar('sensibilidade', 'normal'), vermelha: lembrar('vermelha', false), teste: lembrar('teste', true), pais: lembrar('pais', null) };

let info = null, doKit = [], portoes = {}, tetos = {}, gravadas = {}, parecidasDoModelo = {}, quaseIguais = {};       // o que vem no app: modelo aberto e espécies ensinadas no computador
let especies = [], indice = new Map(), ruidos = [], parecidas = {}, gemeas = {}, chances = null, situacoes = null, paisDaqui = null, sessao = null, filtro = 'aqui', instalar = null;

/* ---------------------------------------------------------------- modelo */

const ouvido = new Worker(new URL('ouvido.js', import.meta.url), { type: 'module' });
const esperando = new Map(); let pedido = 0, modeloPronto, avisarPronto; modeloPronto = new Promise(ok => { avisarPronto = ok; });
ouvido.onmessage = ({ data: m }) => {
  if (m.tipo === 'progresso') { $('dica').textContent = `Preparando o ouvido do app: ${Math.round(m.parte * 100)}%`; $('botao').style.setProperty('--ar', m.parte - 1); return; }
  if (m.tipo === 'aula') { if ($('andamento')) $('andamento').value = m.parte; return; }
  const p = esperando.get(m.id); esperando.delete(m.id);
  m.tipo === 'feito' ? p.ok(m.valor) : p.erro(new Error(m.erro));
};
ouvido.onerror = () => falhouAbrir('o navegador não conseguiu abrir o modelo');
const pedir = (tarefa, dados, levar = []) => new Promise((ok, erro) => { esperando.set(++pedido, { ok, erro }); ouvido.postMessage({ id: pedido, tarefa, dados }, levar); });

async function iniciar() {
  mostrarLugar(); $('botao').style.setProperty('--ar', -1);
  try {
    const abrirJson = (nome, reserva) => fetch(nome).then(r => { if (!r.ok) throw new Error(nome); return r.json(); }).catch(e => { if (reserva) return reserva; throw e; });
    const [modelo, extra, par, igu] = await Promise.all([abrirJson('modelo/especies.json'), abrirJson('modelo/extra.json', { especies: [] }), dados('parecidas').catch(() => ({})), dados('iguais').catch(() => ({})), abrirRegua()]);
    info = modelo; doKit = extra.especies; portoes = extra.portao || {}; tetos = extra.teto || {}; gravadas = extra.lugares || {}; parecidasDoModelo = par; quaseIguais = igu; ruidos = info.ruidos;
    await pedir('carregar', { info, somar: await montarEspecies(), tamanho: 34e6 }); avisarPronto();
    await verLugar();
    document.body.dataset.pronto = 1; $('botao').style.setProperty('--ar', 0);
    $('botao').disabled = false;
    estado('parado');
  } catch (e) { falhouAbrir(e.message); }
}
function falhouAbrir(motivo) { $('dica').innerHTML = `Não consegui abrir o modelo (${limpo(motivo)}). Confira a internet e <a href="">tente de novo</a>.`; }

// Junta ao modelo aberto o que foi ensinado, no computador ou neste celular. Quem já existia soma o que aprendeu; quem não existia entra no fim da lista.
async function montarEspecies() {
  const daqui = (await cofre.ensinadas().catch(() => [])).filter(e => e.estado === 'sabe'), linhas = [], somadas = [], iguais = [];
  especies = info.especies.map(e => ({ ...e, gravada: gravadas[e.sci], trocado: e.sci in tetos })); indice = new Map(especies.map((e, i) => [e.sci, i])); parecidas = { ...parecidasDoModelo }; gemeas = {};
  for (const e of [...doKit, ...daqui]) {
    const ficha = e.ficha || e; let i = indice.get(e.sci); if (i === undefined) { i = especies.length; indice.set(e.sci, i); especies.push({ sci: e.sci, pop: ficha.pop, ap: ficha.ap, en: ficha.en, fam: ficha.fam, grupo: ficha.grupo, inat: ficha.inat, gbif: ficha.gbif, pa: ficha.pa, intro: ficha.intro, am: 0 }); }
    const v = especies[i]; especies[i] = { ...v, am: (v.am || 0) + e.am, pontos: [...(v.pontos || []), ...(e.pontos || [])], ensinada: { aqui: !!e.estado, am: e.am, gravacoes: e.estado ? 0 : e.gravacoes, noites: e.noites || e.am, antes: v.am || 0, uma: !!e.uma, teste: e.teste, creditos: [...(v.ensinada?.creditos || []), ...(e.creditos || [])] } };
    linhas.push({ dono: i, aqui: !!e.estado, teto: e.uma ? REGRAS.tetoUma : 1, pesos: typeof e.pesos === 'string' ? e.pesos : Float32Array.from(e.pesos), vies: e.vies }); if (e.parecidas) somadas.push([i, e.parecidas]); if (e.gemeas) iguais.push([i, e.gemeas]);
  }
  for (const [i, l] of somadas) parecidas[i] = [...new Set([...(parecidas[i] || []), ...l.map(s => indice.get(s)).filter(j => j !== undefined && j !== i)])];
  for (const [i, l] of iguais) gemeas[i] = l.map(s => indice.get(s)).filter(j => j !== undefined);
  const porNumero = o => Object.entries(o).map(([s, v]) => [indice.get(s), v]).filter(([j]) => j !== undefined);
  return { total: especies.length, linhas, portao: porNumero(portoes), tetos: porNumero(tetos) };
}
async function atualizarEspecies() { await pedir('montar', await montarEspecies()); await verLugar(); if (atual.tela === 'especie') paginaDe(atual); }

// Que espécies são esperadas neste lugar e nesta época.
// Um vídeo pode vir de qualquer canto do mundo: ao conferir um nome, o lugar da pessoa não entra na conta.
async function verLugar() {
  await modeloPronto; const lugar = prefs.lugar, c = lugar ? await pedir('chances', { ...lugar, semana: semanaDoAno() }) : null, [s, p] = await Promise.all([situacoesEm(especies, lugar, c), lugar ? ondeFica(lugar.lat, lugar.lon) : null]);
  if (prefs.lugar !== lugar) return; chances = c; situacoes = s; paisDaqui = p?.pais || null; if (atual.tela === 'perto') listarEspecies(); if (atual.tela === 'album') album.abrir();
}
// as espécies do lugar, da mais provável para a menos
const daqui = () => { if (!situacoes) return []; const chance = i => (especies[i].ensinada?.aqui ? 2 : chances?.[i] ?? 0) + (situacoes[i] === 'esperada' ? 1 : 0); return especies.map((e, i) => i).filter(i => ['esperada', 'rara'].includes(situacoes[i])).sort((a, b) => chance(b) - chance(a)).map(i => ({ sci: especies[i].sci, situacao: situacoes[i] })); };

/* ----------------------------------------------------------------- telas */

// Cada tela entra no histórico do navegador: assim o botão "voltar" do celular funciona como em qualquer app.
const ABAS = ['ouvir', 'foto', 'perto', 'album', 'gravacoes']; let atual = { tela: 'ouvir', n: 0 }, pilha = [atual], semHistorico = false;
function abrir(tela, extra = {}, troca = false) {
  if (sessao && ABAS.includes(tela) && !extra.ouvindo) return recado('Pare a escuta antes de sair desta tela.');
  if (tela === atual.tela && ABAS.includes(tela) && !extra.ouvindo && !troca && !extra.para) return $('tela-' + tela).scrollTo({ top: 0, behavior: calmo() ? 'auto' : 'smooth' });      // tocar de novo na aba volta ao começo dela
  if (tela === 'ouvir' && !extra.ouvindo && !troca && atual.n) { const n = atual.n; if (!semHistorico) return history.go(-n); pilha.length = 1; return mostrar(pilha[0]); }
  if (ABAS.includes(tela) && atual.tela !== 'ouvir' && ABAS.includes(atual.tela)) troca = true;
  const novo = { tela, ...extra, n: troca ? atual.n : atual.n + 1 };
  if (troca) pilha.pop(); pilha.push(novo); try { history[troca ? 'replaceState' : 'pushState'](novo, ''); } catch { semHistorico = true; }
  mostrar(novo);
}
function voltar() { if (!atual.n) return mostrar({ tela: 'ouvir', n: 0 }); if (!semHistorico) return history.back(); pilha.pop(); mostrar(pilha.at(-1)); }
addEventListener('popstate', e => { const s = e.state?.tela ? e.state : { tela: 'ouvir', n: 0 }; s.rolagem = pilha.find(x => x.n === s.n && x.tela === s.tela)?.rolagem; pilha.length = Math.min(pilha.length, s.n); pilha.push(s); $('folha').close(); mostrar(s); });
try { history.replaceState(atual, ''); } catch { semHistorico = true; }

function mostrar(s) {
  const antes = atual, seta = document.querySelector(`#tela-${antes.tela}`); document.body.dataset.tela = s.tela; document.body.toggleAttribute('data-rolou', false); if (seta) antes.rolagem = seta.scrollTop; atual = s; calar(); apagar3d(); if (antes.tela === 'gravacao') registro.largar();
  for (const x of document.querySelectorAll('main>section')) x.hidden = x.id !== 'tela-' + s.tela;
  const aba = s.tela === 'foto' ? 'ouvir' : ABAS.includes(s.tela) ? s.tela : s.aba || (antes.tela === 'foto' ? 'ouvir' : antes.aba || antes.tela); atual.aba = ABAS.includes(s.tela) ? undefined : aba;      // a foto é um dos jeitos de descobrir: não tem botão próprio embaixo
  for (const b of document.querySelectorAll('nav button')) b.dataset.tela === aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  if (s.tela === 'ouvir' && !s.ouvindo && sessao) parar();                       // o botão "voltar" do celular também para a escuta
  if (s.tela === 'ouvir') { crescerMata(); if (!sessao && document.body.dataset.pronto) estado('parado'); }
  const voltou = antes.n > s.n;                                                  // ao voltar de uma espécie, a lista continua onde estava
  if (s.tela === 'gravacoes') registro.listar();
  if (s.tela === 'foto') { if (!voltou || !$('tela-foto').children.length) foto.inicio(s.para || null); }
  if (s.tela === 'perto' && !(voltou && $('perto').children.length + $('especies').children.length)) listarEspecies();
  if (s.tela === 'album') album.abrir().then(() => { if (atual === s && voltou && s.rolagem) requestAnimationFrame(() => { if ($('tela-album').scrollTop < 9) $('tela-album').scrollTop = s.rolagem; }); });
  if (s.tela === 'figurinha') album.abrirFigurinha(s, () => atual === s);
  if (s.tela === 'gravacao') registro.abrir(s, () => atual === s);
  if (s.tela === 'especie') paginaDe(s);
  if (s.tela === 'grupos') { $('tela-grupos').scrollTop = 0; grupos.abrir(s, () => atual === s).then(() => { if (atual === s && voltou && s.rolagem) $('tela-grupos').scrollTop = s.rolagem; }).catch(e => { console.error(e); recado('Não consegui abrir esta página agora.'); }); }
}
function estado(e) {
  $('tela-ouvir').dataset.estado = e; const ouvindo = e === 'ouvindo';
  document.querySelector('.visor').hidden = !ouvindo; $('fotografar').hidden = !!sessao?.dito || !!sessao?.aula || !!sessao?.exemplo; $('fotos-da-sessao').innerHTML = ''; $('rotulo').textContent = { ouvindo: 'Parar', pedindo: 'Cancelar' }[e] || 'Ouvir'; $('botao').ariaLabel = $('rotulo').textContent;
  $('dica').textContent = ouvindo ? 'Ouvindo… deixe o celular parado, apontado para o som.' : e === 'pedindo' ? 'Toque em “Permitir” para o app usar o microfone.' : prefs.lugar ? 'Toque na perereca para ouvir. O som não sai do seu aparelho.' : 'Antes de ouvir, escolha o seu lugar lá em cima. Sem ele, o app erra mais.';
}
let some; function recado(t) { $('recado').textContent = t; $('recado').classList.add('mostra'); clearTimeout(some); some = setTimeout(() => $('recado').classList.remove('mostra'), 4200); }
function folha(html) { $('conteudo-folha').innerHTML = html; if (!$('folha').open) $('folha').showModal(); $('folha').scrollTop = 0; }
$('folha').onclick = e => { if (e.target === $('folha')) $('folha').close(); };

/* ------------------------------------------------------ linhas de espécie */

const emTeste = e => (e.am || 0) < REGRAS.poucasAmostras;
const medida = c => `<span class="grau"><b>${c.pct}%</b>${c.texto}</span>`;      // quanto confiar: a porcentagem e a frase
// o aro em volta da foto diz a mesma coisa sem palavras: fecha conforme a certeza
const aro = c => `<svg class="aro" viewBox="0 0 100 100" aria-hidden="true"><circle class="leito" cx="50" cy="50" r="48"/><circle data-parte cx="50" cy="50" r="48" pathLength="100" stroke-dasharray="${c.pct} 100"/></svg>`;
const retrato = (sci, grupo, c = null) => `<span class="mini" data-mini="${limpo(sci)}">${olhos(sci, grupo)}${c ? aro(c) : ''}</span>`;
const raro = situacao => RARIDADE[situacao] ? `<em class="raro"><span class="bolinha ${RARIDADE[situacao].cor}"></span>${RARIDADE[situacao].texto}</em>` : '';
const legendaBolinhas = '<p class="legenda-bolinhas"><span class="bolinha laranja"></span> incomum neste lugar e nesta época<br><span class="bolinha vermelha"></span> rara aqui ou fora da área: confirme com cuidado</p>';
const marcas = (e, situacao) => (emTeste(e) ? '<em class="marca-teste">em teste</em>' : '') + raro(situacao);
const nome = (e, situacao) => e.pop ? `<span class="nome">${limpo(e.pop)}</span><span class="sub"><i>${limpo(e.sci)}</i>${marcas(e, situacao)}</span>` : `<span class="nome"><i>${limpo(e.sci)}</i></span><span class="sub">${limpo(e.grupo)}${marcas(e, situacao)}</span>`;
// c: a chance { pct, grau, texto }, quando a linha é um palpite
const linha = (i, c = null, situacao = null) => `<button class="linha" data-sci="${limpo(especies[i].sci)}"${c ? ` data-grau="${c.grau}"` : ''}>${retrato(especies[i].sci, especies[i].grupo, c)}<span>${nome(especies[i], situacao)}</span>${c ? medida(c) : ''}</button>`;
const linhaDeFora = (sci, fam, pelaFoto) => `<button class="linha${pelaFoto ? '' : ' sem-canto'}" data-sci="${limpo(sci)}">${retrato(sci)}<span><span class="nome"><i>${limpo(sci)}</i></span><span class="sub">${limpo(fam)}, ${pelaFoto ? 'só pela foto' : 'o app ainda não reconhece'}</span></span></button>`;
// uma linha pelo nome científico, mesmo de espécie que o app só reconhece por foto
const linhaDe = (sci, c = null, situacao = null) => indice.has(sci) ? linha(indice.get(sci), c, situacao) : `<button class="linha" data-sci="${limpo(sci)}"${c ? ` data-grau="${c.grau}"` : ''}>${retrato(sci, '', c)}<span><span class="nome"><i>${limpo(sci)}</i></span><span class="sub">o app só a reconhece por foto${raro(situacao)}</span></span>${c ? medida(c) : ''}</button>`;
const nomeCurto = sci => { const e = especies[indice.get(sci)]; return e?.pop ? limpo(e.pop) : `<i>${limpo(sci)}</i>`; };

// põe a foto em cada linha só quando ela está para aparecer na tela
async function porFoto(s) {
  const sci = s.dataset.mini, f = await miniatura(especies[indice.get(sci)] || { sci }).catch(() => null); if (!f || !s.isConnected) return;
  const img = Object.assign(new Image(), { alt: '', decoding: 'async' }); img.style.objectPosition = `${f.foco[0] * 100}% ${f.foco[1] * 100}%`;
  img.onload = () => { s.querySelector('img')?.remove(); s.prepend(img); }; img.src = s.closest('.bicho') ? f.cartao || f.mini : f.mini;
}
const olhar = raiz => raiz.querySelectorAll('.mini[data-mini]:not([data-visto])').forEach(s => { s.dataset.visto = 1; quandoChegar(s, porFoto); });

/* ------------------------------------------------ a mata da tela inicial */

let plantada = '';
async function crescerMata() {      // desenha de novo só quando a tela muda de tamanho ou entra espécie nova no álbum
  await album.pronto; const m = $('mata'), n = album.quantas(), como = [m.clientWidth, m.clientHeight, n].join(); if (!m.clientWidth || como === plantada) return; plantada = como; plantar(m, $('botao'), n);
}
document.querySelector('.toca').innerHTML = perereca(); acordar($('botao'), () => atual.tela !== 'ouvir' || !document.body.dataset.pronto);
let virando; addEventListener('resize', () => { clearTimeout(virando); virando = setTimeout(() => { if (atual.tela === 'ouvir') crescerMata(); }, 140); });

/* --------------------------------------------------------------- escutar */

const espectro = new Espectrograma($('espectro'));
const BARULHO = { voz: 'Tem gente falando ou música tocando, e isso atrapalha.', música: 'Tem gente falando ou música tocando, e isso atrapalha.', chuva: 'A chuva está cobrindo os cantos.', vento: 'O vento está batendo no microfone. Proteja o celular.', motor: 'Tem barulho de motor, e isso atrapalha.', 'água corrente': 'O barulho da água está cobrindo os cantos.' };
const novoDecisor = (onde = situacoes) => new Decisor({ total: especies.length, situacoes: onde, sensibilidade: prefs.sensibilidade, parecidas, gemeas, iguais: quaseIguais, ignorar: i => !prefs.teste && emTeste(especies[i]), treinada: i => !emTeste(especies[i]), nova: i => !!especies[i].ensinada && !especies[i].ensinada.aqui && !especies[i].ensinada.uma && especies[i].ensinada.antes < REGRAS.poucasAmostras });

const semMicrofone = e => ({
  NotAllowedError: 'O navegador não deu permissão. Toque no cadeado ao lado do endereço, libere o microfone e tente de novo.',
  NotFoundError: 'Não encontrei um microfone neste aparelho.',
  NotReadableError: 'Outro app está usando o microfone. Feche esse app e tente de novo.',
}[e.name] || `Algo falhou ao abrir o som (${limpo(e.message || e.name)}).`);

async function comecar({ exemplo = null, dito = null, aula = null, junto = null } = {}) {      // junto: um registro que só tem foto e vai ganhar o canto
  const s = sessao = { decisor: novoDecisor(exemplo || dito || aula?.origem === 'autorizada' ? null : situacoes), ultima: 0, surdo: 0, ocupado: false, quando: Date.now(), exemplo: !!exemplo, dito, aula, junto, fotos: [] };
  s.escuta = new Escuta(bloco => {
    espectro.receber(bloco); $('botao').style.setProperty('--ar', volume(bloco).toFixed(2));
    const t = s.escuta.segundos; $('relogio').textContent = relogio(t);
    if (referencia && !referencia.paused) s.surdo = t + JANELA;                  // não confundir o canto de referência com um bicho
    if (t >= JANELA && t - s.ultima >= 1 && t >= s.surdo && !s.ocupado) analisar(s, t);
    if (t >= LIMITE) parar();
  });
  s.escuta.aoAcabar = perdeu => { if (perdeu) recado('O celular interrompeu a escuta. Guardei o que deu tempo de ouvir.'); if (sessao === s) parar(); };
  estado('pedindo');
  try { await s.escuta.abrir(exemplo); }
  catch (e) {
    s.escuta.fechar(); if (sessao !== s) return; sessao = null; estado('parado'); if (e.name === 'AbortError') return;
    return folha(`<h2>O microfone não abriu</h2><p>${semMicrofone(e)}</p>
      <p class="suave">Se você abriu este endereço por dentro de outro app, abra no Chrome: lá o microfone funciona. Você também pode usar “Abrir uma gravação”.</p><button class="cheio" data-fechar>Entendi</button>`);
  }
  s.pronta = true; $('achados').innerHTML = ''; espectro.comecar(s.escuta.taxa); abrir('ouvir', { ouvindo: true }); estado('ouvindo'); manterTela(s);
}
async function manterTela(s) { try { s.tela = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && sessao?.pronta) { sessao.escuta.acordar(); manterTela(sessao); } });

async function analisar(s, t) {
  s.ocupado = true; s.ultima = t;
  try {
    const som = await para32k(s.escuta.ultimaJanela(), s.escuta.taxa), { notas, barulho, anuro } = await pedir('ouvir', { som }, [som.buffer]);
    if (sessao !== s) return;
    s.decisor.ouvir(t, notas, barulho, anuro); mostrarAchados(s.decisor);
  } catch (e) { console.error(e); } finally { s.ocupado = false; }
}

function mostrarAchados(decisor) {
  const lista = decisor.lista(), caixa = $('achados'), agora = lista.some(a => a.cantando), b = decisor.atrapalha(ruidos), duvida = !agora && decisor.duvida;
  $('dica').textContent = agora ? 'Cantando agora:' : duvida ? (duvida.length ? 'Tem anuro cantando, mas não dá para garantir qual. Pode ser:' : 'Tem anuro cantando, mas não reconheço qual.') : lista.length ? 'Ouvido até aqui:' : b ? BARULHO[b] : 'Ouvindo… deixe o celular parado, apontado para o som.';
  const quero = new Set(lista.map(a => String(a.i))); if (duvida) for (const i of duvida) if (!quero.has(String(i))) quero.add('d' + i);
  for (const li of [...caixa.children]) if (!quero.has(li.dataset.i)) li.remove();
  const por = (chave, classe, html) => { let li = caixa.querySelector(`[data-i="${chave}"]`); if (!li) { li = document.createElement('li'); li.dataset.i = chave; caixa.append(li); } li.className = classe; if (li.dataset.html !== html.chave) { li.dataset.html = html.chave; li.innerHTML = html.texto(); olhar(li); } return li; };
  if (duvida) duvida.forEach((i, k) => { if (quero.has('d' + i)) por('d' + i, 'duvida', { chave: 'd' + k, texto: () => linha(i, chanceDaCandidata(k), situacoes?.[i]) }); });
  for (const a of lista) { const c = chanceDoCanto(a), li = por(a.i, a.cantando ? 'canta' : '', { chave: c.pct + ',' + a.rivais, texto: () => linha(a.i, c, a.situacao) + rivais(a.rivais.map(j => especies[j].sci)) }); if (duvida) caixa.append(li); }
}
const rivais = l => l.length ? `<p class="rivais">Também pode ser ${l.slice(0, 3).map(s => `<button data-sci="${limpo(s)}">${nomeCurto(s)}</button>`).join(' ou ')}</p>` : '';

async function parar() {
  const s = sessao; if (!s) return; sessao = null;
  const som = s.escuta.fechar(), taxa = s.escuta.taxa; espectro.parar(); s.tela?.release?.(); $('botao').style.setProperty('--ar', 0); estado('parado');
  if (!s.pronta) return;                                                       // cancelou antes de o microfone abrir
  if (som.length < taxa * 2) { if (atual.ouvindo) voltar(); return recado('Gravação curta demais. Deixe ouvindo pelo menos 3 segundos.'); }
  await guardar(s, som, taxa, s.exemplo ? 'exemplo' : 'microfone');
}

// Fotografa sem parar a gravação. A foto é olhada depois, quando a escuta termina
async function fotografar() {
  const s = sessao; if (!s?.pronta) return; let f; try { f = await camera(); } catch (e) { return recado(e.name === 'NotAllowedError' ? 'O navegador não deixou usar a câmera. Libere no cadeado ao lado do endereço.' : 'Não consegui abrir a câmera. Você pode juntar uma foto depois.'); }
  if (!f) return; s.fotos.push(f); if (sessao === s) { const img = Object.assign(new Image(), { alt: 'Foto guardada', src: URL.createObjectURL(f.arquivo) }); $('fotos-da-sessao').append(img); } recado('Foto guardada com esta gravação.');
}
async function guardarFotosDa(s) {
  const l = []; for (const f of s.fotos || []) try { const b = await createImageBitmap(f.arquivo); l.push({ id: await cofre.guardarFoto({ corte: f.arquivo, inteira: f.arquivo, quadro: { x: f.quadro.x / b.width, y: f.quadro.y / b.height, z: f.quadro.z } }) }); b.close(); } catch { recado('Sem espaço para guardar a foto.'); }
  return [...(s.junto?.g.fotos || []), ...l];
}

// O que é dos outros não fica guardado: ao conferir um nome ou aprender com o som de alguém, o áudio some ao fechar.
async function guardar(s, som, taxa, origem, titulo = '') {
  const { decisor, quando, dito, aula, junto } = s;
  const lista = decisor.lista(), sci = i => especies[i].sci;
  const ficha = { quando, origem, titulo, taxa, duracao: som.length / taxa, lugar: prefs.lugar, duvida: lista.length ? [] : decisor.palpites().map(sci), anuro: decisor.temAnuro, barulho: decisor.barulhoGeral(ruidos), conferir: dito && julgar(dito, decisor, lista),
    achados: lista.map(a => ({ sci: sci(a.i), melhor: a.melhor, vezes: a.vezes, momentos: a.momentos, situacao: a.situacao, treinada: a.treinada, uma: !!especies[a.i].ensinada?.uma, rivais: a.rivais.map(sci) })), fotos: await guardarFotosDa(s) };
  const wav = fazerWav(som, taxa); let id;
  if (dito || aula?.origem === 'autorizada') id = 'solta' + Date.now(); else try { id = (await cofre.guardar(ficha, wav)).id; } catch { recado('Sem espaço para guardar. Esta gravação vai sumir ao fechar.'); id = 'solta' + Date.now(); }
  if (aula) { if (atual.ouvindo) abrir('ouvir', {}, true); return ensino.receber(aula, { ...emJanelas(som, taxa), lugar: origem === 'microfone' ? prefs.lugar : null }); }
  if (junto && typeof id === 'number' && await album.mudarRegistro(junto.g.id, id) && typeof junto.g.id === 'number') await cofre.apagar(junto.g.id).catch(() => {});      // sem ler o álbum, o registro antigo fica
  const { soltas } = registro; soltas.set(id, { g: { ...ficha, id }, wav, imagens: junto?.imagens }); if (soltas.size > 3) soltas.delete(soltas.keys().next().value);
  if (origem === 'microfone' && !dito) await album.contar(ficha.achados.map(a => ({ a, c: chanceDoCanto(a) })).filter(x => x.c.grau >= 3).map(({ a, c }) => ({ sci: a.sci, quando, lugar: ficha.lugar, como: 'canto', situacao: a.situacao, certeza: { pct: c.pct, texto: c.texto }, gravacao: id }))).then(l => { if (l.length) recado(l.length === 1 ? `Mais um encontro com ${especies[indice.get(l[0])]?.pop || l[0]} no seu álbum.` : `Mais ${l.length} encontros no seu álbum.`); });
  if (ABAS.includes(atual.tela)) abrir('gravacao', { id }, !!atual.ouvindo); else recado('A escuta terminou. Está em Registros.');
}

/* --------------------------------------------------------- abrir arquivo */

async function analisarArquivo(arquivo, dito = null, aula = null) {
  const longa = await duracaoDe(arquivo); if (longa > 40 * 60 || (!longa && arquivo.size > 90e6)) return folha(`<h2>Esse som é longo demais</h2><p>${longa ? `Ele tem ${Math.round(longa / 60)} minutos` : 'O arquivo é muito grande'}, e o celular não aguenta abrir tudo de uma vez. Corte o trecho com o canto, com até 15 minutos, e abra de novo.</p><button class="cheio" data-fechar>Entendi</button>`);
  let som; try { som = mono(await abrirArquivo(await arquivo.arrayBuffer())); } catch { return recado('Não consegui abrir esse arquivo de som.'); }
  if (som.length < TAXA) return recado('Esse som é curto demais.');
  if (som.length > LIMITE * TAXA) { som = som.slice(0, LIMITE * TAXA); recado('Som longo: vou analisar os primeiros 15 minutos.'); }
  if (aula) return ensino.receber(aula, { ...emJanelas(som, TAXA), lugar: null });
  const decisor = novoDecisor(dito ? null : situacoes), n = JANELA * TAXA, passo = som.length > 90 * TAXA ? 2 * TAXA : TAXA; let parou = false;
  folha(`<h2>Ouvindo o arquivo</h2><p>${limpo(arquivo.name)}</p><progress id="andamento" max="1" value="0" style="width:100%"></progress><button class="quieto" data-fechar>Cancelar</button>`);
  const cancelar = () => { if (!$('folha').open) parou = true; }; $('folha').addEventListener('close', cancelar);      // aberta: é o close atrasado da folha anterior
  const barra = $('andamento'), cancelado = () => parou || !barra.isConnected;      // outra folha aberta antes do close também é desistência
  for (let i = 0; i === 0 || i + n <= som.length; i += passo) {
    if (cancelado()) break;
    const j = new Float32Array(n); j.set(som.subarray(i, i + n)); const { notas, barulho, anuro } = await pedir('ouvir', { som: j }, [j.buffer]);
    decisor.ouvir(Math.min(som.length, i + n) / TAXA, notas, barulho, anuro);
    if ($('andamento')) $('andamento').value = (i + n) / som.length;
  }
  $('folha').removeEventListener('close', cancelar); if (cancelado()) return;
  $('folha').close(); await guardar({ decisor, quando: arquivo.lastModified || Date.now(), dito }, para16bits(som), TAXA, 'arquivo', arquivo.name);
}

/* ------------------------------------------------------- conferir um nome */

const chaveNome = t => semAcento(t).replace(/[-_.]/g, ' ').replace(/\s+/g, ' ').trim();
function acharNomes(texto) {
  const t = chaveNome(texto); if (t.length < 3) return { t, l: [], grupo: [] };
  const l = especies.map((e, i) => i).filter(i => chaveNome(`${especies[i].pop || ''}, ${especies[i].ap || ''}, ${especies[i].sci}`).includes(t));
  const peso = i => ({ esperada: 0, rara: 1, longe: 2, fora: 3 })[situacoes?.[i]] ?? 0, grupo = l.filter(i => chaveNome(`${especies[i].pop || ''}, ${especies[i].ap || ''}`).includes(t));
  return { t, l: l.sort((a, b) => peso(a) - peso(b) || (especies[b].am || 0) - (especies[a].am || 0)), grupo };
}
function folhaConferir() {
  folha(`<div><h2>Conferir um nome</h2><p class="suave" style="margin-top:8px">Um vídeo diz “sapo cururu cantando”. Será? Diga o nome, toque o som perto do microfone ou abra o arquivo, e o app conta se bate com o que ele ouve.</p></div>
    <input type="search" id="busca-nome" placeholder="Nome que aparece no título" aria-label="Nome que aparece no título" autocomplete="off"><ul class="lista" id="nomes"></ul>`);
  const mostrarNomes = () => {
    const { t, l, grupo } = acharNomes($('busca-nome').value), texto = $('busca-nome').value.trim();
    $('nomes').innerHTML = (grupo.length > 1 ? `<li><button class="cartao" data-dito="${grupo.join()}" data-texto="${limpo(texto)}"><span class="nome">Qualquer “${limpo(texto)}”</span><span class="sub">${grupo.length} espécies têm esse nome</span></button></li>` : '') + l.slice(0, 20).map(i => `<li>${linha(i).replace('data-sci=', 'data-dito="' + i + '" data-era=')}</li>`).join('') || (t.length > 2 ? '<li class="vazio">O app não conhece esse nome. Tente o nome científico.</li>' : '');
    olhar($('nomes'));
  };
  $('busca-nome').oninput = mostrarNomes; $('busca-nome').focus();
}
function folhaDito(ids, texto) {
  const quem = ids.length > 1 ? `qualquer “${limpo(texto)}”` : nomeCurto(especies[ids[0]].sci); ditoAgora = { ids, texto: ids.length > 1 ? texto : especies[ids[0]].pop || especies[ids[0]].sci };
  folha(`<div><h2>Conferir ${quem}</h2><p class="suave" style="margin-top:8px">Toque o vídeo em outro aparelho, com volume alto, bem perto deste celular. Uns 20 segundos de canto já bastam.</p></div><button class="cheio" data-conferir-ouvir>Ouvir agora</button><button class="quieto" data-conferir-arquivo>Abrir um arquivo de som</button>`);
}
let ditoAgora = null, aulaAgora = null;
function julgar(dito, decisor, lista) {
  const ordem = { sim: 3, talvez: 2, nao: 1 }, outra = lista.filter(a => !dito.ids.includes(a.i)).map(a => ({ i: a.i, grau: certeza(a).grau }))[0];
  const r = dito.ids.map(i => ({ i, ...conferirNome({ nota: decisor.maximos[i], achado: lista.find(a => a.i === i) || (lista.some(a => a.rivais.includes(i)) ? { melhor: decisor.maximos[i], vezes: 1, situacao: 'longe' } : null), melhorOutra: outra, treinada: !emTeste(especies[i]) }) })).sort((a, b) => ordem[b.bate] - ordem[a.bate] || decisor.maximos[b.i] - decisor.maximos[a.i])[0];
  return { texto: dito.texto, sci: dito.ids.length === 1 ? especies[dito.ids[0]].sci : null, bate: r.bate, motivo: r.texto, qual: dito.ids.length > 1 && r.bate !== 'nao' ? especies[r.i].sci : null, outra: r.bate !== 'sim' && outra ? especies[outra.i].sci : null };
}

/* -------------------------------------------------------------- espécies */

let pintura = 0;
function encher(ul, itens, desenhar) {                                          // listas compridas entram aos poucos, conforme a pessoa rola
  const vez = ul.vez = (ul.vez || 0) + 1; let n = 0; ul.innerHTML = '';
  const mais = () => { ul.querySelector('.fim')?.remove(); ul.insertAdjacentHTML('beforeend', itens.slice(n, n + 60).map(x => `<li>${desenhar(x)}</li>`).join('')); n += 60; olhar(ul); if (n < itens.length) { const f = document.createElement('li'); f.className = 'fim'; ul.append(f); quandoChegar(f, () => { if (vez === ul.vez) mais(); }, 2400); } };      // com folga de quase três telas, a lista nunca acaba debaixo do dedo
  mais();
}

async function listarEspecies() {
  const busca = chaveNome($('busca').value), ul = $('especies'), caixa = $('perto'), daVez = ++pintura; $('por-pais').hidden = !!busca || filtro !== 'pais'; $('guardar-fotos').hidden = true;
  for (const b of document.querySelectorAll('[data-filtro]')) b.ariaPressed = String(!busca && b.dataset.filtro === filtro);
  const doModelo = especies.map((e, i) => i), rotulo = i => especies[i].pop || especies[i].sci, porNome = (a, b) => rotulo(a).localeCompare(rotulo(b), 'pt');
  caixa.innerHTML = ''; ul.innerHTML = ''; const foto = await asDaFoto(); if (daVez !== pintura) return; const misto = x => typeof x === 'number' ? linha(x) : linhaDeFora(...x, foto.has(x[0]));
  if (busca) {
    const { especies: mundo, familias } = await dados('mundo'); if (daVez !== pintura) return;
    const l = doModelo.filter(i => chaveNome(`${especies[i].sci} ${especies[i].pop || ''} ${especies[i].ap || ''} ${especies[i].en || ''} ${especies[i].fam} ${especies[i].grupo}`).includes(busca)), fora = mundo.filter(m => !indice.has(m[0]) && semAcento(m[0]).includes(busca)).map(m => [m[0], familias[m[1]]]);
    $('conta').textContent = `${milhar(l.length + fora.length)} ${l.length + fora.length === 1 ? 'encontrada' : 'encontradas'}`;
    return l.length + fora.length ? encher(ul, [...l, ...fora], misto) : ul.innerHTML = '<li class="vazio">Nenhum anuro com esse nome.</li>';
  }
  if (filtro === 'todas') {
    const { especies: mundo, familias } = await dados('mundo'); if (daVez !== pintura) return; const soFoto = mundo.filter(m => !indice.has(m[0]) && foto.has(m[0])).map(m => [m[0], familias[m[1]]]);
    $('conta').textContent = `O app reconhece ${milhar(doModelo.length + soFoto.length)} anuros do mundo: ${milhar(doModelo.length)} pelo canto e ${milhar(foto.size)} pela foto.`; return encher(ul, [...doModelo.sort(porNome), ...soFoto], misto);
  }
  if (filtro === 'pais') return listarPais(misto, porNome, foto);
  if (prefs.lugar && !situacoes) { $('conta').textContent = 'Preparando a lista da sua região…'; return; }
  if (!situacoes) { $('conta').textContent = ''; caixa.innerHTML = '<div class="vazio" style="padding-inline:0">Diga onde você está para ver os sapos, as rãs e as pererecas da sua região.<button class="cheio" data-abrir-lugar>Escolher lugar</button></div>'; return; }
  await perto.abrir(caixa, $('conta'));
}
async function listarPais(misto, porNome, foto) {
  const vez = ++pintura, m = await dados('mundo'); if (vez !== pintura) return; const sel = $('pais');
  if (!sel.options.length) {
    const n = {}; for (const l of m.especies) for (const c of new Set([...l[3].split(','), ...l[4].split(',')])) if (c) n[c] = (n[c] || 0) + 1;
    sel.innerHTML = Object.keys(n).sort((a, b) => m.paises[a].localeCompare(m.paises[b], 'pt')).map(c => `<option value="${c}">${limpo(m.paises[c])} (${milhar(n[c])})</option>`).join('');
    sel.onchange = () => { prefs.pais = sel.value; anotar('pais', sel.value); listarEspecies(); };
    const c = prefs.pais || (prefs.lugar && (await ondeFica(prefs.lugar.lat, prefs.lugar.lon)).pais) || 'BR'; sel.value = n[c] ? c : 'BR'; if (vez !== pintura) return;
  }
  const c = sel.value, l = m.especies.filter(x => (x[3] + ',' + x[4]).split(',').includes(c)), sei = l.filter(x => indice.has(x[0])).map(x => indice.get(x[0])).sort(porNome);
  $('conta').textContent = `${milhar(l.length)} ${l.length === 1 ? 'anuro registrado' : 'anuros registrados'}. O app reconhece ${milhar(sei.length)} pelo canto e ${milhar(l.filter(x => foto.has(x[0])).length)} pela foto.`;
  encher($('especies'), [...sei, ...l.filter(x => !indice.has(x[0])).sort((a, b) => foto.has(b[0]) - foto.has(a[0])).map(x => [x[0], m.familias[x[1]]])], misto);
}

const ensino = criarEnsino({ $, folha, recado, pedir, nomeCurto: sci => nomeCurto(sci), especies: () => especies, indice: () => indice, ruidos: () => ruidos, parecidas: () => parecidas, situacoes: () => situacoes, doModeloAberto: () => info.especies.length, atualizar: atualizarEspecies, baixar: (b, n) => baixar(b, n),
  soConferir: sci => indice.has(sci) ? folhaDito([indice.get(sci)], sci) : folha(`<h2>Ainda não dá</h2><p>O app ainda não conhece o canto de <i>${limpo(sci)}</i>, então não tem como conferir. Compare de ouvido com os cantos de referência, na página da espécie.</p><button class="cheio" data-fechar>Entendi</button>`),
  ouvirPara: aula => { $('folha').close(); if (atual.tela !== 'ouvir') abrir('ouvir', {}, true); comecar({ aula }); }, arquivoPara: aula => { aulaAgora = aula; delete $('arquivo').dataset.dito; $('arquivo').dataset.aula = 1; $('arquivo').click(); } });

function paginaDe(s) {
  const i = indice.get(s.sci), t = $('tela-especie'); t.scrollTop = 0; t.innerHTML = '<button class="voltar" data-voltar>‹ Voltar</button>';
  abrirPagina(t, { sci: s.sci, doModelo: i === undefined ? null : especies[i], situacao: i === undefined ? null : situacoes?.[i], lugar: prefs.lugar, teste: i !== undefined && emTeste(especies[i]),
    parecidas: parecidas[i] || [], ensinar: ensino.podeEnsinar(s.sci), licoes: ensino.frase(s.sci).catch(() => ''), linhaDe: j => linha(j), tocar: tocarReferencia, TOCAR, vivo: () => atual === s, noAlbum: album.pronto.then(() => album.vezes(s.sci)) })
    .then(() => { olhar(t); if (atual === s && s.rolagem) t.scrollTop = s.rolagem; }).catch(e => { console.error(e); if (atual === s) t.insertAdjacentHTML('beforeend', '<p>Não consegui abrir os dados desta espécie. Confira a internet e tente de novo.</p>'); });
}
$('tela-especie').addEventListener('ampliar', ({ detail: f }) => folha(`<img class="inteira" src="${limpo(f.grande)}" alt=""><p>Foto: <a target="_blank" rel="noopener" href="${paginaDaFoto(f)}">${limpo(credito(f))}</a>, pelo iNaturalist.</p><button class="quieto" data-fechar style="justify-self:start">Fechar</button>`));

const TOCAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="tocar" d="M8 5v14l11-7z"/><path class="pausar" d="M8 5v14M16 5v14"/></svg>';
let referencia = null, botaoRef = null;
function calar() { referencia?.pause(); botaoRef?.classList.remove('tocando'); botaoRef = null; }
function tocarReferencia(url, b) {
  const mesma = botaoRef === b && referencia && !referencia.paused; calar(); if (mesma) return;
  referencia ??= new Audio(); if (referencia.src !== url) referencia.src = url; botaoRef = b; b.classList.add('tocando'); referencia.onended = calar;
  referencia.play().catch(() => { calar(); recado('Não consegui tocar este canto. Confira a internet.'); });
}

/* ------------------------------------------- álbum, fotos, região e registros */

const comum = { $, folha, recado, pedir, prefs, lembrar, anotar, abrir, voltar, olhos, retrato, legendaBolinhas, linhaDe, nomeCurto, rivais, olhar, baixar, tocar: tocarReferencia, TOCAR, BARULHO, daqui, credito, miniatura,
  especies: () => especies, indice: () => indice, situacaoDe: sci => situacoes?.[indice.get(sci)] ?? null, chances: async l => { await modeloPronto; return pedir('chances', l); }, pais: () => paisDaqui, reconhece: sci => indice.has(sci),
  renovar: () => { if (atual.tela === 'album') album.abrir(); if (atual.tela === 'figurinha') album.abrirFigurinha(atual, () => true); if (atual.tela === 'perto') listarEspecies(); } };
const album = criarAlbum(comum), perto = criarPerto({ ...comum, album });
const foto = criarFoto(Object.assign(comum, { aoIdentificar: async r => { const id = await registro.receberFoto(r); if (atual.tela === 'foto') abrir('gravacao', { id }, true); else recado('A foto está em Registros.'); } }));
const grupos = criarGrupos(Object.assign(comum, { creditoDoCanto, guardarEstado: s => { try { history.replaceState({ ...s, rolagem: undefined }, ''); } catch {} } }));
const registro = criarRegistro(Object.assign(comum, { album, ensino, pedirFoto: para => abrir('foto', { para }), gravarCom: par => { abrir('ouvir', {}, true); comecar({ junto: par }); } }));

// a tela de exportar só é baixada no primeiro toque: se ela falhar numa versão nova ainda não guardada, o resto do app abre do mesmo jeito
let exportacao;
async function exportar() {
  try { exportacao ??= (await import('./album-export-ui.js')).createAlbumExport({ $, folha, recado, isListening: () => !!sessao, appVersion: VERSAO.split(',')[0] }); }
  catch (e) { console.error(e); $('folha').close(); return recado('Não consegui abrir a exportação. Confira a internet, feche o app e abra de novo.'); }
  exportacao.open();
}

function baixar(blob, nome) { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nome }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

/* --------------------------------------------------------- lugar e ajustes */

function mostrarLugar() { $('nome-lugar').textContent = prefs.lugar?.nome || 'Escolher lugar'; $('abrir-lugar').toggleAttribute('data-falta', !prefs.lugar); }
async function mudarLugar(l) {
  prefs.lugar = l; anotar('lugar', l); mostrarLugar(); $('folha').close(); if (!sessao && document.body.dataset.pronto) estado('parado');
  if (!document.body.dataset.pronto) return recado(l ? `Lugar escolhido: ${l.nome}.` : 'Sem lugar escolhido.');
  await verLugar(); if (l && situacoes) recado(`Pronto: ${situacoes.filter(s => s === 'esperada').length} anuros esperados em ${l.nome}.`);
}

let aoEscolherLugar = mudarLugar;
function folhaLugar(paraQue = mudarLugar) {
  aoEscolherLugar = paraQue; const daFoto = paraQue !== mudarLugar;
  folha(`<div><h2>${daFoto ? 'Onde foi tirada?' : 'Onde você está?'}</h2><p class="suave" style="margin-top:8px">O app usa o lugar para não dar palpite de sapo que não vive aí. Serve qualquer parte do mundo.</p></div>
    <button class="cheio" data-gps>Usar minha localização</button>
    <input type="search" id="busca-cidade" placeholder="Ou busque uma cidade" aria-label="Buscar uma cidade" autocomplete="off"><div class="cidades" id="cidades"></div>
    ${prefs.lugar && !daFoto ? '<button class="quieto" data-sem-lugar style="justify-self:start">Não usar lugar</button>' : ''}`);
  const mostrarCidades = async () => { const t = $('busca-cidade').value, l = await buscarCidade(t.trim() || 'Recife').catch(() => []); if (!$('busca-cidade') || $('busca-cidade').value !== t) return; if (!t.trim()) { $('cidades').innerHTML = ''; return; } $('cidades').innerHTML = l.length ? l.map(c => `<button data-lat="${c.lat}" data-lon="${c.lon}">${limpo(c.nome)}</button>`).join('') : '<p class="suave">Não achei. Tente uma cidade maior por perto.</p>'; };
  $('busca-cidade').oninput = mostrarCidades;
}
function folhaAjustes() {
  const t = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta' };
  folha(`<h2>Ajustes</h2><div><p style="font-weight:600;margin-bottom:8px">Sensibilidade</p><div class="troca" role="group" aria-label="Sensibilidade">${Object.keys(t).map(k => `<button data-sens="${k}" aria-pressed="${k === prefs.sensibilidade}">${t[k]}</button>`).join('')}</div><p class="suave" style="margin-top:8px">Alta acha mais espécies e erra mais. Baixa só mostra o que é bem claro.</p></div>
    <label class="opcao"><input type="checkbox" id="opcao-teste"${prefs.teste ? ' checked' : ''}><span>Mostrar espécies em teste, que o app conhece por poucas amostras</span></label>
    <label class="opcao"><input type="checkbox" id="opcao-vermelha"${prefs.vermelha ? ' checked' : ''}><span>Luz vermelha, para os seus olhos não perderem o costume do escuro</span></label>
    <button class="quieto" data-ensinadas style="justify-self:start">O que eu ensinei</button>
    <button class="quieto" data-exportar style="justify-self:start">Exportar meu álbum</button>
    <details><summary>A porcentagem e as bolinhas</summary><div class="explica"><p>A porcentagem diz quanto confiar. Ela foi medida em gravações e fotos que o app nunca tinha visto: das vezes em que ele disse 90%, acertou perto de 9 em cada 10.</p><p><b>Muito provável</b>: 90% ou mais. <b>Provável</b>: de 70% a 89%. <b>Talvez</b>: de 40% a 69%. <b>Pouco provável</b>: menos de 40%.</p>${legendaBolinhas}<p class="suave">Mesmo com 95%, um em cada vinte sai errado. Compare com o canto e com as fotos da espécie.</p></div></details>
    <details id="quantas"><summary>Quantas espécies o app reconhece</summary><div class="explica"></div></details>
    ${instalar ? '<button class="cheio" data-instalar>Instalar no celular</button>' : ''}
    <details><summary>De onde vem tudo isto</summary><p class="suave" style="margin-top:8px">O reconhecimento usa os modelos abertos BirdNET+ V3.0 e BirdNET Geomodel V4.1, do Cornell Lab of Ornithology e da TU Chemnitz (Apache 2.0), adaptados para anuros. A identificação por foto parte da rede aberta TinyViT, da Microsoft (MIT), treinada aqui com fotos abertas do iNaturalist. O Coaxo é um projeto independente. Nomes, países e situação vêm da AmphibiaWeb. Fotos e cantos de referência são de pessoas do iNaturalist e do Xeno-canto e de artigos científicos, com o crédito em cada um. Cada página de espécie lista as próprias fontes. O treino feito aqui usou gravações abertas do iNaturalist, do Xeno-canto e do AnuraSet.</p><div class="acoes"><button class="quieto" data-quem-gravou>Quem gravou os cantos</button><button class="quieto" data-quem-fotografou>Quem tirou as fotos</button></div></details>
    <p class="suave">O Coaxo é livre, de graça e sem anúncios. O resultado é um palpite: confirme antes de usar em pesquisa.</p>
    <p class="fonte">Versão ${VERSAO}</p>
    <button class="quieto" data-fechar style="justify-self:start">Fechar</button>`); contarEspecies().catch(() => {});
}

// as contas saem dos próprios arquivos do treino: mudam sozinhas quando o app aprende mais
async function contarEspecies() {
  await modeloPronto; const caixa = document.querySelector('#quantas .explica'), [m, foto] = await Promise.all([dados('mundo'), asDaFoto()]), p = paisDaqui || prefs.pais || 'BR', la = new Set(m.especies.filter(x => (x[3] + ',' + x[4]).split(',').includes(p)).map(x => x[0]));
  const bem = especies.filter(e => (e.am || 0) >= REGRAS.poucasAmostras).length, uma = especies.filter(e => e.ensinada?.uma && e.am < REGRAS.poucasAmostras).length, soFoto = [...foto].filter(s => !indice.has(s)), no = limpo(m.paises[p]);
  if (caixa) caixa.innerHTML = `<p><b>Pelo canto:</b> ${milhar(especies.length)}. ${no}: ${milhar(especies.filter(e => la.has(e.sci)).length)}. Do total, ${milhar(bem)} ele aprendeu com 10 amostras ou mais. Com ${milhar(uma)}, aprendidas com uma gravação só, nunca passa de “talvez”. As outras aparecem como “em teste”.</p><p><b>Pela foto:</b> ${milhar(foto.size)}. ${no}: ${milhar([...foto].filter(s => la.has(s)).length)}.</p><p><b>Por um dos dois:</b> ${milhar(especies.length + soFoto.length)} das ${milhar(m.especies.length)} que existem. ${no}: ${milhar(especies.filter(e => la.has(e.sci)).length + soFoto.filter(s => la.has(s)).length)} de ${milhar(la.size)}.</p>`;
}

// Uma folha com milhares de créditos: [endereço, texto]
function folhaDeCreditos(abre, linhas) {
  folha(`${abre}<ul class="creditos"></ul><button class="quieto" data-fechar style="justify-self:start">Fechar</button>`);
  encher($('conteudo-folha').querySelector('.creditos'), linhas, ([url, texto]) => `<a href="${limpo(url)}" target="_blank" rel="noopener">${texto}</a>`);
}

// O crédito de cada gravação usada no treino, como pedem as licenças: uma linha por gravação, com o endereço no fim
async function quemGravou() {
  const t = await fetch('modelo/CREDITOS-cantos.txt').then(r => r.ok ? r.text() : Promise.reject()).catch(() => null); if (!t) return recado('Não consegui abrir a lista. Tente com internet.');
  const linhas = t.split('\n').slice(2).filter(Boolean).map(l => { const p = l.split(' - '), url = p.pop(); return [url, limpo(p.join(', '))]; });
  folhaDeCreditos(`<h2>Quem gravou</h2><p class="suave">Estas ${milhar(linhas.length)} gravações ajudaram a treinar o app. Obrigado a cada pessoa.</p>`, linhas);
}

async function quemFotografou() {
  const m = await dados('miniaturas').catch(() => null); if (!m) return recado('Não consegui abrir a lista. Tente com internet.'); const l = Object.entries(m).sort((a, b) => a[0].localeCompare(b[0]));
  folhaDeCreditos(`<h2>Quem tirou as fotos</h2><p class="suave">Estas ${milhar(l.length)} fotos ilustram o app. O treino usou outras, das mesmas pessoas e de muitas mais, todas do iNaturalist e de licença aberta: a lista completa vem com a base de cantos.</p>`, l.map(([sci, [, , , id, autor, lic]]) => [paginaDaFoto({ id }), `<i>${limpo(sci)}</i>: ${limpo(credito({ autor, lic }))}`]));
}

$('conteudo-folha').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.fig || d.sci) { $('folha').close(); return abrir(...(d.fig ? ['figurinha', { sci: d.fig }] : ['especie', { sci: d.sci }])); }
  if (d.fotoNova) { fotoDaFigurinha = d.fotoNova; $('imagem-album').click(); return; }
  if (await album.toque(d)) return;
  if ('fechar' in d) $('folha').close();
  if (d.lat) { $('folha').close(); aoEscolherLugar({ nome: b.textContent, lat: +d.lat, lon: +d.lon }); }
  if ('semLugar' in d) mudarLugar(null);
  if (d.sens) { prefs.sensibilidade = d.sens; anotar('sensibilidade', d.sens); folhaAjustes(); }
  if (d.dito) folhaDito(d.dito.split(',').map(Number), d.texto);
  if ('conferirOuvir' in d) { $('folha').close(); comecar({ dito: ditoAgora }); }
  if ('conferirArquivo' in d) { $('arquivo').dataset.dito = 1; delete $('arquivo').dataset.aula; $('arquivo').click(); }
  if ('ensinadas' in d) ensino.mostrarEnsinadas();
  if ('exportar' in d) exportar();
  if ('quemGravou' in d) quemGravou(); if ('quemFotografou' in d) quemFotografou();
  await ensino.toque(d, b);
  if ('instalar' in d) { instalar.prompt(); instalar = null; $('folha').close(); }
  if ('gps' in d) {
    b.disabled = true; b.textContent = 'Procurando…';
    navigator.geolocation.getCurrentPosition(async p => { const lat = +p.coords.latitude.toFixed(2), lon = +p.coords.longitude.toFixed(2); $('folha').close(); aoEscolherLugar({ nome: await nomeDoPonto(lat, lon), lat, lon }); },
      () => { folhaLugar(aoEscolherLugar); recado('Não consegui sua localização. Busque a cidade mais perto.'); }, { timeout: 15000, maximumAge: 3600000 });
  }
};
const acenderVermelha = () => document.documentElement.toggleAttribute('data-vermelha', prefs.vermelha); acenderVermelha();
$('conteudo-folha').onchange = e => { if (e.target.id === 'opcao-teste') { prefs.teste = e.target.checked; anotar('teste', prefs.teste); } if (e.target.id === 'opcao-vermelha') { prefs.vermelha = e.target.checked; anotar('vermelha', prefs.vermelha); acenderVermelha(); } };

/* ---------------------------------------------------------------- botões */

$('botao').onclick = () => sessao ? parar() : comecar();
const exemplo = async () => { try { comecar({ exemplo: await abrirArquivo(await (await fetch('modelo/exemplo.mp3')).arrayBuffer()) }); } catch { recado('Não consegui abrir o exemplo. Confira a internet.'); } };
const arquivoNovo = () => { delete $('arquivo').dataset.dito; delete $('arquivo').dataset.aula; $('arquivo').click(); };
$('mais').onclick = () => {
  if (!document.body.dataset.pronto) return recado('Espere um instante: o app ainda está abrindo.');
  folha(`<h2>O que mais dá para fazer</h2><ul class="lista">${[['abrir-arquivo', 'Abrir uma gravação', 'um arquivo de som que você já tem'], ['conferir', 'Conferir um nome', 'o vídeo diz “sapo cururu cantando”. Será mesmo?'], ['ensinar', 'Ensinar um canto', 'para o app aprender um que ele ainda não conhece'], ['ouvir-exemplo', 'Ouvir um exemplo', 'veja o app trabalhar com um canto de verdade'], ['ver-grupos', 'Sapo, rã ou perereca?', 'as diferenças, em 3D, e a história deles']].map(([id, n, t]) => `<li><button class="cartao" id="${id}"><span class="nome">${n}</span><span class="sub">${t}</span></button></li>`).join('')}</ul>`);
  const faz = { 'abrir-arquivo': arquivoNovo, conferir: folhaConferir, ensinar: () => ensino.abrir(), 'ouvir-exemplo': exemplo, 'ver-grupos': () => abrir('grupos') }; for (const [id, f] of Object.entries(faz)) $(id).onclick = e => { e.stopPropagation(); if (id !== 'conferir' && id !== 'ensinar') $('folha').close(); f(); };
};
$('arquivo').onchange = e => { const f = e.target.files[0], dito = e.target.dataset.dito ? ditoAgora : null, aula = e.target.dataset.aula ? aulaAgora : null; e.target.value = ''; if (f) analisarArquivo(f, dito, aula); };
$('abrir-lugar').onclick = () => sessao ? recado('Pare a escuta antes de trocar de lugar.') : folhaLugar(); $('abrir-ajustes').onclick = folhaAjustes;
let digitando; $('busca').oninput = () => { clearTimeout(digitando); digitando = setTimeout(listarEspecies, 160); };
// fotos: da câmera ou da galeria, para identificar; e a escolhida para ilustrar uma figurinha
let fotoDaFigurinha = null;
for (const [id, daCamera] of [['tirar-foto', true], ['escolher-foto', false]]) $(id).onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) foto.receber(f, daCamera); };
$('imagem-album').onchange = async e => { const f = e.target.files[0], sci = fotoDaFigurinha; e.target.value = ''; if (f && sci) { $('folha').close(); await album.receberImagem(sci, f); } };
$('fotografar').onclick = () => sessao ? fotografar() : abrir('foto');
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; if (e.clientX) { const r = document.documentElement.style; r.setProperty('--tx', e.clientX + 'px'); r.setProperty('--ty', Math.min(e.clientY, innerHeight * .5) + 'px'); }      // a foto da espécie se acende a partir de onde a pessoa tocou
  if (b.closest('dialog')) return; const d = b.dataset;
  if (d.tela) abrir(d.tela);
  if (d.fig) abrir('figurinha', { sci: d.fig });
  if (d.sci) abrir('especie', { sci: d.sci });
  if ('grupos' in d) abrir('grupos', { grupo: d.grupos || 'geral' });
  if ('tirar' in d) $('tirar-foto').click(); if ('galeria' in d) $('escolher-foto').click(); if ('fotoInicio' in d) foto.inicio(foto.para);
  if ('tiposDeCanto' in d) { calar(); explicarTipos({ folha, tocar: tocarReferencia, TOCAR, nome: nomeCurto }); }
  if (d.grupo) { perto.filtrar(d.grupo); listarEspecies(); }
  if (await album.toque(d)) return;
  if (d.gravacao) abrir('gravacao', { id: +d.gravacao });
  if (d.ensinar) sessao ? recado('Pare a escuta antes de ensinar.') : ensino.abrir(d.ensinar);
  if (d.filtro) { filtro = d.filtro; $('busca').value = ''; listarEspecies(); }
  if ('voltar' in d) voltar();
  if ('exportar' in d && b.isConnected) exportar();      // o dos Ajustes é tratado pela folha, e a esta altura já saiu da página
  if ('abrirLugar' in d) folhaLugar();
  if ('lugarDaFoto' in d) folhaLugar(foto.mudarLugar);
});
// a faixa de cima só escurece quando há texto passando por trás dela
document.querySelector('main').addEventListener('scroll', e => { if (e.target.parentElement?.localName === 'main') document.body.toggleAttribute('data-rolou', e.target.scrollTop > (atual.tela === 'especie' && innerWidth < 900 ? innerHeight * .4 : 6)); }, { capture: true, passive: true });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});   // para abrir sem internet
crescerMata(); iniciar();
