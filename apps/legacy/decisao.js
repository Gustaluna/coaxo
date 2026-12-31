// Regras que transformam as notas do modelo em "ouvi esta espécie".
// O modelo dá, a cada segundo, uma nota de 0 a 1 para cada espécie.
// A ideia que manda aqui: na dúvida, dizer que é dúvida. Os números para mexer são estes:
export const REGRAS = {
  memoria: 5,        // quantas escutas recentes entram na conta
  esquecer: 4,       // segundos sem ouvir até deixar de "cantar agora"
  // situação da espécie no lugar: nota mínima, em quantas escutas precisa aparecer e nota que vale sozinha
  lugar: {
    esperada: { corte: 0.20, apoio: 2, certo: 0.90 },
    rara:     { corte: 0.45, apoio: 2, certo: 0.95 },
    longe:    { corte: 0.80, apoio: 3, certo: 2 },     // vive no país, mas não por aqui
    fora:     { corte: 0.95, apoio: 4, certo: 2 },     // sem registro no país
    semLugar: { corte: 0.75, apoio: 3, certo: 2 },     // a pessoa não disse onde está: pode ser qualquer anuro do mundo
    semLugarNova: { corte: 0.90, apoio: 3, certo: 2 }, // e quase tudo o que o app sabe da espécie veio do treino do Coaxo, com poucas gravações
  },
  sensibilidade: { baixa: 1.3, normal: 1, alta: 0.7 },
  poucasAmostras: 10,  // abaixo disto, a espécie aparece como "em teste"
  temAnuro: 0.5,       // nota da pergunta "tem algum anuro cantando?", que não depende de saber qual
  semAnuro: 0.3,       // abaixo disto não deve haver anuro, e as notas das espécies não contam (algumas têm o próprio limite: "portao", em modelo/extra.json)...
  certa: 0.8,          // ...a não ser as que chegam aqui: destas o modelo quase não tem dúvida
  clarissima: 0.9,     // uma espécie rara no lugar precisa disto para vencer a de canto quase igual que é esperada ali
  candidata: 0.02,     // nota mínima para uma espécie aparecer em "pode ser"
  rival: 0.6,          // duas espécies parecidas: a mais fraca vira "também pode ser"
  tetoUma: 0.49,       // espécie aprendida com uma gravação só, que não deu para testar: a nota não passa disto, e o app só diz "talvez"
};

export function regraDoLugar(situacao, sensibilidade = 'normal') {
  const r = REGRAS.lugar[situacao] || REGRAS.lugar.semLugar;
  return { ...r, corte: Math.min(0.97, r.corte * REGRAS.sensibilidade[sensibilidade]) };
}

// Quanto confiar num achado. "Muito provável" só com nota alta, canto repetido, espécie bem treinada,
// esperada no lugar e sem outra parecida disputando.
export function certeza(a) {
  const pode3 = a.treinada && a.situacao === 'esperada' && a.vezes >= 3 && !a.rivais?.length;
  if (a.melhor >= 0.75 && pode3) return { grau: 3, texto: 'muito provável' };
  if (a.melhor >= (a.situacao === 'semLugar' ? 0.9 : 0.5) && !['longe', 'fora'].includes(a.situacao)) return { grau: 2, texto: 'provável' };
  return { grau: 1, texto: 'talvez' };
}

export class Decisor {
  // situacoes: uma palavra por espécie (esperada, rara, longe, fora) ou null quando não há lugar
  constructor({ total, situacoes = null, sensibilidade = 'normal', ignorar = () => false, treinada = () => true, nova = () => false, parecidas = {}, gemeas = {}, iguais = {} }) {
    Object.assign(this, { total, situacoes, ignorar, treinada, parecidas, gemeas, iguais });      // gemeas: cantos que nem o treino separou; iguais: cantos que soam quase iguais, de qualquer parte do mundo
    this.regras = Array.from({ length: total }, (_, i) => regraDoLugar(situacoes ? situacoes[i] : nova(i) ? 'semLugarNova' : 'semLugar', sensibilidade));
    this.recentes = [];                          // últimas listas de notas
    this.achados = new Map();                    // espécie -> o que já ouvimos dela
    this.maximos = new Float32Array(total);      // a maior nota de cada espécie na gravação inteira
    this.duvida = null; this.suspeitas = new Map(); this.escutasComAnuro = 0; this.claras = []; this.barulho = []; this.barulhos = [];
  }

