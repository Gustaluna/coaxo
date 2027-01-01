// Os registros: cada gravação ou foto da pessoa, com o que o app ouviu, o que ele viu e o que os dois juntos dizem.
import { cantosDoApp, credito as creditoDoCanto, sonograma } from './cantos.js';
import { enquadrar, identificar, interpretar, melhorQuadro } from './foto.js';
import * as cofre from './gravacoes.js';
import { RARIDADE, abrirRegua, chanceDaCandidata, chanceDoCanto, confirmarCanto, cruzar, dizer, reguaDaFoto } from './juntar.js';
import { desenharParado } from './espectrograma.js';
import { emJanelas, fazerWav } from './som.js';
import { quandoChegar } from './vigia.js';

const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const relogio = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const quando = t => new Date(t).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const onde = g => g.origem === 'exemplo' ? 'exemplo gravado na Guiana Francesa' : g.titulo || g.lugar?.nome || '';
const minha = g => ['microfone', 'arquivo', 'foto'].includes(g.origem) && !g.conferir;

// Tudo o que um registro diz: { cantos: [{ ...achado, c: chance }], fotos: [{ id, r: resultado, combina }] }. O canto e a foto se ajudam
export async function juntarTudo(app, g) {
  await abrirRegua(); const cantos = g.achados.filter(a => app.indice().has(a.sci)).map(a => ({ ...a, c: chanceDoCanto(a) })), sozinhos = cantos.map(a => [a.sci, a.c.p]), fotos = [];
  for (const f of g.fotos || []) if (f.olhar) { const r = await interpretar(app, f.olhar, g.lugar, g.quando, f.sim); fotos.push({ ...f, r }); }
  for (const f of fotos) if (f.r.tipo === 'anuro' && cantos.length) {
    const antes = f.r.lista[0]?.sci, bruto = cruzar(f.r.bruto, sozinhos), sit = new Map(f.r.lista.map(x => [x.sci, x.situacao])); f.r.lista = bruto.map(([sci, p]) => ({ sci, situacao: sit.get(sci), ...dizer(reguaDaFoto(p, !!g.lugar)) }));
    const primeira = f.r.lista[0], canto = cantos.find(a => a.sci === primeira?.sci); f.combina = canto ? 'sim' : cantos.some(a => a.c.grau >= 3) ? 'nao' : null; f.mudou = antes !== primeira?.sci;
    const novas = confirmarCanto(f.r.bruto, sozinhos); for (const a of cantos) { const p = novas.get(a.sci); if (p > a.c.p + .01) { a.c = dizer(Math.max(p, a.c.p)); a.comFoto = p > .5 && a.sci === primeira?.sci; } }
  }
  return { cantos: cantos.sort((a, b) => b.c.p - a.c.p), fotos };
}

