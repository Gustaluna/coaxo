// "Sapo, rã ou perereca?": o que cada nome quer dizer, como é cada bicho, de onde eles vêm. Uma parte geral e uma para cada grupo.
// Tudo o que é afirmado aqui tem fonte: { chave } no texto vira o número da referência. As referências ficam em dados/grupos.json; confira lá antes de mudar um número.
import { cantoPrincipal } from './cantos.js';
import { dados } from './catalogo.js';
import { apagar3d, montar3d, palco } from './bicho3d.js';
import { FIGURAS } from './figuras.js';
import { quandoChegar } from './vigia.js';

const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), milhar = n => n.toLocaleString('pt-BR'), porcento = p => p.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
// de qual dos três é cada nome que o app usa (Sapinho, Rãzinha, Perereca-de-vidro...)
export const grupoDe = g => /^Sap/.test(g) ? 'sapo' : /^Perereca/.test(g) ? 'perereca' : 'ra';
const NOMES = { sapo: 'Sapo', ra: 'Rã', perereca: 'Perereca' }, VARIOS = { sapo: 'Sapos', ra: 'Rãs', perereca: 'Pererecas' };

/* ------------------------------------------------------------- os textos */

const PARTES = {      // cada parte que a página acende no modelo: [número da parte, vista da câmera, texto]. A vista está na medida do bicho: do focinho ao fim do corpo = 1
  sapo: [
    ['Glândulas', 4, { az: 1.12, el: .42, meio: [.17, .31, .12], raio: .25 }, 'Atrás de cada olho o sapo tem uma glândula grande, a <b>parotoide</b>. Por dentro ela lembra um favo de mel, com veneno em cada buraquinho. Ele não ataca nem injeta nada: o veneno só sai, num jato fino, quando um bicho morde ou aperta a glândula{jared}.'],
    ['Pele', -1, { az: 2.35, el: .75, meio: [0, .26, -.08], raio: .42 }, 'É rugosa e mais seca que a das rãs e das pererecas{butantan}. Os calombos são da própria pele e não passam para ninguém: verruga de gente vem de um vírus{verruga}.'],
    ['Pernas', 2, { az: 1.5, el: .30, meio: [.28, .10, -.14], raio: .46 }, 'Curtas, de quem anda no chão. Quase toda rã foge com um pulo só, o mais longo que der. O sapo trocou distância por fôlego: dá muitos pulos curtos, um emendado no outro{reilly}.'],
  ],
  ra: [
    ['Pernas', 2, { az: 1.5, el: .34, meio: [.30, .13, -.10], raio: .50 }, 'Compridas e fortes. Entre os anuros, quem tem a perna mais comprida para o tamanho do corpo sai do chão com mais velocidade{moen}. As que vivem de cavar têm a perna curta e pulam pouco{gomes}.'],
    ['Pés', 5, { az: 1.05, el: .85, meio: [.50, .02, .0], raio: .27 }, 'Os dedos terminam em ponta fina, sem disco{butantan}. As que passam a vida entre a água e a margem têm muita pele entre os dedos do pé e a perna musculosa, e nadam depressa{moen}.'],
    ['Pele', -1, { az: 1.1, el: .48, meio: [.08, .30, .02], raio: .42 }, 'Lisa e úmida{butantan}. Todo anuro respira também pela pele e é por ela que bebe água, na parte de baixo da barriga{noticia}.'],
  ],
  perereca: [
    ['Discos', 1, { az: .72, el: .72, meio: [.29, .02, .30], raio: .25 }, 'Cada dedo termina num disco que gruda até em vidro molhado. Numa perereca da Amazônia, a força para arrastar os discos chegou a 14 vezes o peso do bicho{langowski}. Como isso funciona está no desenho logo abaixo.'],
    ['Olhos', 7, { az: .92, el: .22, meio: [.11, .38, .30], raio: .21 }, 'Grandes e saltados. Num estudo com 220 espécies de todas as famílias, as que escalam têm os maiores olhos para o tamanho do corpo; as que cavam, os menores{thomas}.'],
    ['Pernas', 2, { az: 1.5, el: .34, meio: [.28, .12, -.08], raio: .48 }, 'Finas e compridas. O nome vem do tupi <i>pere’reg</i>, “ir aos saltos”{butantan}.'],
  ],
};

