// A página de cada anuro: fotos, canto, mapa, tamanho, macho e fêmea, comida, veneno e o resto.
import { dossie } from './catalogo.js';
import { cantosDoApp, mostrarCantos } from './cantos.js';
import { conhecePelaFoto } from './foto.js';
import { SEM_REDE, cantosDe, credito, fotosDe, paginaDaFoto } from './fotos.js';
import { desenharMapa } from './mapa.js';
import { olhos } from './olhos.js';

const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = n => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const faixa = ([a, b], un = '') => (a === b ? num(a) : `${num(a)} a ${num(b)}`) + un;
const juntar = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l.at(-1);
const SITUACAO = { LC: 'Pouco preocupante', NT: 'Quase ameaçada', VU: 'Vulnerável', EN: 'Em perigo', CR: 'Criticamente em perigo', DD: 'Dados insuficientes', EW: 'Extinta na natureza', EX: 'Extinta' };
const VENENO = ['Sem perigo conhecido para pessoas', 'Pode irritar', 'Tem veneno na pele', 'Perigosa: não toque'];

/* Os bichos vistos de cima, na mesma escala de uma moeda de 1 real (27 mm). Do focinho ao fim do corpo = 100 */
const bicho = papo => `<svg viewBox="0 ${papo ? -16 : 0} 100 ${papo ? 116 : 100}" aria-hidden="true">${papo ? '<ellipse cx="50" cy="2" rx="21" ry="18" fill="#ecc777"/>' : ''}<g fill="none" stroke="#2f6a4b" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="12" d="M34 84 13 58 25 91M66 84 87 58 75 91"/><path stroke-width="7" d="M25 91 5 95M75 91 95 95M27 42 14 56 12 37M73 42 86 56 88 37"/></g><path fill="#3f8460" d="M50 0c13 0 23 10 26 22 2 7 0 13 1 20 2 17-1 36-10 49-7 11-27 11-34 0-9-13-12-32-10-49 1-7-1-13 1-20C27 10 37 0 50 0Z"/><g fill="#e3ae4c"><circle cx="29" cy="20" r="7"/><circle cx="71" cy="20" r="7"/></g><g fill="#050c08"><ellipse cx="29" cy="20" rx="5" ry="2"/><ellipse cx="71" cy="20" rx="5" ry="2"/></g></svg>`;
const MOEDA = '<svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="27" fill="#c79f3f"/><circle cx="27" cy="27" r="18.5" fill="#d5dad2"/><text x="27" y="36" text-anchor="middle" font-family="Alegreya Sans,sans-serif" font-weight="700" style="font-variant-numeric:lining-nums" font-size="25" fill="#5d655f">1</text></svg>';

function escala(itens) {
  const maior = Math.max(27, ...itens.map(i => i.mm)), largura = itens.reduce((s, i) => s + i.mm, 27), k = Math.min(3, 150 / maior, (300 - 16 * itens.length) / largura);
  const peca = (svg, l, a, nome, medida) => `<figure><span style="width:${(l * k).toFixed(1)}px;height:${(a * k).toFixed(1)}px">${svg}</span><figcaption>${nome}<b>${medida}</b></figcaption></figure>`;
  return `<div class="escala">${itens.map(i => peca(bicho(i.papo), i.mm, i.mm * (i.papo ? 1.16 : 1), i.nome, i.texto)).join('')}${peca(MOEDA, 27, 27, 'Moeda de R$ 1', '27 mm')}</div>`;
}

export function tamanhos(d) {
  const { macho, femea, tam } = d, meio = f => (f[0] + f[1]) / 2, usadas = [];
  if (macho || femea) usadas.push(d.fonte_sexo); if (tam) usadas.push(d.fonte_tam || 'amphibio');
  if (!macho && !femea && !tam) return { html: '<p>Não achei uma medida confiável desta espécie.</p>', usadas };
  const itens = [macho && { mm: meio(macho), papo: true, nome: 'Macho', texto: faixa(macho, ' mm') }, femea && { mm: meio(femea), nome: 'Fêmea', texto: faixa(femea, ' mm') }].filter(Boolean);
  if (!itens.length) itens.push({ mm: tam, nome: 'Maior medida', texto: num(tam) + ' mm' });
  const frase = macho || femea ? (tam && tam > Math.max(macho?.[1] || 0, femea?.[1] || 0) * 1.08 ? `<p>A maior medida que encontrei para a espécie é ${num(tam)} mm.</p>` : '') : '';
  return { html: escala(itens) + frase + '<p class="suave">Medida do focinho ao fim do corpo, sem as pernas.</p>', usadas };
}