export function criarRegistro(app) {
  const { $, recado, folha } = app, soltas = new Map(); let tocador, endereco, urls = [];

  function largar() { tocador?.pause(); tocador = null; if (endereco) URL.revokeObjectURL(endereco); endereco = null; urls.forEach(u => URL.revokeObjectURL(u)); urls = []; }
  const imagem = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };

  /* -------------------------------------------------------------- a lista */

  async function listar() {
    let l = []; try { l = await cofre.listar(); } catch {} const ul = $('gravacoes');
    const nomes = g => { const n = [...new Set([...g.achados.map(a => a.sci), ...(g.resumo ? [g.resumo] : [])])]; return n.length ? n.slice(0, 3).map(app.nomeCurto).join(', ') + (n.length > 3 ? ` e mais ${n.length - 3}` : '') : g.origem === 'foto' ? limpo(g.parece || 'Foto sem nome certo') : g.anuro || g.duvida?.length ? 'Anuro sem nome certo' : 'Nenhum anuro reconhecido'; };
    const cara = g => { if (g.fotos?.length) return `<span class="mini" data-foto-de="${g.fotos[0].id}">${app.olhos()}</span>`; const sci = g.achados[0]?.sci || g.resumo; return sci ? app.retrato(sci, app.especies()[app.indice().get(sci)]?.grupo) : `<span class="mini">${app.olhos()}</span>`; };
    ul.innerHTML = l.length ? l.map(g => `<li><button class="cartao" data-gravacao="${g.id}">${cara(g)}<span class="nome">${nomes(g)}</span>
      <span class="sub">${quando(g.quando)}${g.duracao ? `, ${relogio(g.duracao)}` : ''}${g.fotos?.length ? g.duracao ? ', com foto' : ', foto' : ''}${onde(g) ? `<br>${limpo(onde(g))}` : ''}</span></button></li>`).join('')
      : '<li class="vazio">Suas gravações e fotos aparecem aqui, guardadas só neste aparelho.</li>';
    ul.querySelectorAll('[data-foto-de]').forEach(x => quandoChegar(x, () => cofre.pegarFoto(+x.dataset.fotoDe).then(f => { if (f && x.isConnected) x.innerHTML = `<img alt="" src="${imagem(f.corte)}">`; }).catch(() => {}))); app.olhar(ul);
  }

  /* ---------------------------------------------------------- um registro */

  const pegar = async id => { let par = soltas.get(id); if (!par) try { const g = await cofre.pegarFicha(id); par = g && { g, wav: g.duracao ? await cofre.pegarSom(id) : null }; } catch {} return par; };
  const guardarFicha = async par => { if (typeof par.g.id === 'number') await cofre.atualizar(par.g).catch(() => recado('Sem espaço para guardar esta mudança.')); };

  // o que dá para fazer com cada espécie de um registro
  function feitos(g, sci, como, c) {
    const ja = app.album.encontroDe(g.id).find(e => e.sci === sci), n = app.album.vezes(sci);
    return `<div class="feitos">${!minha(g) ? '' : ja ? `<button class="ligado" data-fig="${limpo(sci)}">No álbum${n > 1 ? `, ${n} encontros` : ''}</button>` : `<button class="ligado forte" data-colar="${limpo(sci)}" data-como="${como}" data-pct="${c.pct}" data-texto="${c.texto}">Colar no álbum</button>`}${como.includes('canto') ? `<button class="ligado" data-comparar="${limpo(sci)}">Comparar os cantos</button>` : `<button class="ligado" data-sci="${limpo(sci)}">Ver e ouvir</button>`}</div>`;
  }

  function daFoto(g, f, k) {
    const { r } = f, l = r.lista.filter((x, i) => i < 5 && (x.p >= .05 || !i)), p = l[0], n = g.fotos.length, ajustar = `<button class="ligado" data-ajustar="${k}">Ajustar o quadro</button>`;
    const titulo = { girino: 'Parece um girino', ovos: 'Parece uma desova', outro: `Parece mais ${limpo(r.parece)}` }[r.tipo];
    const corpo = titulo ? `<h2>${titulo}</h2><p>${r.tipo === 'outro' ? 'Não achei um sapo, uma rã ou uma perereca nesta foto. Se o bicho está nela, aproxime o quadro até ele encher a imagem.' : 'O app só reconhece os adultos. O girino muda tanto até crescer que a foto dele não basta para dizer a espécie.'}</p><div class="feitos">${ajustar}<button class="ligado" data-e-anuro="${k}">É um anuro adulto, sim</button></div>`
      : `<h2>${n > 1 ? `Na foto ${k + 1}` : 'Na foto'}</h2>${p.p < .5 && r.genero.p >= .7 && r.genero.irmas > 1 ? `<p>Do gênero <i>${limpo(r.genero.nome)}</i> (${r.genero.pct}%, ${r.genero.texto}). Só pela foto, não dá para garantir qual espécie.</p>` : p.p < .4 ? '<p>É um anuro, mas a foto não deixa claro qual. As mais parecidas:</p>' : ''}${f.combina === 'sim' ? '<p class="combina">A foto e o canto combinam.</p>' : f.combina === 'nao' ? '<p class="suave">Este não é o bicho que mais aparece na gravação. Pode ser outro que estava por perto, ou um dos dois está errado.</p>' : ''}
        <ul class="lista">${l.map((x, i) => `<li>${app.linhaDe(x.sci, x, x.situacao)}${!i || x.p >= .2 ? feitos(g, x.sci, f.combina === 'sim' && !i ? 'canto e foto' : 'foto', x) : ''}</li>`).join('')}</ul>${r.duvidaBicho ? `<p class="suave">Também pode ser ${limpo(r.duvidaBicho)}: a foto não está clara.</p>` : ''}<div class="feitos soltos">${ajustar}</div>`;
    return `<section class="bloco foto-registro"><button class="retrato-registro" data-ver-foto="${k}" aria-label="Ver a foto inteira"></button>${corpo}</section>`;
  }

  async function abrir(s, vivo) {
    const t = $('tela-gravacao'); t.scrollTop = 0; t.innerHTML = ''; largar(); const par = await pegar(s.id); if (!vivo()) return;
    if (!par?.g || (par.g.duracao && !par.wav)) { t.innerHTML = '<button class="voltar" data-voltar>‹ Voltar</button><p>Este registro não está mais no aparelho.</p>'; return; }
    const { g, wav } = par, soFoto = !g.duracao, c = g.conferir, cara = { sim: 'Bate', talvez: 'Pode ser', nao: 'Não bate' }; g.achados ??= [];
    if (g.fotos?.some(f => !f.olhar)) { t.innerHTML = '<button class="voltar" data-voltar>‹ Voltar</button><p class="suave" data-olhando>Olhando a foto…</p>'; await olharPendentes(par, x => { const e = t.querySelector('[data-olhando]'); if (e) e.textContent = x; }); if (!vivo()) return; }
    const { cantos, fotos } = await juntarTudo(app, g); if (!vivo()) return; await app.album.pronto; await app.album.reler().catch(() => {});
    const nenhum = g.duvida?.length ? '<p>Tem anuro cantando, mas o canto não ficou claro o bastante para dizer qual é. Chegue mais perto, ou compare com o canto destas:</p>'
      : g.anuro ? '<p>Tem anuro cantando, mas não soa como nenhuma das espécies que eu conheço por aqui. Se você sabe qual é, toque em “Ensinar com esta gravação”.</p>'
      : `<p class="suave">${g.barulho && app.BARULHO[g.barulho] ? app.BARULHO[g.barulho] + ' ' : ''}Pode ser que não havia nenhum canto, que o som estava longe ou que é uma espécie que o app ainda não conhece.${g.lugar || g.origem === 'exemplo' ? '' : ' Escolher o seu lugar também ajuda.'}</p>`;
    const raras = [...cantos, ...fotos.flatMap(f => f.r.lista.slice(0, 5).filter(x => x.p >= .05))].some(a => RARIDADE[a.situacao]), todas = new Set([...cantos.map(a => a.sci), ...fotos.map(f => f.r.lista[0]).filter(x => x?.p >= .4).map(x => x.sci)]).size;
    const p = fotos[0]?.r.lista?.[0], titulo = soFoto ? (p ? (p.p >= .4 ? app.nomeCurto(p.sci) : 'Anuro, mas qual?') : { girino: 'Um girino', ovos: 'Uma desova' }[fotos[0]?.r.tipo] || 'Não parece um anuro') : c ? cara[c.bate] : todas ? (todas === 1 ? '1 espécie' : `${todas} espécies`) : g.anuro || g.duvida?.length ? 'Tem anuro, mas qual?' : 'Nenhum anuro reconhecido';
    t.innerHTML = `<button class="voltar" data-voltar>‹ Voltar</button>
      <div><h1>${titulo}</h1><p class="suave" style="margin-top:6px">${quando(g.quando)}${onde(g) ? `<br>${limpo(onde(g))}` : ''}</p></div>
      ${c ? `<div class="veredito" data-bate="${c.bate}"><p class="nome">O nome dito: ${limpo(c.texto)}</p><p>${limpo(c.motivo)}${c.qual ? ` O mais parecido foi ${app.nomeCurto(c.qual)}.` : ''}${c.outra ? ` O que ele ouviu com mais força foi ${app.nomeCurto(c.outra)}.` : ''}</p></div>` : ''}
      ${fotos.map((f, k) => daFoto(g, f, k)).join('')}
      ${soFoto ? '' : `${fotos.length ? '<h2>No canto</h2>' : ''}<div class="onda"><canvas aria-label="Espectrograma da gravação"></canvas><span class="agulha"></span></div>
      <div class="toca-som"><button class="cheio" data-tocar>Tocar</button><span class="suave"><span data-agora>0:00</span> de ${relogio(g.duracao)}</span></div>
      ${cantos.length ? '' : nenhum}
      <ul class="lista">${cantos.map(a => `<li>${app.linhaDe(a.sci, a.c, a.situacao)}${a.comFoto ? '<p class="combina recuo">Confirmada também pela foto.</p>' : ''}${app.rivais((a.rivais || []).filter(r => app.indice().has(r)))}<div class="momentos">${a.momentos.slice(0, 12).map(m => `<button data-ir="${m[0]}">${relogio(m[0])}</button>`).join('')}</div>${feitos(g, a.sci, a.comFoto ? 'canto e foto' : 'canto', a.c)}</li>`).join('')}${(g.duvida || []).map((x, k) => app.indice().has(x) ? `<li class="duvida">${app.linhaDe(x, chanceDaCandidata(k))}${feitos(g, x, 'canto', chanceDaCandidata(k))}</li>` : '').join('')}</ul>`}
      ${raras ? app.legendaBolinhas : ''}
      ${typeof g.id === 'string' && c ? '<p class="suave">O som desta conferência não fica guardado.</p>' : ''}
      <div class="acoes">${minha(g) && !soFoto ? '<button class="quieto" data-juntar-foto>Juntar uma foto</button>' : ''}${soFoto && p ? '<button class="quieto" data-gravar-junto>Gravar o canto dele</button>' : ''}${soFoto || g.origem === 'exemplo' ? '' : '<button class="quieto" data-ensinar-gravacao>Ensinar com esta gravação</button>'}<button class="quieto" data-baixar>${soFoto ? 'Baixar a foto' : 'Baixar o som'}</button>${typeof g.id === 'number' ? `<button class="quieto perigo" data-apagar>Apagar ${soFoto ? 'a foto' : 'a gravação'}</button>` : ''}</div>`;
    app.olhar(t); t.querySelectorAll('[data-ver-foto]').forEach(async b => { const f = await fotoDe(par, g.fotos[b.dataset.verFoto]); if (f && b.isConnected) b.innerHTML = `<img alt="Sua foto" src="${imagem(f.corte)}">`; });

    let som16 = null; const achou = q => t.querySelector(q), a = !soFoto && (endereco = URL.createObjectURL(wav), tocador = new Audio(endereco));
    if (!soFoto) {
      som16 = new Int16Array((await wav.arrayBuffer()).slice(44)); if (!vivo()) return; desenharParado(achou('.onda canvas'), som16, g.taxa);
      const andar = () => { if (!vivo() || !achou('.agulha')) return; achou('.agulha').style.left = `${a.currentTime / g.duracao * 100}%`; achou('[data-agora]').textContent = relogio(a.currentTime); if (!a.paused) requestAnimationFrame(andar); };
      a.onplay = () => { achou('[data-tocar]').textContent = 'Pausar'; andar(); }; a.onpause = a.onended = () => { if (achou('[data-tocar]')) achou('[data-tocar]').textContent = 'Tocar'; };
      achou('.onda').onclick = e => ir(e.offsetX / e.currentTarget.clientWidth * g.duracao);
    }
    const ir = q => { a.currentTime = Math.min(q, g.duracao - .05); a.play().catch(() => {}); };
    t.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if ('tocar' in d) a.paused ? a.play().catch(() => recado('Não consegui tocar o som.')) : a.pause();
      if (d.ir) ir(+d.ir);
      if (d.colar) colar(par, d, s, vivo);
      if (d.comparar) { a?.pause?.(); comparar(par, som16, d.comparar); }
      if (d.verFoto) { const f = await fotoDe(par, g.fotos[d.verFoto]); if (f) folha(`<img class="inteira" src="${imagem(f.inteira)}" alt="Sua foto"><button class="quieto" data-fechar style="justify-self:start">Fechar</button>`); }
      if (d.ajustar) ajustar(par, +d.ajustar, s, vivo);
      if (d.eAnuro) { const f = g.fotos[d.eAnuro]; f.sim = true; if (soFoto) { const i = await interpretar(app, f.olhar, g.lugar, g.quando, true); g.resumo = i.lista[0]?.p >= .4 ? i.lista[0].sci : undefined; g.parece = 'Anuro sem nome certo'; } await guardarFicha(par); if (vivo()) abrir(s, vivo); }
      if ('juntarFoto' in d) app.pedirFoto({ id: g.id, lugar: g.lugar, quando: g.quando });
      if ('gravarJunto' in d) app.gravarCom(par);
      if ('ensinarGravacao' in d) { a.pause(); app.ensino.abrir(c && c.bate !== 'nao' ? c.sci || c.qual : null, { ...emJanelas(som16, g.taxa), lugar: g.origem === 'microfone' ? g.lugar : null }); }
      if ('baixar' in d) { const nome = `coaxo-${new Date(g.quando).toISOString().slice(0, 16).replace(/[T:]/g, '-')}`; soFoto ? app.baixar((await fotoDe(par, g.fotos[0])).inteira, nome + '.jpg') : app.baixar(wav, nome + '.wav'); }
      if ('apagar' in d) { if (d.certeza) { let outros; try { await app.album.reler(); outros = (await cofre.listar()).filter(x => x.id !== g.id); } catch { recado('Não consegui ler o álbum agora. Nada foi apagado.'); return; } for (const f of g.fotos || []) if (!app.album.usaFoto(f.id) && !outros.some(x => x.fotos?.some(y => y.id === f.id))) await cofre.apagarFoto(f.id).catch(() => {}); await cofre.apagar(g.id); soltas.delete(g.id); recado('Apagado. O que está no álbum continua lá.'); app.voltar(); } else { d.certeza = 1; b.textContent = 'Toque de novo para apagar'; } }
    };
  }
  const fotoDe = async (par, f) => par.imagens?.get(f.id) || cofre.pegarFoto(f.id).catch(() => null);

  /* ----------------------------------------------------- colar no álbum */

  async function colar(par, d, s, vivo) {
    const { g } = par, sci = d.colar, pct = +d.pct; if (pct < 70 && !d.sim) {
      folha(`<h2>Tem certeza?</h2><p>O app acha só ${pct}% (${limpo(d.texto)}). ${d.como === 'foto' ? 'Compare com as fotos da espécie antes de colar.' : 'Compare os dois cantos antes de colar.'}</p><button class="cheio" data-sim>É ela, pode colar</button><button class="quieto" data-antes>${d.como === 'foto' ? 'Ver a espécie' : 'Comparar os cantos'}</button>`);
      $('conteudo-folha').querySelector('[data-sim]').onclick = () => { $('folha').close(); colar(par, { ...d, sim: 1 }, s, vivo); };
      $('conteudo-folha').querySelector('[data-antes]').onclick = () => { if (d.como === 'foto') { $('folha').close(); app.abrir('especie', { sci }); } else par.wav.arrayBuffer().then(b => comparar(par, new Int16Array(b.slice(44)), sci)); }; return;
    }
    const a = g.achados.find(x => x.sci === sci), foto = d.como.includes('foto') ? g.fotos.find(f => typeof f.id === 'number')?.id : undefined;
    await app.album.colar({ sci, quando: g.quando, lugar: g.lugar, como: d.como, situacao: a?.situacao || app.situacaoDe(sci), certeza: { pct, texto: d.texto }, gravacao: g.id, foto }); if (vivo()) { const y = $('tela-gravacao').scrollTop; await abrir(s, vivo); $('tela-gravacao').scrollTop = y; }
  }

  /* ------------------------------------------------- comparar dois cantos */

  async function comparar(par, som16, sci) {
    const { g } = par, l = await cantosDoApp(sci), m = g.achados.find(x => x.sci === sci)?.momentos || [], melhor = m.reduce((x, y) => y[1] - y[0] > x[1] - x[0] ? y : x, m[0] || [0, 6]), ini = Math.max(0, Math.min(melhor[0], g.duracao - 6)), meu = som16.slice(Math.round(ini * g.taxa), Math.round((ini + 6) * g.taxa));
    folha(`<div><h2>Comparar os cantos</h2><p class="suave" style="margin-top:8px">Toque um, depois o outro. Repare no ritmo, na altura e na duração de cada nota: o desenho também tem de ser parecido.</p></div>
      <div class="par"><h3>Na sua gravação, aos ${relogio(ini)}</h3><div class="canto-app"><button class="bola" data-meu aria-label="Tocar a sua gravação">${app.TOCAR}</button><canvas data-tela-meu></canvas></div></div>
      ${l.length ? l.map((x, k) => `<div class="par"><h3>${app.nomeCurto(sci)}: ${limpo(x.nome.toLowerCase())}</h3><div class="canto-app"><button class="bola" data-dele="${k}" aria-label="Tocar o canto conferido">${app.TOCAR}</button><canvas data-tela-dele="${k}"></canvas></div><p class="fonte">${creditoDoCanto(x)}</p></div>`).join('') : `<p>Ainda não tenho um canto conferido de ${app.nomeCurto(sci)} dentro do app. A página da espécie mostra gravações da internet, quando existem.</p>`}
      <button class="quieto" data-fechar style="justify-self:start">Fechar</button>`);
    const f = $('conteudo-folha'); desenharParado(f.querySelector('[data-tela-meu]'), meu, g.taxa); const url = imagem(fazerWav(meu, g.taxa));
    f.querySelector('[data-meu]').onclick = e => app.tocar(url, e.currentTarget); f.querySelectorAll('[data-dele]').forEach(b => { const x = l[b.dataset.dele]; b.onclick = () => app.tocar(x.url, b); sonograma(f.querySelector(`[data-tela-dele="${b.dataset.dele}"]`), x.url); });
  }

  /* --------------------------------------------- fotos de um registro */

  // fotos tiradas durante a gravação chegam só com a imagem: o app olha agora
  async function olharPendentes(par, avisar) {
    for (const f of par.g.fotos) if (!f.olhar) {
      try { const x = await fotoDe(par, f), bmp = await createImageBitmap(x.inteira), q = x.quadro, m = Math.min(bmp.width, bmp.height), tela = document.createElement('canvas'), diz = p => avisar(p < 1 ? `Preparando o olho do app: ${Math.round(p * 100)}%` : 'Olhando a foto…'), e = enquadrar(tela, null, bmp, await melhorQuadro(bmp, { x: q.x * bmp.width, y: q.y * bmp.height, z: q.z }, diz)); const r = await identificar(bmp, e.pegar(Math.min(1024, m)), e.quadro, diz); f.olhar = r.olhar; await gravarFoto(par, f, r.foto); }
      catch (e) { console.error(e); recado('Não consegui olhar a foto agora. Ela ficou guardada com a gravação.'); return; }
    }
    par.g.resumo = undefined; await guardarFicha(par);
  }
  const gravarFoto = async (par, f, foto) => { if (typeof f.id === 'number') await cofre.trocarFoto(f.id, foto).catch(() => {}); else par.imagens?.set(f.id, foto); };

  // guarda uma foto olhada: num registro que já existe ou num novo. Devolve o número do registro
  async function receberFoto({ olhar, foto, quando, lugar, para }) {
    let id; try { id = await cofre.guardarFoto(foto); } catch { recado('Sem espaço para guardar. Esta foto vai sumir ao fechar.'); id = 'solta' + Date.now(); }
    let par = para && await pegar(para.id); if (!par) { par = { g: { quando, origem: 'foto', titulo: '', duracao: 0, lugar, achados: [], fotos: [] }, wav: null }; }
    if (typeof id === 'string') (par.imagens ??= new Map()).set(id, foto); par.g.fotos = [...(par.g.fotos || []), { id, olhar }]; const r = await interpretar(app, olhar, par.g.lugar, par.g.quando);
    if (!par.g.duracao) { par.g.resumo = r.lista[0]?.p >= .4 ? r.lista[0].sci : undefined; par.g.parece = { girino: 'Um girino', ovos: 'Uma desova', outro: 'Não parece um anuro' }[r.tipo] || 'Anuro sem nome certo'; }
    if (par.g.id === undefined) { try { par.g = await cofre.guardarFicha(par.g); } catch { par.g.id = 'solta' + Date.now(); } } else await guardarFicha(par); soltas.set(par.g.id, par); if (soltas.size > 3) soltas.delete(soltas.keys().next().value); return par.g.id;
  }

  async function ajustar(par, k, s, vivo) {
    const f = par.g.fotos[k], x = await fotoDe(par, f); if (!x) return recado('Esta foto não está mais no aparelho.'); const bmp = await createImageBitmap(x.inteira);
    folha('<div><h2>Enquadre o bicho</h2><p class="suave" style="margin-top:8px">Arraste e aproxime até ele encher o quadro.</p></div><canvas class="quadro" tabindex="0" aria-label="Foto para enquadrar"></canvas><label class="aproximar"><span class="suave">Aproximar</span><input type="range" min="0" max="3" step="0.01" value="0"></label><button class="cheio" data-de-novo>Identificar de novo</button>');
    const c = $('conteudo-folha'), q = x.quadro || { x: .5, y: .5, z: 1 }, e = enquadrar(c.querySelector('canvas'), c.querySelector('input'), bmp, { x: q.x * bmp.width, y: q.y * bmp.height, z: q.z });
    c.querySelector('[data-de-novo]').onclick = async ev => { const b = ev.currentTarget; b.disabled = true; b.textContent = 'Olhando…'; try { const r = await identificar(bmp, e.pegar(), e.quadro); f.olhar = r.olhar; await gravarFoto(par, f, { ...r.foto, inteira: x.inteira }); const i = await interpretar(app, f.olhar, par.g.lugar, par.g.quando, f.sim); if (!par.g.duracao) par.g.resumo = i.lista[0]?.p >= .4 ? i.lista[0].sci : undefined; await guardarFicha(par); $('folha').close(); if (vivo()) abrir(s, vivo); } catch (x) { console.error(x); b.disabled = false; b.textContent = 'Identificar de novo'; recado('Não consegui olhar a foto.'); } };
  }

  return { listar, abrir, largar, soltas, receberFoto, pegar };
}