const SINAIS = [      // o que muda entre os três, em desenhos
  ['A ponta do dedo', 'dedo', ['grossa, sem disco', 'fina, sem disco', 'com um disco que gruda']],
  ['O pulo', 'pulo', ['muitos e curtos', 'um só, bem longo', 'salta e escala']],
  ['A pele', 'pele', ['rugosa e seca', 'lisa e úmida', 'lisa e úmida']],
];

const MITOS = [
  ['“Xixi de sapo cega.”', 'Não cega. É quase só água, que ele guarda na bexiga como reserva e solta quando se assusta{butantan}.'],
  ['“Pegar em sapo dá verruga.”', 'Verruga de gente vem de um vírus, o HPV{verruga}. Sapo não tem nada com isso.'],
  ['“A rã é a mulher do sapo.”', 'São bichos diferentes, e cada um tem macho e fêmea{noticia}.'],
];

const EXTREMOS = [
  [{ itens: [{ nome: 'sapo', mm: 7.1 }], escala: true, giro: .25, altura: .5 }, 'O menor vertebrado que se conhece mora na Bahia: o sapinho-pulga, <i>Brachycephalus pulex</i>. O macho tem em média 7,1 mm{bolanos}. Aqui, do tamanho dele, um sapo em cima de uma moeda de R$ 1.'],
  [{ itens: [{ nome: 'ra', mm: 340 }], escala: true, giro: .2, altura: .32 }, 'A rã-golias, <i>Conraua goliath</i>, dos rios da África Central, passa de 34 cm sem contar as pernas, e faz ninhos para os filhotes{schafer}. Aqui, do tamanho dela, uma rã ao lado da mesma moeda.'],
];

/* ------------------------------------------------------------- a tela */