  // t: segundo em que a janela de 3 s terminou; ruidos: notas de voz, música, chuva...; anuro: a nota de "tem algum anuro?"
  ouvir(t, notas, ruidos = [], anuro = 1) {
    this.recentes.push(notas); if (this.recentes.length > REGRAS.memoria) this.recentes.shift();
    this.barulho.push(ruidos); if (this.barulho.length > REGRAS.memoria) this.barulho.shift();
    ruidos.forEach((r, k) => { if (r >= 0.5) this.barulhos[k] = (this.barulhos[k] || 0) + 1; }); this.escutas = (this.escutas || 0) + 1;
    const novas = [];
    for (let i = 0; i < this.total; i++) {
      if (notas[i] > this.maximos[i]) this.maximos[i] = notas[i];
      const r = this.regras[i]; let achado = this.achados.get(i);
      if (notas[i] < r.corte * 0.6 && !achado) continue;      // quase sempre é aqui que para
      if (this.ignorar(i)) continue;

      // média que dá mais peso às notas altas
      let soma = 0, apoio = 0;
      for (const x of this.recentes) { soma += Math.exp(5 * x[i]); if (x[i] >= r.corte * 0.6) apoio++; }
      const nota = Math.log(soma / this.recentes.length) / 5;
      const ouviu = nota >= r.corte && (apoio >= r.apoio || notas[i] >= r.certo);

      if (ouviu && !achado) {
        achado = { i, melhor: 0, vezes: 0, ultima: t, momentos: [], situacao: this.situacoes ? this.situacoes[i] : 'semLugar', treinada: this.treinada(i) };
        this.achados.set(i, achado); novas.push(i);
      }
      if (!achado) continue;
      achado.melhor = Math.max(achado.melhor, nota);
      if (notas[i] >= r.corte * 0.6) achado.vezes += 1;
      if (notas[i] >= r.corte) {
        achado.ultima = t;
        const inicio = Math.max(0, t - 3), ultimo = achado.momentos.at(-1);
        if (ultimo && inicio <= ultimo[1] + 1) ultimo[1] = t; else achado.momentos.push([inicio, t]);
      }
    }
    for (const a of this.achados.values()) a.cantando = t - a.ultima < REGRAS.esquecer;
    this.suspeitar(anuro >= REGRAS.temAnuro);
    return novas;
  }

  // Tem anuro cantando, mas nenhuma espécie chegou à nota mínima? Guarda as candidatas. duvida: null, ou as que podem ser (a lista pode vir vazia)
  suspeitar(clara) {
    this.claras.push(clara); if (this.claras.length > REGRAS.memoria) this.claras.shift();
    const somar = (soma, x) => { for (let i = 0; i < this.total; i++) if (x[i] >= REGRAS.candidata && !this.ignorar(i) && !['fora', 'longe'].includes(this.situacoes?.[i])) soma.set(i, (soma.get(i) || 0) + x[i]); return soma; };
    if (clara) { this.escutasComAnuro++; somar(this.suspeitas, this.recentes.at(-1)); }
    this.duvida = null; if ([...this.achados.values()].some(a => a.cantando) || this.claras.filter(Boolean).length < 2) return;
    this.duvida = maiores(this.recentes.reduce(somar, new Map()));
  }

  get temAnuro() { return this.escutasComAnuro >= 2; }
  // as três melhores candidatas da gravação inteira, para quando nada foi confirmado
  palpites() { return this.temAnuro ? maiores(this.suspeitas) : []; }
  barulhoGeral(nomes) { const k = this.barulhos.findIndex(n => n === Math.max(...this.barulhos.filter(Boolean))); return k >= 0 && this.barulhos[k] > this.escutas / 3 ? nomes[k] : null; }

  // o barulho que está atrapalhando agora, ou null
  atrapalha(nomes) {
    if (this.barulho.length < 3) return null;
    const media = nomes.map((_, k) => this.barulho.slice(-3).reduce((s, r) => s + (r[k] || 0), 0) / 3), k = media.indexOf(Math.max(...media));
    return media[k] >= 0.5 ? nomes[k] : null;
  }