export function sexos(d) {
  const { macho, femea, sexo } = d, meio = f => (f[0] + f[1]) / 2, usadas = [], p = [];
  if (macho && femea) {
    const r = meio(femea) / meio(macho); usadas.push(d.fonte_sexo);
    p.push(r > 1.05 ? `Tem diferença de tamanho: a fêmea é maior, com ${faixa(femea, ' mm')}. O macho tem ${faixa(macho, ' mm')}.` : r < .95 ? `Tem diferença de tamanho: o macho é maior, com ${faixa(macho, ' mm')}. A fêmea tem ${faixa(femea, ' mm')}. Isso é raro entre os anuros.` : 'Macho e fêmea têm quase o mesmo tamanho.');
    if (d.n_sexo) p.push(`Média de ${d.n_sexo[0]} ${d.n_sexo[0] === 1 ? 'macho' : 'machos'} e ${d.n_sexo[1]} ${d.n_sexo[1] === 1 ? 'fêmea' : 'fêmeas'}.`);
  }
  if (sexo && (sexo.de !== '*' || !(macho && femea))) { p.push(limpo(sexo.valor[0])); usadas.push(...sexo.valor[1]); }
  p.push('Quem canta para chamar parceiros é quase sempre o macho.');
  return { html: `<p>${p.join(' ')}</p>`, usadas };
}

function comida(d) {
  const usadas = [], p = [], n = d.comida; const nomes = { a: 'artrópodes (como insetos e aranhas)', v: 'vertebrados pequenos', p: 'plantas' };
  if (n) { p.push(limpo(n.valor[0])); usadas.push(...n.valor[1]); }
  if (d.come && !(n?.de.startsWith('s:'))) { p.push(`Já registrado para esta espécie: ${juntar([...d.come].map(c => nomes[c]))}.`); usadas.push('amphibio'); }
  return { html: `<p>${p.join(' ')}</p>`, usadas };
}

function vida(d) {
  const onde = { t: 'no chão', r: 'em árvores e arbustos', a: 'na água', f: 'enterrada' }, hora = { d: 'de dia', n: 'à noite', c: 'no começo e no fim do dia' }, nasce = { g: 'Dos ovos saem girinos.', d: 'Não tem girino solto na água: o filhote sai do ovo já formado.', v: 'A fêmea dá à luz filhotes, sem pôr ovos.' };
  const p = [];
  if (d.onde) p.push(`Vive ${juntar([...d.onde].map(x => onde[x]).filter(Boolean))}.`); if (d.hora) p.push(`Ativa ${juntar([...d.hora].map(x => hora[x]).filter(Boolean))}.`);
  if (d.nasce) p.push([...d.nasce].map(x => nasce[x]).filter(Boolean).join(' ')); if (d.ovos) p.push(`Põe ${d.ovos[0] === d.ovos[1] ? 'cerca de ' + num(d.ovos[0]) : 'de ' + faixa(d.ovos)} ovos por vez.`);
  if (d.vida) p.push(`Já se registrou uma com ${num(d.vida)} ${d.vida === 1 ? 'ano' : 'anos'}.`);
  return { html: p.length ? `<p>${p.join(' ')}</p>` : '', usadas: p.length ? ['amphibio'] : [] };
}

