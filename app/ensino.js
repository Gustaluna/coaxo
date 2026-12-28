// A conversa de ensinar: qual espécie, de onde vem o som, se dá para confiar nele e o que o app aprendeu.
// O app não guarda o som das lições, só o resumo do canto em números. Tudo fica no aparelho.
import { dados, dossie, semAcento } from './catalogo.js';
import { REGRAS } from './decisao.js';
import * as cofre from './gravacoes.js';
import { PRECISA, avaliar, pacote } from './licoes.js';
import { JANELA } from './som.js';

const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const convite = nome => `Olá! Vi o seu vídeo com o canto de ${nome} e gostei muito do registro. Estou ensinando o Coaxo, um app de graça e sem anúncios que reconhece sapos, rãs e pererecas pelo canto. Você me autoriza a usar o som desse vídeo para o app aprender este canto? Se puder mandar o áudio original e dizer onde e quando gravou, melhor ainda. O seu nome entra nos créditos. Agradeço desde já!`;

// app: o que o maestro empresta (folha, recado, pedir, especies, indice...)
export function criarEnsino(app) {
  const { $, folha, recado, pedir } = app; let aula = null, som = null;      // aula: { sci, origem, credito }; som: { segundos, pegar, lugar }, como vem de emJanelas
  const doModelo = sci => { const i = app.indice().get(sci); return i === undefined ? null : app.especies()[i]; };
  const jaSabeBem = sci => { const e = doModelo(sci); return !!e && (e.am || 0) >= REGRAS.poucasAmostras && !e.ensinada?.aqui; };
  const nomeInteiro = sci => { const e = doModelo(sci); return e?.pop ? `${e.pop} (${sci})` : sci; }, naTela = sci => limpo(nomeInteiro(sci)).replace(limpo(sci), '<i>$&</i>');

  /* ---------------------------------------------------- escolher e contar a origem */

  function abrir(sci = null, gravacao = null) { som = gravacao; aula = null; if (!sci) return escolher(); if (jaSabeBem(sci)) return jaSei(sci); origem(sci); }

  function escolher() {
    folha(`<div><h2>Ensinar um canto</h2><p class="suave" style="margin-top:8px">Que anuro canta ${som ? 'nesta gravação' : 'no som que você tem'}? Dá para ensinar qualquer um dos 7.898 do mundo.</p></div>
      <input type="search" id="busca-aula" placeholder="Nome da espécie" aria-label="Nome da espécie" autocomplete="off"><ul class="lista" id="nomes-aula"></ul>`);
    const procurar = async () => {
      const t = semAcento($('busca-aula').value).replace(/-/g, ' ').trim(), { especies: mundo, familias } = await dados('mundo'); if (!$('busca-aula')) return;
      if (t.length < 3) { $('nomes-aula').innerHTML = ''; return; }
      const l = mundo.filter(m => { const e = doModelo(m[0]); return semAcento(`${m[0]} ${e?.pop || ''} ${e?.ap || ''}`).replace(/-/g, ' ').includes(t); }), peso = m => jaSabeBem(m[0]) ? 1 : 0; l.sort((a, b) => peso(a) - peso(b) || a[0].localeCompare(b[0]));
      $('nomes-aula').innerHTML = l.slice(0, 25).map(m => { const e = doModelo(m[0]); return `<li><button class="cartao" data-aula="${limpo(m[0])}"><span class="nome">${e?.pop ? limpo(e.pop) : `<i>${limpo(m[0])}</i>`}</span><span class="sub">${e?.pop ? `<i>${limpo(m[0])}</i>, ` : ''}${jaSabeBem(m[0]) ? 'o app já conhece bem' : e ? 'o app conhece pouco' : `${limpo(familias[m[1]])}, o app ainda não conhece`}</span></button></li>`; }).join('') || '<li class="vazio">Não achei. Tente o nome científico.</li>';
    };
    $('busca-aula').oninput = procurar; $('busca-aula').focus();
  }

  function jaSei(sci) {
    const e = doModelo(sci);
    folha(`<h2>Este canto o app já sabe</h2><p>Ele aprendeu ${naTela(sci)} com ${plural(e.am, 'amostra', 'amostras')}. Ensinar mais com poucas gravações, pelo celular, poderia piorar.</p><p class="suave">Se ele erra com esta espécie na sua região, guarde as gravações: no computador dá para reforçar com segurança.</p><button class="cheio" data-fechar>Entendi</button>`);
  }

  async function origem(sci) {
    aula = { sci }; const n = (await cofre.licoes().catch(() => [])).filter(l => l.sci === sci).length;
    folha(`<div><h2>De onde vem o som?</h2><p class="suave" style="margin-top:8px">${naTela(sci)}. ${n ? `Você já me deu ${plural(n, 'gravação', 'gravações')}.` : `Com ${PRECISA} gravações diferentes eu tento aprender.`}</p></div>
      <ul class="lista"><li><button class="cartao" data-origem="minha"><span class="nome">Eu ouvi ou gravei</span><span class="sub">ao vivo agora, ou um arquivo meu</span></button></li>
      <li><button class="cartao" data-origem="autorizada"><span class="nome">É de outra pessoa, com autorização</span><span class="sub">ela me deixou usar, ou o vídeo é Creative Commons</span></button></li>
      <li><button class="cartao" data-origem="falta"><span class="nome">É de outra pessoa, sem autorização</span><span class="sub">como um vídeo do YouTube ou um áudio de grupo</span></button></li></ul>`);
  }

  function semAutorizacao() {
    folha(`<h2>Falta o sim do dono</h2><p>Sem ele, o app confere se o nome é verdade, mas não aprende com o som. No YouTube, quem decide se um vídeo pode treinar um modelo é o dono do canal, mesmo para um app de graça.</p><p>Há vídeos já liberados: nos filtros da busca do YouTube, escolha <b>Creative Commons</b>. Com eles, volte e toque em “com autorização”.</p>
      <button class="cheio" data-convite>Pedir autorização</button><button class="quieto" data-so-conferir>Só conferir o nome</button>`);
  }
  async function convidar() {
    const texto = convite(nomeInteiro(aula.sci));
    if (navigator.share) try { return await navigator.share({ text: texto }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(texto); recado('Mensagem copiada. Cole nos comentários ou no e-mail do canal.'); } catch { folha(`<h2>Copie esta mensagem</h2><textarea readonly rows="9">${limpo(texto)}</textarea><button class="cheio" data-fechar>Pronto</button>`); }
  }

  function credito() {
    folha(`<div><h2>De quem é?</h2><p class="suave" style="margin-top:8px">O nome vai nos créditos, junto do que o app aprender.</p></div><input type="text" id="autor" placeholder="Nome da pessoa ou do canal" aria-label="Nome da pessoa ou do canal" autocomplete="off" maxlength="80"><button class="cheio" data-credito>Continuar</button>`);
    $('autor').focus();
  }

  function comecarAula() {
    if (som) { const s = som; som = null; return processar(s); }
    folha(`<div><h2>Agora, o canto</h2><p class="suave" style="margin-top:8px">${aula.origem === 'minha' ? 'Chegue perto de quem canta e deixe ouvindo uns 20 segundos.' : 'Toque o vídeo em outro aparelho, com volume alto, bem perto deste celular. Uns 20 segundos de canto bastam.'} Sem gente falando.</p></div><button class="cheio" data-aula-ouvir>Ouvir agora</button><button class="quieto" data-aula-arquivo>Abrir um arquivo de som</button>`);
  }

  /* ------------------------------------------------------------ conferir o som */

  async function processar({ segundos, pegar, lugar }) {
    folha('<h2>Conferindo o canto</h2><p class="suave">Vejo se tem anuro, se o nome combina e quais trechos servem.</p><progress id="andamento" max="1" value="0" style="width:100%"></progress>');
    const passo = Math.max(1, (segundos - JANELA) / 89), janelas = []; let v;                // no máximo 90 trechos, espalhados pelo som inteiro
    try {
      for (let t = 0; t === 0 || t + JANELA <= segundos + 0.01; t += passo) {
        const j = await pegar(t), n = j.length; let grave = 0, forca = 0; for (let k = 0; k < n; k++) { grave += 0.04 * (j[k] - grave); forca += (j[k] - grave) ** 2; }   // força do som, sem o ronco grave do vento
        janelas.push({ ...await pedir('ouvir', { som: j, comResumo: true }, [j.buffer]), t, forca: Math.sqrt(forca / n) }); if ($('andamento')) $('andamento').value = (t + JANELA) / segundos;
      }
      const e = app.indice().get(aula.sci); v = avaliar({ janelas, i: e, especies: app.especies(), ruidos: app.ruidos(), parecidas: app.parecidas(), vive: k => aula.origem !== 'minha' || app.situacoes()?.[k] !== 'fora' });
    } catch (e) { console.error(e); return folha('<h2>Não consegui conferir</h2><p>Algo falhou ao ouvir este som. Tente de novo.</p><button class="cheio" data-fechar>Fechar</button>'); }
    aula.lugar = aula.origem === 'minha' ? lugar : null; aula.pronta = v;
    const soa = app.especies().map((s, k) => [s, Math.max(...janelas.map(j => j.notas[k]))]).filter(([s, m]) => m >= 0.1 && s.sci !== aula.sci).sort((a, b) => b[1] - a[1]).map(([s]) => s);
    aula.soa = soa.slice(0, 3).map(s => s.sci); aula.enganadas = soa.filter(s => s.ensinada?.aqui).map(s => s.sci);
    if (v.ok === 'nao') return folha(`<h2>Não aprendi com este som</h2><p>${v.motivo}</p><button class="cheio" data-fechar>Entendi</button>`);
    if (v.ok === 'duvida') return folha(`<h2>Fiquei em dúvida</h2><p>${v.motivo}${v.outra === undefined ? '' : ` ${app.nomeCurto(app.especies()[v.outra].sci)}.`}</p><p>Só confirme se você viu o bicho ou conhece bem este canto. Aprender errado é pior que não aprender.</p><button class="cheio" data-fechar>Não usar este som</button><button class="quieto" data-certeza>Tenho certeza, pode aprender</button>`);
    return aprender('app');
  }

  /* ----------------------------------------------------------------- aprender */

  async function aprender(certeza) {
    const { sci, origem, credito, lugar, pronta, soa, enganadas } = aula;
    folha('<h2>Aprendendo</h2><p id="passo" class="suave">Comparo este canto com os outros que você me deu.</p><progress id="andamento" max="1" style="width:100%"></progress>');
    try {
      await cofre.guardarLicao({ sci, quando: Date.now(), origem, credito: credito || '', lugar, certeza, soa, x: pronta.x }); navigator.storage?.persist?.().catch(() => {});
      const r = await estudar(sci), perdidas = [];
      for (const s of enganadas) if ((await estudar(s))?.estado !== 'sabe') perdidas.push(s);                // este canto enganava outra espécie ensinada aqui: ela reaprende, agora sabendo a diferença
      await app.atualizar(); contar(r, perdidas);
    } catch (e) { console.error(e); folha('<h2>Não consegui aprender agora</h2><p>Confira se há espaço no aparelho e tente de novo.</p><button class="cheio" data-fechar>Fechar</button>'); }
  }

  // Refaz o que o app sabe de uma espécie com todas as lições dela
  async function estudar(sci) {
    const todas = await cofre.licoes(), minhas = todas.filter(l => l.sci === sci), i = app.indice().get(sci), base = i !== undefined && i < app.doModeloAberto() ? i : null; if (!minhas.length) { await cofre.esquecer(sci); return null; }
    const grupos = await pedir('agrupar', { licoes: minhas.map(l => l.x) }), diferentes = grupos.length, resto = { sci, gravacoes: minhas.length, diferentes };
    if (diferentes < PRECISA) { await cofre.esquecer(sci); return { ...resto, estado: 'falta' }; }
    if ($('passo')) $('passo').textContent = 'Treino e testo com gravações que deixo de fora. Leva alguns segundos.';
    const somar = l => { const x = new Float32Array(l.reduce((s, q) => s + q.length, 0)); let p = 0; for (const q of l) { x.set(q, p); p += q.length; } return x; };
    const r = await pedir('aprender', { licoes: grupos.map(g => somar(g.map(k => minhas[k].x))), outras: Object.values(Object.groupBy ? Object.groupBy(todas.filter(l => l.sci !== sci), l => l.sci) : todas.filter(l => l.sci !== sci).reduce((o, l) => { (o[l.sci] ??= []).push(l); return o; }, {})).map(l => somar(l.map(q => q.x))), especie: base, sci });
    const antes = r.antes.filter(Boolean).length, agora = r.certas.filter((c, k) => c || r.antes[k]).length, estado = antes === diferentes ? 'sabia' : agora >= diferentes / 2 && agora > antes ? 'sabe' : 'ainda nao', d = await dossie(sci, base === null ? null : app.especies()[base]);
    const e = { sci, estado, quando: Date.now(), gravacoes: minhas.length, am: diferentes, teste: { acertou: agora, de: diferentes, contra: r.contra, falsos: r.falsos }, parecidas: [...new Set(minhas.flatMap(l => l.soa || []))], pontos: minhas.filter(l => l.lugar).map(l => [l.lugar.lat, l.lugar.lon]), creditos: [...new Set(minhas.map(l => l.credito).filter(Boolean))],
      ficha: { sci, pop: d.pop || '', en: d.en || '', fam: d.fam, grupo: d.grupo, pa: d.paises.join(), intro: d.levada.join() }, ...(estado === 'sabe' ? { pesos: r.pesos, vies: r.vies } : {}) };
    await cofre.guardarEnsinada(e); return { ...resto, ...e };
  }

  // Um canto apagado podia estar atrapalhando os outros
  async function refazer() {
    const l = (await cofre.ensinadas()).filter(e => e.estado === 'ainda nao'); if (!l.length) return;
    folha('<h2>Refazendo as contas</h2><p id="passo" class="suave">Sem esse canto, vejo se volto a reconhecer os outros.</p><progress id="andamento" max="1" style="width:100%"></progress>');
    for (const e of l) await estudar(e.sci).catch(console.error);
  }

  function contar(r, perdidas = []) {
    const nome = app.nomeCurto(r.sci), falta = PRECISA - r.diferentes, repetida = r.gravacoes > r.diferentes ? '<p class="suave">Algumas soam quase iguais, como se fossem o mesmo vídeo ou a mesma noite, e contam como uma só.</p>' : '', t = r.teste;
    const caras = {
      falta: [`Guardei este canto`, `<p>Já tenho ${plural(r.diferentes, 'gravação', 'gravações diferentes')} de ${nome}. ${falta === 1 ? 'Falta 1, de outra noite ou pessoa' : `Faltam ${falta}, de outras noites ou pessoas`}, para eu tentar aprender.</p>${repetida}`],
      sabe: [`Aprendi ${nome}`, `<p>Testei com gravações que deixei de fora e acertei ${t?.acertou} de ${t?.de}. Entre ${t?.contra.toLocaleString('pt-BR')} outros sons, com cantos de outros anuros no meio, ${t?.falsos ? `confundi ${t.falsos}` : 'não confundi nenhum'}.</p><p>${r.am < REGRAS.poucasAmostras ? `Ainda é pouco: ${nome} aparece como “em teste”. Mais gravações, de noites e lugares diferentes, deixam mais seguro.` : ''}</p>${repetida}`],
      sabia: ['Eu já reconhecia', `<p>Acertei as ${r.diferentes} gravações sem precisar aprender nada novo. Guardei os exemplos.</p>`],
      'ainda nao': ['Ainda não aprendi', `<p>Treinei, mas no teste só acertei ${t?.acertou} de ${t?.de} gravações. Prefiro não arriscar. Traga gravações mais limpas, de perto e de noites diferentes.</p>${repetida}`],
    };
    const aviso = perdidas.length ? `<p class="alerta">Este canto é parecido demais com o de ${perdidas.map(app.nomeCurto).join(' e ')}, e não consigo mais separar os dois. Traga mais gravações, ou apague a que estiver errada em Ajustes, “O que eu ensinei”.</p>` : '';
    folha(`<h2>${caras[r.estado][0]}</h2>${caras[r.estado][1]}${aviso}<button class="cheio" data-fechar>Fechar</button><button class="quieto" data-aula="${limpo(r.sci)}">Ensinar com mais um som</button>`);
  }

  /* ------------------------------------------------------- o que já foi ensinado */

  async function resumo() {
    const [l, e] = await Promise.all([cofre.licoes(), cofre.ensinadas()]).catch(() => [[], []]), m = new Map(); for (const x of l) m.set(x.sci, (m.get(x.sci) || 0) + 1);
    return [...m].map(([sci, n]) => { const q = e.find(x => x.sci === sci); return { sci, n, estado: q?.estado || 'falta', teste: q?.teste }; }).sort((a, b) => a.sci.localeCompare(b.sci));
  }
  const fraseDe = r => `${plural(r.n, 'gravação', 'gravações')}. ${{ sabe: `Já reconhece: acertou ${r.teste?.acertou} de ${r.teste?.de} no teste.`, sabia: 'O app já reconhecia.', 'ainda nao': 'Ainda não aprendeu: precisa de mais gravações.', falta: `O app aprende a partir de ${PRECISA} diferentes.` }[r.estado]}`;
  async function mostrarEnsinadas() {
    const l = await resumo();
    folha(`<h2>O que eu ensinei</h2>${l.length ? `<ul class="lista">${l.map(r => `<li class="ensinada"><span><span class="nome">${app.nomeCurto(r.sci)}</span><span class="sub">${fraseDe(r)}</span></span><button class="quieto perigo" data-esquecer="${limpo(r.sci)}">Apagar</button></li>`).join('')}</ul>
      <p class="suave">Por enquanto, isto só vale neste aparelho. Para chegar a todos que usam o app, baixe o arquivo, passe para o computador e peça ao Claude Code para juntar.</p><button class="cheio" data-passar>Baixar o que ensinei</button>` : '<p>Ainda nada. Abra a página de uma espécie “em teste” e toque em “Ensinar este canto”.</p>'}<button class="quieto" data-fechar style="justify-self:start">Fechar</button>`);
  }
  async function frase(sci) { const r = (await resumo()).find(x => x.sci === sci); return r ? fraseDe(r) : ''; }

  async function toque(d, b) {                                               // os botões da folha
    if (d.aula) { const s = som; abrir(d.aula, s); }
    if (d.origem === 'minha') { aula.origem = 'minha'; comecarAula(); } if (d.origem === 'autorizada') { aula.origem = 'autorizada'; credito(); } if (d.origem === 'falta') semAutorizacao();
    if ('convite' in d) convidar(); if ('soConferir' in d) app.soConferir(aula.sci);
    if ('credito' in d) { const t = $('autor').value.trim(); if (!t) { recado('Escreva o nome de quem gravou.'); return $('autor').focus(); } aula.credito = t; comecarAula(); }
    if ('aulaOuvir' in d) app.ouvirPara({ ...aula }); if ('aulaArquivo' in d) app.arquivoPara({ ...aula });
    if ('certeza' in d) aprender('pessoa');
    if (d.esquecer) { if (!b.dataset.sim) { b.dataset.sim = 1; b.textContent = 'Apagar mesmo'; return; } for (const l of (await cofre.licoes()).filter(l => l.sci === d.esquecer)) await cofre.apagarLicao(l.id); await cofre.esquecer(d.esquecer); await refazer(); await app.atualizar(); mostrarEnsinadas(); }
    if ('passar' in d) app.baixar(new Blob([pacote(await cofre.licoes())], { type: 'application/json' }), `coaxo-ensinei-${new Date().toISOString().slice(0, 10)}.json`);
  }
  return { abrir, toque, frase, mostrarEnsinadas, podeEnsinar: sci => !jaSabeBem(sci), receber: (a, s) => { aula = a; processar(s); } };
}
