// Ensina uma espécie com poucas gravações, no próprio celular. É a versão simples da conta de treino/ensinar.py.
// O "ouvido" do app resume 3 segundos de som em 1.280 números. Tirando a média dos sons comuns e deixando todos os
// resumos com o mesmo comprimento, o que sobra é o "jeito" do som, sem o volume. Aí procuramos a direção que melhor
// separa a espécie nova de barulhos e de cantos de outros anuros (análise discriminante linear, com freio).
export const D = 1280;
const FREIO = 1, ALARME = 1 / 1000, SOLTOS = 5, CORTE_APP = 0.2, TIPICO = 0.85;      // no corte a nota vira 0,20; num canto típico, uns 0,85
const logito = p => Math.log(p / (1 - p)), ponto = (a, b, i = 0) => { let s = 0; for (let k = 0; k < D; k++) s += a[k] * b[i + k]; return s; };
const mediana = l => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
export const quantil = (l, q) => { const o = Float64Array.from(l).sort(), p = (o.length - 1) * q, i = Math.floor(p); return o[i] + ((o[i + 1] ?? o[i]) - o[i]) * (p - i); };
// a nota de uma gravação é a segunda melhor janela: um segundo solto não basta
export const segunda = l => { const o = [...l].sort((a, b) => b - a); return o[Math.min(1, o.length - 1)]; };

// tira a média e deixa cada linha com comprimento 1
export function normalizar(x, media) {
  const u = new Float32Array(x.length);
  for (let i = 0; i < x.length; i += D) { let q = 0; for (let k = 0; k < D; k++) { const v = x[i + k] - media[k]; u[i + k] = v; q += v * v; } q = Math.sqrt(q) || 1; for (let k = 0; k < D; k++) u[i + k] /= q; }
  return u;
}

// O contraste visto de um jeito só: a média dele e como os números variam juntos. Resolve (variação + freio) · w = alvo aos poucos (gradiente conjugado).
function preparar(c, linhas) {
  const n = linhas.length, media = new Float64Array(D); let traco = 0;
  for (const i of linhas) for (let k = 0, p = i * D; k < D; k++, p++) { media[k] += c[p]; traco += c[p] * c[p]; }
  for (let k = 0; k < D; k++) media[k] /= n; const mm = media.reduce((s, v) => s + v * v, 0), lam = FREIO * (traco / n - mm) / D;
  const vezes = v => { const s = new Float64Array(D), mv = media.reduce((q, m, k) => q + m * v[k], 0); for (const i of linhas) { const t = ponto(v, c, i * D) / n; for (let k = 0, p = i * D; k < D; k++, p++) s[k] += t * c[p]; } for (let k = 0; k < D; k++) s[k] += lam * v[k] - media[k] * mv; return s; };
  return { media, resolver(alvo) {
    const w = new Float64Array(D), r = Float64Array.from(alvo), d = Float64Array.from(r); let rr = ponto(r, r); const fim = rr * 1e-8;
    for (let volta = 0; volta < 80 && rr > fim; volta++) { const q = vezes(d), a = rr / ponto(d, q); for (let k = 0; k < D; k++) { w[k] += a * d[k]; r[k] -= a * q[k]; } const novo = ponto(r, r), b = novo / rr; rr = novo; for (let k = 0; k < D; k++) d[k] = r[k] + b * d[k]; }
    return w;
  } };
}
// nota 0 = som comum; nota 1 = o centro da espécie
function modelo(base, centro) { const alvo = centro.map((v, k) => v - base.media[k]), w = base.resolver(alvo), e = ponto(w, alvo) || 1; for (let k = 0; k < D; k++) w[k] /= e; return { w, vies: -ponto(w, base.media) }; }
const nota = (m, x, i) => ponto(m.w, x, i * D) + m.vies;

// licoes: [linhas de uma gravação]; contra: linhas do que não é a espécie, todas já normalizadas; blocos: de que gravação é cada linha de contra
export function ensinar(licoes, contra, blocos, { avisar = () => {} } = {}) {
  const N = contra.length / D, L = licoes.length, passos = L + 6, todos = [...Array(N).keys()]; let feito = 0; const andou = () => avisar(++feito / passos);
  const centros = licoes.map(x => { const m = new Float64Array(D), n = x.length / D; for (let i = 0; i < x.length; i += D) for (let k = 0; k < D; k++) m[k] += x[i + k] / n; return m; });
  const centro = fora => { const m = new Float64Array(D); let n = 0; centros.forEach((c, l) => { if (l !== fora) { n++; for (let k = 0; k < D; k++) m[k] += c[k]; } }); return m.map(v => v / n); };
  const base = preparar(contra, todos), final = modelo(base, centro()); andou();
  // cada gravação é julgada por um modelo que não a ouviu; cada contraexemplo também
  const provas = licoes.map((x, l) => { const m = modelo(base, centro(l)), s = segunda([...Array(x.length / D).keys()].map(i => nota(m, x, i))); andou(); return s; }), nao = new Float64Array(N);
  for (let k = 0; k < 5; k++) { const m = modelo(preparar(contra, todos.filter(j => blocos[j] % 5 !== k)), centro()); for (const j of todos) if (blocos[j] % 5 === k) nao[j] = nota(m, contra, j); andou(); }
  // o corte: dos contraexemplos, passam no máximo 5 (ou 1 em cada 1.000, se forem muitos); e nunca abaixo de 60% da nota de uma gravação típica
  const alto = mediana(provas), corte = Math.max(quantil(nao, 1 - Math.max(ALARME, SOLTOS / N)), 0.6 * alto), escala = Math.min(40, (logito(TIPICO) - logito(CORTE_APP)) / Math.max(alto - corte, 0.08));
  return { pesos: Float32Array.from(final.w, v => v * escala), vies: (final.vies - corte) * escala + logito(CORTE_APP), certas: provas.map(s => s >= corte), falsos: nao.reduce((s, v) => s + (v >= corte), 0), contra: N };
}