function lugares(d) {
  const p = [], nomes = d.paises.map(d.nomePais).sort((a, b) => a.localeCompare(b, 'pt')), ufs = d.uf?.length > 24 ? 'quase todos os estados' : juntar(d.uf || []);
  const vistas = d.ufa?.length ? `<p>Levantamentos na Mata Atlântica encontraram a espécie em ${juntar(d.ufa)}. Ela pode viver em outros estados.</p>` : '';
  if (d.paises.join() === 'BR') return `<p>Só existe no Brasil${ufs ? `: ${ufs}` : ''}.</p>${vistas}${d.levada.length ? `<p>Levada por pessoas para: ${limpo(juntar(d.levada.map(d.nomePais)))}.</p>` : ''}`;
  if (nomes.length) p.push(nomes.length <= 10 ? `<p>${limpo(juntar(nomes))}.</p>` : `<details><summary>Registrada em ${nomes.length} países</summary><p>${limpo(juntar(nomes))}.</p></details>`);
  if (ufs) p.push(`<p>No Brasil: ${ufs}.</p>`); p.push(vistas);
  if (d.levada.length) p.push(`<p>Levada por pessoas para: ${limpo(juntar(d.levada.map(d.nomePais)))}.</p>`);
  return p.join('') || '<p>Não achei a lista de países desta espécie.</p>';
}

const curta = ref => (/^(.*?\d{4})\./.exec(ref) || [, ref.split(/[,:]/)[0]])[1];
const fontes = (chaves, d) => { const c = [...new Set(chaves)].filter(k => d.fontes[k]); c.forEach(k => d.usadas.add(k)); return c.length ? `<p class="fonte">Fonte: ${c.map(k => `<a target="_blank" rel="noopener" href="${limpo(k === 'wikipedia' ? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(d.sci.replace(' ', '_')) : d.fontes[k][1])}">${limpo(curta(d.fontes[k][0]))}</a>`).join('; ')}</p>` : ''; };
const bloco = (titulo, corpo, d, chaves = []) => corpo ? `<section class="bloco"><h2>${titulo}</h2>${corpo}${fontes(chaves, d)}</section>` : '';

// quem gravou os cantos com que o app aprendeu: as licenças abertas pedem o crédito
function autores(l = []) {
  const nomes = [...new Set(l)].map(limpo); if (!nomes.length) return ''; const muitos = nomes.length > 6;
  return `<p class="fonte">Gravações de ${muitos ? `${nomes.slice(0, 5).join(', ')} e mais ${nomes.length - 5}.` : `${juntar(nomes)}.`}</p>${muitos ? `<details><summary>Todos os autores</summary><p class="fonte">${nomes.join(', ')}.</p></details>` : ''}`;
}