// app: o que o maestro empresta
export function criarGrupos(app) {
  const { $, folha } = app; let aba = 'geral', vez = 0, usadas = [], R = {};
  const numero = k => { if (!R[k]) return ''; let n = usadas.indexOf(k) + 1; if (!n) n = usadas.push(k); return `<button class="cita" data-ref="${k}" aria-label="Fonte ${n}: ${limpo(R[k].curta)}">${n}</button>`; };
  // o número não se solta da palavra nem do ponto quando a linha quebra
  const cita = t => t.replace(/([^\s<>{}]*)((?:\{\w+\})+)([.,;:)]*)/g, (_, palavra, chaves, ponto) => `<span class="junto">${palavra}${chaves.replace(/\{(\w+)\}/g, (_, k) => numero(k))}${ponto}</span>`);
  const bloco = (titulo, corpo, classe = '') => `<section class="bloco ${classe}"><h2>${titulo}</h2>${corpo}</section>`;
  async function abrir(s, vivo) {
    const t = $('tela-grupos'), minha = ++vez, ok = () => vivo() && minha === vez; apagar3d(); usadas = []; aba = s.grupo || 'geral'; R = await dados('grupos'); if (!ok()) return; const mundo = await dados('mundo'); if (!ok()) return;
    t.innerHTML = `<button class="voltar" data-voltar>‹ Voltar</button><h1>Sapo, rã ou perereca?</h1><div class="troca abas-grupo" role="group" aria-label="Sobre quem">${[['geral', 'Todos'], ...Object.entries(VARIOS)].map(([k, n]) => `<button data-aba-grupo="${k}" aria-pressed="${k === aba}">${n}</button>`).join('')}</div><div class="grupo-corpo" data-g="${aba}"></div>`;
    const corpo = t.querySelector('.grupo-corpo'); corpo.innerHTML = aba === 'geral' ? geral(mundo) : umGrupo(aba, mundo);
    corpo.insertAdjacentHTML('beforeend', bloco('Referências', `<ol class="refs numeradas">${usadas.map(k => `<li>${R[k].texto} <a target="_blank" rel="noopener" href="${limpo(R[k].link)}">${limpo(R[k].link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a></li>`).join('')}</ol>`));
    t.querySelectorAll('[data-aba-grupo]').forEach(b => { b.onclick = () => { if (b.dataset.abaGrupo === aba) return; s.grupo = b.dataset.abaGrupo; app.guardarEstado(s); abrir(s, vivo).then(() => { t.scrollTop = 0; }); }; });
    t.onclick = e => { const b = e.target.closest('[data-ref]'), f = b && R[b.dataset.ref]; if (f) folha(`<div><h2>De onde vem</h2><p style="margin-top:10px">${f.texto}</p></div><a class="link" target="_blank" rel="noopener" href="${limpo(f.link)}">Abrir a fonte</a><button class="quieto" data-fechar style="justify-self:start">Fechar</button>`); };
    if (aba === 'geral') ligarGeral(t, ok); else ligarGrupo(t, ok); app.olhar(t);
  }

  /* ----------------------------------------------------------- a parte geral */

  function geral(mundo) {
    const br = mundo.especies.filter(m => m[3].split(',').includes('BR')).length;
    return `<p class="abre">Os três são <b>anuros</b>, os anfíbios que não têm rabo quando crescem. Sapo, rã e perereca são nomes do povo, não da ciência: dizem como o bicho é e onde ele vive, e não de quem ele é parente.</p>
      ${palco('trio', 'Um sapo, uma rã e uma perereca em três dimensões', 'largo')}<div class="nomes-trio">${Object.entries(NOMES).map(([k, n]) => `<button class="ligado" data-ir-grupo="${k}">${n}</button>`).join('')}</div>
      ${bloco('Para reconhecer', cita(`<p>São regras do olho, com exceções{butantan}. Mais de um sinal junto é que ajuda a decidir.</p>`) + `<div class="sinais"><div class="linha-nomes" aria-hidden="true"><span>Sapo</span><span>Rã</span><span>Perereca</span></div>${SINAIS.map(([nome, fig, l]) => `<h3>${nome}</h3><ul>${l.map((x, i) => `<li>${FIGURAS[fig](Object.keys(NOMES)[i])}<span><b class="so-leitor">${Object.values(NOMES)[i]}: </b>${x}</span></li>`).join('')}</ul>`).join('')}</div>`)}
      ${bloco('Os nomes enganam', cita(`<ul class="pontos"><li>O <b>sapo-ferreiro</b> (<i>Boana faber</i>) é uma perereca. O macho faz na beira da lagoa uma panela de barro, e é nela que os girinos crescem{butantan}.</li><li>O <b>sapinho-pulga</b> (<i>Brachycephalus pulex</i>) não é da família dos sapos: está mais perto das rãzinhas do chão da mata{portik}.</li><li>A <b>rã-paradoxal</b> (<i>Pseudis</i>) vive na água e é da família das pererecas{manzano}.</li></ul>`))}
      ${bloco('De onde eles vêm', cita(`<p>Leia da esquerda, há 270 milhões de anos, para a direita, hoje. Cada linha termina numa família que vive no Brasil, com o nome que o povo dá a ela. Repare: sapos, rãs e pererecas estão misturados.</p>`) + `<figure class="figura arvore">${FIGURAS.arvore(mundo)}</figure>` + cita(`<ul class="tempo"><li><b>270 milhões</b><span>Os anuros e as salamandras se separam{hime}.</span></li><li><b>250 milhões</b><span>Vive em Madagascar o <i>Triadobatrachus</i>, o parente mais antigo dos sapos que se conhece. Ainda não era bom de pulo{ascarrunz}.</span></li><li><b>210 milhões</b><span>Vive o último ancestral de todos os anuros de hoje. Dois estudos grandes, com genes diferentes, chegam perto dessa data{feng}{hime}. No Arizona há ossos do fim do Triássico de um parente bem próximo dele{stocker}.</span></li><li><b>Jurássico</b><span>O <i>Prosalirus</i>, do Arizona, já tem a perna comprida e o quadril de quem pula{shubin}.</span></li><li><b>66 milhões</b><span>A extinção que levou os grandes dinossauros. Três linhagens que sobraram se multiplicam ao mesmo tempo, e delas vêm uns 88% das espécies de hoje. Todas as famílias que vivem em árvore, como a das pererecas, aparecem daí para a frente{feng}.</span></li></ul><p class="fonte">A ordem das linhas segue as árvores feitas com genes de Feng e outros{feng} e de Portik e outros, com 5.242 espécies{portik}. O que nasceu na explosão de 66 milhões de anos veio tão junto que a ordem ali ainda se discute, e por isso as linhas saem do mesmo ponto.</p>`))}
      ${bloco('Quantos são', cita(`<ul class="numeros dois"><li><b>8.085</b>anuros no mundo, 88% de todos os anfíbios{aweb}</li><li><b>1.206</b>no Brasil, na lista de 2026{sbh}</li></ul><p class="fonte">A lista deste app vem de outra cópia da AmphibiaWeb e tem ${milhar(mundo.especies.length)} no mundo e ${milhar(br)} no Brasil: todo ano entram e saem nomes.</p>`))}
      ${bloco('O menor e o maior', palco('extremos', 'O sapinho-pulga em cima de uma moeda e a rã-golias ao lado de uma', '') + `<div class="troca" role="group" aria-label="Qual ver"><button data-extremo="0" aria-pressed="true">O menor</button><button data-extremo="1" aria-pressed="false">O maior</button></div><p data-texto-extremo>${cita(EXTREMOS[0][1])}</p><div hidden>${cita(EXTREMOS[1][1])}</div>`)}
      ${bloco('Do ovo ao adulto', cita(`<p>Nem todo anuro põe ovos na água. Já foram descritos 71 jeitos diferentes de se reproduzir{nunes}, e só na Mata Atlântica há 27{haddad}.</p><p>Umas põem os ovos numa espuma, que ajuda a proteger ovos e girinos dos predadores{castro}. No sapo-pipa, os ovos crescem dentro da pele das costas da fêmea; nas pererecas-marsupiais, numa dobra da pele das costas{butantan}.</p>`))}
      ${bloco('Por que cantam', cita(`<p>Quase sempre é o macho, chamando a fêmea e avisando os outros machos. Cada espécie tem o seu canto, e é por isso que dá para reconhecê-las de ouvido{kohler}.</p>`) + '<button class="ligado" data-tipos-de-canto>Que tipos de canto existem?</button>')}
      ${bloco('Eles precisam de ajuda', cita(`<p class="destaque"><b>${porcento(40.7)}</b> das espécies de anfíbios correm risco de extinção. Nenhum outro grupo de vertebrados está tão ameaçado{luedtke}.</p><p>As causas principais são a perda das matas e dos brejos, uma doença causada por fungo e, cada vez mais, a mudança do clima{luedtke}.</p>`))}
      ${bloco('Não é verdade', cita(`<dl class="mitos">${MITOS.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p>Mesmo assim, olhe sem pegar. O veneno da pele pode arder nos olhos e na boca, e cachorro que morde sapo pode passar mal{butantan}.</p>`))}`;
  }

  async function ligarGeral(t, ok) {
    t.querySelectorAll('[data-ir-grupo]').forEach(b => { b.onclick = () => t.querySelector(`[data-aba-grupo="${b.dataset.irGrupo}"]`).click(); });
    await montar3d(t.querySelector('[data-palco=trio]'), { itens: [{ nome: 'sapo', mm: 60 }, { nome: 'ra', mm: 60 }, { nome: 'perereca', mm: 60 }], giro: .10, altura: .26 }, ok);
    const p = t.querySelector('[data-palco=extremos]'), texto = t.querySelector('[data-texto-extremo]'); if (!p) return; let atual = null, pedido = 0, qual = 0;
    const mostrar = async k => { const v = ++pedido; qual = k; t.querySelectorAll('[data-extremo]').forEach(b => { b.ariaPressed = String(+b.dataset.extremo === k); }); texto.innerHTML = cita(EXTREMOS[k][1]);
      atual?.parar(); const c = p.querySelector('canvas'); if (c) { const novo = c.cloneNode(); c.replaceWith(novo); } atual = await montar3d(p, EXTREMOS[k][0], () => ok() && v === pedido); };
    t.querySelectorAll('[data-extremo]').forEach(b => { b.onclick = () => mostrar(+b.dataset.extremo); }); quandoChegar(p, () => pedido || mostrar(qual), 300);
  }

  /* ----------------------------------------------------------- um grupo */

  function umGrupo(g, mundo) {
    const E = app.especies(), I = app.indice(), outros = grupoPorFamilia(mundo, E, I), brasil = mundo.especies.filter(m => m[3].split(',').includes('BR') && outros(m) === g), fam = {}; for (const m of brasil) fam[mundo.familias[m[1]]] = (fam[mundo.familias[m[1]]] || 0) + 1;
    const l = app.daqui().filter(x => x.situacao === 'esperada' && grupoDe(E[I.get(x.sci)].grupo) === g).slice(0, 12);
    const abre = cita({ sapo: 'Pele rugosa e mais seca, uma glândula de veneno atrás de cada olho, pulinhos curtos{butantan}. O nome vale primeiro para a família <i>Bufonidae</i>, a do cururu. Outros bichos do chão, de corpo largo, também o ganharam.', ra: 'Pele lisa e úmida, dedos de ponta fina, pulos longos, quase sempre perto da água{butantan}. No Brasil, a maior parte é da família <i>Leptodactylidae</i>, parente dos sapos e das pererecas. Da família das rãs da Europa, a <i>Ranidae</i>, só uma espécie é daqui.', perereca: 'Corpo leve, olhos saltados e um disco na ponta de cada dedo, para subir em plantas e paredes{butantan}. Na conta deste app, é o grupo com mais espécies no Brasil.' }[g]);
    const historia = {
      sapo: () => bloco('Por dentro da glândula', `<figure class="figura">${FIGURAS.glandula()}</figure>` + cita(`<p>Desenho feito a partir do estudo da parotoide do sapo-cururu do Nordeste{jared}. Cada buraco do favo guarda uma glândula cheia de veneno e tem uma saída quase entupida. Quando a boca do predador aperta, a tampa cede.</p>`)) + bloco('Como ganharam o mundo', cita(`<p>Uma linhagem de sapos da família <i>Bufonidae</i> foi juntando, aos poucos, as características de quem consegue ir longe, e aí se espalhou e se dividiu em centenas de espécies{vanbocxlaer}. Os pulos emendados devem ter ajudado: com eles, o sapo mantém a velocidade e vai mais longe{reilly}.</p>`)),
      ra: () => bloco('O ninho de espuma', `<figure class="figura">${FIGURAS.espuma()}</figure>` + cita(`<p>Muitas rãs brasileiras, como a rã-cachorro (<i>Physalaemus cuvieri</i>) e a rã-pimenta-da-Caatinga (<i>Leptodactylus vastus</i>), põem os ovos numa espuma. Ela ajuda a proteger os ovos e os girinos dos predadores{castro}.</p>`)) + bloco('Na árvore da vida', cita(`<p>“Rã” é o nome mais espalhado dos três. A rã-manteiga daqui (<i>Leptodactylus</i>) é mais parente do cururu e das pererecas do que das rãs da Europa: as duas linhagens se separaram há uns 125 a 130 milhões de anos{feng}.</p>`)),
      perereca: () => bloco('Como o disco gruda', `<figure class="figura">${FIGURAS.disco()}</figure>` + cita(`<p>Não é uma ventosa. A sola do disco é um piso de células de seis lados, com uns 10 milésimos de milímetro cada, e entre elas correm canais com um muco quase tão ralo quanto a água{federle}. Cada célula ainda é coberta de pinos muito menores, de 0,3 milésimo de milímetro{scholz}.</p><p>O muco escorre pelos canais, e a pele encosta de verdade na folha: boa parte da força vem desse atrito{federle}. Os cientistas ainda discutem quanto cada efeito ajuda{langowski}.</p>`)) + bloco('Na árvore da vida', cita(`<p>Os anuros de árvore não são todos parentes próximos, e discos parecidos apareceram em famílias diferentes{langowski}. No dedo das pererecas há uma pecinha a mais, entre os dois últimos ossos. Na árvore dos anuros ela aparece de cinco a sete vezes, em ramos separados, mas a receita para fazê-la pode ser uma só, bem antiga{manzano}. Ver como ela se forma em girinos de duas linhagens distantes deu força a essa ideia{nakanishi}.</p>`)) + bloco('Um casaco contra a seca', cita(`<p>As pererecas do gênero <i>Phyllomedusa</i> espalham pelo corpo, com as patas, uma gordura feita na própria pele, e depois ficam paradas, encolhidas{gomez06}. Numa delas, a <i>P. sauvagii</i>, a perda de água é só de 5 a 10% da dos outros anuros testados, parecida com a de um lagarto{shoemaker}.</p>`)),
    }[g]();
    return `<p class="abre">${abre}</p>${palco('um', `${NOMES[g]} em três dimensões`)}<div class="fichas partes" role="group" aria-label="Ver de perto"><button data-parte="-1" aria-pressed="true">Inteiro</button>${PARTES[g].map(([n], i) => `<button data-parte="${i}" aria-pressed="false">${n}</button>`).join('')}</div><p class="texto-parte" data-texto-parte role="status">Modelo genérico, que não é de uma espécie só. Toque numa parte para ver de perto.</p><div hidden>${PARTES[g].map(p => cita(p[3])).join('')}</div>
      <div class="ouvir" data-ouvir-grupo hidden></div>
      ${historia}
      ${l.length ? bloco(`${VARIOS[g]} em ${limpo(app.prefs.lugar.nome)}`, `<ul class="regiao">${l.map(x => `<li><button data-sci="${limpo(x.sci)}">${app.retrato(x.sci, E[I.get(x.sci)].grupo)}<span>${app.nomeCurto(x.sci)}</span></button></li>`).join('')}</ul>`) : ''}
      ${bloco('As famílias', `<p>No Brasil, ${milhar(brasil.length)} espécies levam aqui o nome de ${NOMES[g].toLowerCase()} ou parecido${g === 'sapo' ? ' (sapinho, sapo aquático)' : g === 'ra' ? ' (rãzinha, rã-d’água)' : ' (perereca-de-vidro, perereca-marsupial)'}:</p><ul class="familias">${Object.entries(fam).sort((a, b) => b[1] - a[1]).map(([f, n]) => `<li><span style="--n:${n / Math.max(...Object.values(fam))}"></span><i>${limpo(f)}</i><b>${milhar(n)}</b></li>`).join('')}</ul><p class="fonte">Contas da lista do app, feita com a AmphibiaWeb. O nome popular de cada família foi escolhido para este app: em outros lugares do país, pode mudar.</p>`)}`;
  }
  // as espécies que o app não reconhece não têm grupo na ficha: valem o da família
  function grupoPorFamilia(mundo, E, I) { const f = {}; for (const e of E) { const g = grupoDe(e.grupo || ''); (f[e.fam] ??= {})[g] = (f[e.fam][g] || 0) + 1; } return m => { const i = I.get(m[0]); if (i !== undefined) return grupoDe(E[i].grupo || ''); const c = f[mundo.familias[m[1]]]; return c ? Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] : 'ra'; }; }

  async function ligarGrupo(t, ok) {
    const g = aba, c = await montar3d(t.querySelector('[data-palco=um]'), { itens: [{ nome: g, mm: 60 }], giro: .62, altura: .3 }, ok); if (!ok()) return; const texto = t.querySelector('[data-texto-parte]'), primeiro = texto.innerHTML;
    t.querySelectorAll('[data-parte]').forEach(b => { b.onclick = () => { const k = +b.dataset.parte, p = PARTES[g][k]; t.querySelectorAll('[data-parte]').forEach(x => { x.ariaPressed = String(x === b); }); texto.innerHTML = p ? cita(p[3]) : primeiro; p ? c?.acender(p[1], p[2]) : c?.acender(-1); }; });
    // um canto de exemplo, de uma espécie comum do Brasil
    const sci = { sapo: 'Rhinella diptycha', ra: 'Leptodactylus fuscus', perereca: 'Boana albomarginata' }[g], x = await cantoPrincipal(sci).catch(() => null), o = t.querySelector('[data-ouvir-grupo]'); if (!x || !ok() || !o) return;
    o.hidden = false; o.innerHTML = `<button class="pilula">${app.TOCAR}<span>Ouvir ${{ sapo: 'um sapo', ra: 'uma rã', perereca: 'uma perereca' }[g]}</span></button><p class="fonte">${app.nomeCurto(sci)}. ${app.creditoDoCanto(x)}</p>`; o.querySelector('button').onclick = e => app.tocar(x.url, e.currentTarget);
  }
  return { abrir };
}