  // Da mais certa para a menos certa. Entre duas de canto parecido, ouvidas ao mesmo tempo, fica a que vive neste lugar;
  // se as duas vivem, a bem mais forte. A outra vira "também pode ser". Sem lugar escolhido, qualquer anuro do mundo
  // poderia estar ali: das que soam ao mesmo tempo, fica só a mais forte.
  lista() {
    const l = this.doLugar([...this.achados.values()].map(a => ({ ...a, rivais: [] }))).sort((a, b) => b.melhor - a.melhor), fica = [], longe = a => ['esperada', 'rara', 'longe', 'fora'].indexOf(a.situacao);
    for (const a of l) {
      const k = fica.findIndex(b => juntas(a, b) && (!this.situacoes || (this.seParecem(a.i, b.i) && (longe(a) !== longe(b) || a.melhor < b.melhor * REGRAS.rival)))), b = fica[k];
      if (!b) fica.push(a); else if (longe(a) < longe(b)) { a.rivais = [b.i, ...b.rivais.filter(j => j !== a.i)]; fica[k] = a; } else b.rivais.push(a.i);
    }
    // uma parecida que ficou quase no mesmo nível também derruba a certeza, mesmo sem virar achado
    for (const a of fica) for (const j of this.vizinhas(a.i)) if (!this.achados.has(j) && this.maximos[j] >= a.melhor * REGRAS.rival && this.maximos[j] >= 0.2 && !a.rivais.includes(j) && !this.ignorar(j) && this.situacoes?.[j] !== 'fora') a.rivais.push(j);
    // gêmeas que vivem aqui: o app sempre avisa que pode ser a outra
    for (const a of fica) for (const j of this.gemeas[a.i] || []) if (!a.rivais.includes(j) && !fica.some(b => b.i === j) && !['fora', 'longe'].includes(this.situacoes?.[j])) a.rivais.push(j);
    return fica;
  }

  // Ouvi uma espécie que não é esperada aqui, e outra de canto quase igual é: deve ser a que vive aqui. O app diz esta, com pouca certeza, e avisa da outra
  doLugar(l) {
    if (!this.situacoes) return l;
    const daqui = new Map(l.filter(a => a.situacao === 'esperada').map(a => [a.i, a]));
    for (const a of l) {
      if (a.situacao === 'esperada' || (a.situacao === 'rara' && a.melhor >= REGRAS.clarissima)) continue;
      const irmas = [...new Set([...(this.gemeas[a.i] || []), ...(this.iguais[a.i] || [])])].filter(j => this.situacoes[j] === 'esperada' && !this.ignorar(j)); if (!irmas.length) continue;
      const j = irmas.reduce((x, y) => this.maximos[y] > this.maximos[x] ? y : x), b = daqui.get(j);
      if (!b) daqui.set(j, { ...a, i: j, situacao: 'esperada', treinada: this.treinada(j), melhor: Math.min(a.melhor, 0.49), rivais: [a.i] });
      else Object.assign(b, { rivais: [...b.rivais, a.i], vezes: Math.max(a.vezes, b.vezes), ultima: Math.max(a.ultima, b.ultima), cantando: a.cantando || b.cantando, momentos: unir([...a.momentos, ...b.momentos]) });
      a.outra = true;
    }
    return [...daqui.values(), ...l.filter(a => !a.outra && a.situacao !== 'esperada')];
  }

  vizinhas(i) { return this.parecidas[i] || []; }
  seParecem(a, b) { return this.vizinhas(a).includes(b) || this.vizinhas(b).includes(a); }
}

const maiores = soma => [...soma].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([i]) => i);

// trechos que se encostam viram um só
function unir(l) { const s = []; for (const [i, f] of l.map(m => [...m]).sort((a, b) => a[0] - b[0])) if (s.length && i <= s.at(-1)[1] + 1) s.at(-1)[1] = Math.max(s.at(-1)[1], f); else s.push([i, f]); return s; }

// cantaram nos mesmos momentos? (pelo menos metade do tempo da mais fraca)
function juntas(a, b) {
  let total = 0, comum = 0;
  for (const [i, f] of a.momentos) { total += f - i; for (const [j, g] of b.momentos) comum += Math.max(0, Math.min(f, g) - Math.max(i, j)); }
  return !total || comum / total >= 0.5;
}

// Alguém disse que a gravação é de tal espécie (o título de um vídeo, um amigo). Bate com o que o app ouviu?
// nota: a maior nota da espécie dita; achado: ela na lista de achados; melhorOutra: a outra espécie mais forte
export function conferirNome({ nota, achado, melhorOutra, treinada }) {
  if (achado && achado.melhor >= REGRAS.lugar.semLugar.corte && achado.situacao !== 'fora') return { bate: 'sim', texto: 'O app também ouviu esta espécie na gravação.' };
  if (achado) return { bate: 'talvez', texto: 'O app ouviu algo parecido, mas com pouca certeza.' };
  if (melhorOutra && melhorOutra.grau >= 2 && nota < 0.2) return { bate: 'nao', texto: 'O app ouviu outra espécie, e esta não.' };
  if (nota >= 0.1) return { bate: 'talvez', texto: 'Não dá para garantir: o canto apareceu fraco ou misturado.' };
  if (!treinada) return { bate: 'talvez', texto: 'O app conhece pouco o canto desta espécie. Compare de ouvido com uma gravação de referência.' };
  return { bate: 'nao', texto: 'O app não ouviu esta espécie nesta gravação.' };
}