// raiz: onde escrever; e: a espécie no modelo (ou só { sci }); o resto vem do app
export async function abrirPagina(raiz, { sci, doModelo, situacao, lugar, linhaDe, parecidas = [], teste, ensinar, licoes = '', tocar, TOCAR, vivo, noAlbum = 0 }) {
  const d = await dossie(sci, doModelo); if (!vivo()) return; d.usadas = new Set(['amphibiaweb']);
  const nivel = d.veneno?.valor[0] ?? 0, T = tamanhos(d), S = sexos(d), C = comida(d), V = vida(d);
  const aqui = lugar && situacao && { esperada: 'é esperada', rara: 'pode aparecer, mas não é comum', longe: 'não é esperada, embora viva no país', fora: 'fica fora da área conhecida' }[situacao];
  const e = doModelo?.ensinada, [jaDadas, vezes] = await Promise.all([licoes, noAlbum]); if (!vivo()) return;
  const pelaFoto = await conhecePelaFoto(sci); if (!vivo()) return;
  // o que muda a confiança fica à vista; o resto da história do treino, atrás de um toque
  const aviso = !d.conhecida ? `O app ainda não reconhece o canto desta espécie${pelaFoto ? ', mas a reconhece por foto' : ''}.` : e?.uma ? 'Aprendida com uma gravação só, sem como testar: pelo canto, o app nunca passa de “talvez” nesta espécie. Compare com o canto conferido antes de confiar.' : d.trocado && !e ? 'Há gravações abertas desta espécie com o nome trocado, e o app pode ter aprendido com elas. Por isso, pelo canto, ele nunca passa de “talvez” aqui: compare com o canto conferido antes de confiar.' : teste ? 'O canto desta espécie está em teste: compare com o canto conferido antes de confiar.' : '';
  const aprendeu = !d.conhecida ? ''
    : `O app aprendeu este canto com ${e ? `${e.antes ? `${num(e.antes)} ${e.antes === 1 ? 'amostra' : 'amostras'} de treino e mais ` : ''}${num(e.gravacoes || e.am)} ${(e.gravacoes || e.am) === 1 ? 'gravação' : 'gravações'} ${e.aqui ? 'que você ensinou' : (e.gravacoes || e.am) === 1 ? 'conferida' : 'conferidas uma a uma'}${e.gravacoes > e.noites ? `, de ${num(e.noites)} noites ou pessoas` : ''}` : `${num(d.am || 0)} ${d.am === 1 ? 'amostra' : 'amostras'} de treino`}.${e?.teste ? ` No teste com gravações que ele não tinha ouvido, acertou ${e.teste.acertou} de ${e.teste.de}.` : ''}${teste && e?.noites >= 10 && !e.aqui ? ' Vêm quase todas do mesmo lugar, por isso ela continua em teste.' : ''}`;
  const ensinarEste = ensinar ? `<div class="acoes"><button class="quieto" data-ensinar="${limpo(sci)}">Ensinar este canto</button></div>` : '', jaDeu = jaDadas && !e?.aqui ? `Você já deu ${jaDadas.charAt(0).toLowerCase() + jaDadas.slice(1)}` : '';
  const canto = ['<div data-cantos-app></div>', aviso ? `<p>${aviso}</p>` : '', d.canto ? `<p>${limpo(d.canto[0])}</p>${fontes([d.canto[1]], d)}` : '',
    '<div data-cantos><p class="suave">Procurando mais exemplos…</p></div>',
    parecidas.length ? `<h3>Cantos parecidos</h3><ul class="lista">${parecidas.map(i => `<li>${linhaDe(i)}</li>`).join('')}</ul>` : '',
    d.conhecida ? `<details${e?.aqui ? ' open' : ''}><summary>Como o app aprendeu este canto</summary><p>${aprendeu}${jaDeu ? ' ' + jaDeu : ''}</p>${pelaFoto ? '<p>Ele também reconhece esta espécie por foto.</p>' : '<p>Por foto, o app ainda não a reconhece.</p>'}${autores(e?.creditos)}${ensinarEste}</details>` : `${jaDeu ? `<p>${jaDeu}</p>` : ''}${ensinarEste}`].join('');
  raiz.innerHTML = `<button class="voltar" data-voltar>‹ Voltar</button>
    <div class="fotos" data-fotos><figure class="semfoto">${olhos(sci, d.grupo)}<figcaption>Procurando foto…</figcaption></figure></div>
    <header class="titulo">${d.pop ? `<h1>${limpo(d.pop)}</h1><p class="cientifico"><i>${limpo(sci)}</i></p>` : `<h1><i>${limpo(sci)}</i></h1>`}
      <p class="suave">${limpo(d.grupo)} da família ${limpo(d.fam)}.${d.ap ? ` Também chamada de ${limpo(juntar(d.ap.split(', ')))}.` : ''}${!d.pop && d.en ? ` Em inglês: ${limpo(d.en)}.` : ''}</p>
      ${aqui ? `<p class="aqui" data-situacao="${situacao}">Em ${limpo(lugar.nome)}, ${aqui}.</p>` : ''}<div class="ouvir" data-ouvir hidden></div>${vezes ? `<button class="ligado" data-fig="${limpo(sci)}">No seu álbum: ${vezes} ${vezes === 1 ? 'encontro' : 'encontros'}</button>` : `<button class="ligado" data-fig="${limpo(sci)}">Ainda falta no seu álbum</button>`}${nivel === 3 ? `<p class="alerta">${VENENO[3]}. ${limpo(d.veneno.valor[1])}</p>` : ''}${d.sobre || d.familia ? `<p>${limpo(d.sobre || d.familia)}</p>` : ''}</header>
    ${bloco('Canto', canto, d)}
    <section class="bloco"><h2>Onde ocorre</h2><div class="mapa"><canvas data-mapa role="img" aria-label="Mapa de onde a espécie ocorre"></canvas><button class="quieto" data-mundo>Ver o mundo</button></div><ul class="legenda" data-legenda></ul>${lugares(d)}<p class="fonte" data-fontemapa></p></section>
    ${bloco('Tamanho', T.html, d, T.usadas)}
    ${bloco('Macho e fêmea', S.html, d, S.usadas)}
    ${bloco('O que come', C.html, d, C.usadas)}
    ${bloco('É venenosa?', `<p class="nivel" data-nivel="${nivel}">${VENENO[nivel]}</p>${nivel === 3 ? '' : `<p>${limpo(d.veneno?.valor[1])}</p>`}`, d, d.veneno?.valor[2])}
    ${bloco('Vida e filhotes', V.html, d, V.usadas)}
    ${bloco('Situação na natureza', d.iucn ? `<p><b>${SITUACAO[d.iucn]}</b> na Lista Vermelha, que mede o risco de extinção.</p>` : '<p>Ainda sem avaliação de risco de extinção na cópia que usei.</p>', d, ['amphibiaweb'])}
    <section class="bloco"><h2>Saber mais</h2><div class="acoes">${d.aweb ? `<a class="link" target="_blank" rel="noopener" href="https://amphibiaweb.org/species/${+d.aweb}">AmphibiaWeb</a>` : ''}<a class="link" target="_blank" rel="noopener" href="https://www.inaturalist.org/${d.inat ? 'taxa/' + +d.inat : 'search?q=' + encodeURIComponent(sci)}">iNaturalist</a><a class="link" target="_blank" rel="noopener" href="https://pt.wikipedia.org/wiki/${encodeURIComponent(sci.replace(' ', '_'))}">Wikipédia</a></div>
      <details><summary>Referências completas</summary><ul class="refs">${[...d.usadas, 'geomodelo'].filter((k, i, l) => d.fontes[k] && l.indexOf(k) === i).map(k => `<li>${limpo(d.fontes[k][0])}. <a target="_blank" rel="noopener" href="${limpo(d.fontes[k][1])}">Abrir</a></li>`).join('')}</ul></details></section>`;

  const achar = s => raiz.querySelector(s), tela = achar('[data-mapa]'); tela.dataset.sci = sci; let mundo = false;
  const legenda = async () => {
    const comGbif = () => { achar('[data-legenda]')?.insertAdjacentHTML('beforeend', '<li><i style="background:#f59e2c"></i>registros do GBIF</li>'); achar('[data-fontemapa]')?.insertAdjacentHTML('beforeend', ' Registros: <a target="_blank" rel="noopener" href="https://www.gbif.org/species/' + +d.gbif + '">GBIF</a>.'); };
    const r = await desenharMapa(tela, { sci, paises: d.paises, levada: d.levada, ufs: d.uf || [], gbif: d.gbif, lugar, mundo, online: !SEM_REDE, aoPintar: comGbif }); if (!r || !vivo()) return;
    const cor = (c, t) => `<li><i style="background:${c}"></i>${t}</li>`;
    achar('[data-legenda]').innerHTML = [d.paises.length && cor('#2f6a4b', d.uf?.length ? 'estados e países' : 'países'), d.levada.length && cor('#6e5526', 'levada por pessoas'), r.area && cor('#aed37e', 'área provável'), r.campo && cor('#e9ecdb', 'levantamentos na Mata Atlântica'), r.vejoVoce && cor('#7cc7ff', 'você')].filter(Boolean).join('');
    achar('[data-fontemapa]').innerHTML = `Fonte: ${['amphibiaweb', d.uf?.length && 'fauna', r.area && 'geomodelo', r.campo && 'atlantic'].filter(Boolean).map(k => `<a target="_blank" rel="noopener" href="${d.fontes[k][1]}">${limpo(curta(d.fontes[k][0]))}</a>`).join('; ')}.`;
  };
  achar('[data-mundo]').onclick = e => { mundo = !mundo; e.currentTarget.textContent = mundo ? 'Ver de perto' : 'Ver o mundo'; legenda(); };
  requestAnimationFrame(legenda);

  fotosDe(d).then(({ fotos, falhou }) => {
    if (!vivo()) return; const c = achar('[data-fotos]');
    if (!fotos.length) return c.innerHTML = `<figure class="semfoto">${olhos(sci, d.grupo)}<figcaption>${SEM_REDE ? 'Nesta cópia de teste só abrem as fotos que vêm no app. No app instalado, a foto desta espécie vem da internet.' : falhou ? 'Sem internet para buscar a foto agora.' : 'Não achei uma foto de uso livre desta espécie.'}</figcaption></figure>`;
    c.dataset.n = fotos.length;
    c.innerHTML = fotos.map((f, k) => `<figure><button data-foto="${k}" aria-label="Ampliar a foto"><img alt="${limpo(d.pop || sci)}, foto ${k + 1}" ${k ? 'loading="lazy" ' : ''}src="${limpo(f.media)}"${f.local ? '' : ` srcset="${limpo(f.media)} 500w, ${limpo(f.grande)} 1024w" sizes="(max-width:560px) 92vw, 520px"`} style="object-position:${f.foco[0] * 100}% ${f.foco[1] * 100}%"></button><figcaption>Foto: <a target="_blank" rel="noopener" href="${paginaDaFoto(f)}">${limpo(credito(f))}</a></figcaption></figure>`).join('');
    c.querySelectorAll('img').forEach(i => { i.onerror = () => { if (i.srcset) { i.srcset = ''; return; } i.closest('figure').remove(); c.dataset.n = c.children.length; }; });
    c.onclick = e => { const b = e.target.closest('[data-foto]'); if (b) c.dispatchEvent(new CustomEvent('ampliar', { bubbles: true, detail: fotos[b.dataset.foto] })); };
  });

  // logo no alto, um botão para cada tipo de canto que há
  cantosDoApp(sci).then(l => { const c = achar('[data-ouvir]'), um = l.filter((x, k) => l.findIndex(y => y.tipo === x.tipo) === k); if (!vivo() || !um.length) return; c.hidden = false; c.innerHTML = um.map((x, k) => `<button class="pilula" data-ouvir-tipo="${k}">${TOCAR}<span>${x.tipo === 'anuncio' ? 'Ouvir o canto' : x.nome}</span></button>`).join(''); c.onclick = e => { const b = e.target.closest('[data-ouvir-tipo]'); if (b) tocar(um[b.dataset.ouvirTipo].url, b); }; }).catch(() => {});
  const noApp = mostrarCantos(achar('[data-cantos-app]'), sci, { tocar, TOCAR, vivo }).catch(() => 0);
  cantosDe(d).catch(() => null).then(async l => {
    const tem = await noApp; if (!vivo()) return; const c = achar('[data-cantos]');
    if (!l?.length) return c.innerHTML = tem ? '' : `<p class="suave">${l ? 'Não achei gravações livres desta espécie.' : SEM_REDE ? 'Os outros exemplos vêm da internet e não abrem nesta cópia de teste.' : 'Os outros exemplos precisam de internet.'}</p>`;
    c.innerHTML = `<details${tem ? '' : ' open'}><summary>${tem ? 'Mais exemplos, da internet' : 'Exemplos da internet'}</summary><p class="suave">Gravações de pessoas do iNaturalist, sem limpeza. Não passaram pela conferência do app.</p><ul class="cantos">${l.map((x, k) => `<li><button class="bola" data-canto="${k}" aria-label="Tocar">${TOCAR}</button><span>${limpo(x.onde)}<a class="sub" target="_blank" rel="noopener" href="${limpo(x.link)}">${limpo(x.autor)}, ${x.lic}</a></span></li>`).join('')}</ul></details>`;
    c.onclick = e => { const b = e.target.closest('[data-canto]'); if (b) tocar(l[b.dataset.canto].url, b); };
  });
}
