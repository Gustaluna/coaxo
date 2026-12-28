// Desenha o som: o tempo anda da direita para a esquerda, os sons agudos ficam no alto.
const N = 1024, PASSO = 512, ATE_HZ = 8000;

// Tabela de cores: o silêncio é a cor da mata, e o som se acende até o dourado
const PONTOS = [[0, 10, 26, 18], [.22, 18, 62, 43], [.5, 92, 122, 52], [.76, 227, 174, 76], [1, 255, 241, 200]];
const CORES = new Uint32Array(256).map((_, i) => {
  const v = i / 255, k = PONTOS.findIndex(p => p[0] >= v), b = PONTOS[Math.max(1, k)], a = PONTOS[Math.max(1, k) - 1], f = (v - a[0]) / (b[0] - a[0]);
  const [r, g, z] = [1, 2, 3].map(c => Math.round(a[c] + (b[c] - a[c]) * f));
  return (255 << 24 | z << 16 | g << 8 | r) >>> 0;
});

const HANN = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
const COS = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), SEN = COS.map((_, i) => Math.sin(2 * Math.PI * i / N));
const VOLTA = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) r |= (i >> b & 1) << (9 - b); return r; });
const re = new Float32Array(N), im = new Float32Array(N);

// Força (em dB) de cada faixa de frequência em N amostras (transformada de Fourier)
function forcas(x, ini, faixas, saida) {
  for (let i = 0; i < N; i++) { re[VOLTA[i]] = (x[ini + i] || 0) * HANN[i]; im[i] = 0; }
  for (let t = 2; t <= N; t *= 2) for (let i = 0, m = t / 2, s = N / t; i < N; i += t) for (let j = 0; j < m; j++) {
    const c = COS[j * s], d = SEN[j * s], a = i + j, b = a + m, r = re[b] * c + im[b] * d, q = im[b] * c - re[b] * d;
    re[b] = re[a] - r; im[b] = im[a] - q; re[a] += r; im[a] += q;
  }
  for (let k = 0; k < faixas; k++) saida[k] = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-9);
}

const faixasAte = taxa => Math.min(N / 2, Math.round(ATE_HZ / taxa * N));
const cor = (db, fundo) => CORES[Math.max(0, Math.min(255, (db - fundo - 7) * 14)) | 0];

export class Espectrograma {
  constructor(tela) { this.tela = tela; this.papel = document.createElement('canvas'); this.papel.width = 900; }

  comecar(taxa) {
    this.faixas = faixasAte(taxa); this.papel.height = this.faixas; this.p = this.papel.getContext('2d'); this.p.fillStyle = '#0a1a12'; this.p.fillRect(0, 0, 900, this.faixas);
    this.coluna = this.p.createImageData(1, this.faixas); this.pontos = new Uint32Array(this.coluna.data.buffer);
    this.db = new Float32Array(this.faixas); this.fundo = null; this.sobra = new Float32Array(N); this.x = 0; this.vistas = 0; this.ativo = true;
    const pintar = () => { if (this.ativo) { this.mostrar(); requestAnimationFrame(pintar); } }; requestAnimationFrame(pintar);
  }

  // recebe blocos de 1.024 amostras e faz duas colunas por bloco
  receber(bloco) {
    const x = new Float32Array(N + PASSO); x.set(this.sobra.subarray(PASSO)); x.set(bloco, PASSO); this.sobra = bloco;
    if (!this.fundo && x.reduce((n, v) => n + (Math.abs(v) < 1e-5), 0) > N / 2) return;   // o microfone ainda está acordando
    for (const ini of [0, PASSO]) {
      forcas(x, ini, this.faixas, this.db); this.fundo ??= this.db.slice(); const pressa = Math.max(1, 30 / ++this.vistas);
      for (let k = 0; k < this.faixas; k++) {
        const d = this.db[k] - this.fundo[k]; this.fundo[k] += d * Math.min(.5, pressa * (d < 0 ? .02 : .008));   // aprende o ruído de fundo do lugar
        this.pontos[this.faixas - 1 - k] = cor(this.db[k], this.fundo[k]);
      }
      this.p.putImageData(this.coluna, this.x, 0); this.x = (this.x + 1) % 900;
    }
  }

  mostrar() {
    const { tela, papel } = this, esc = devicePixelRatio || 1, L = Math.round(tela.clientWidth * esc), A = Math.round(tela.clientHeight * esc);
    if (!L) return; if (tela.width !== L || tela.height !== A) { tela.width = L; tela.height = A; }
    const c = tela.getContext('2d'), cols = Math.min(900, Math.round(L / esc)), ini = (this.x - cols + 900) % 900, a = Math.min(cols, 900 - ini), k = L / cols;
    c.drawImage(papel, ini, 0, a, this.faixas, 0, 0, a * k, A); if (a < cols) c.drawImage(papel, 0, 0, cols - a, this.faixas, a * k, 0, (cols - a) * k, A);
  }

  parar() { this.ativo = false; }
}

// Espectrograma parado de uma gravação inteira
export function desenharParado(tela, som16, taxa) {
  const faixas = faixasAte(taxa), cols = Math.max(1, Math.min(1400, Math.floor(som16.length / PASSO))), pulo = som16.length / cols, x = new Float32Array(N);
  const mapa = new Float32Array(cols * faixas), db = new Float32Array(faixas);
  for (let c = 0; c < cols; c++) { const i0 = Math.floor(c * pulo); for (let i = 0; i < N; i++) x[i] = (som16[i0 + i] || 0) / 32768; forcas(x, 0, faixas, db); mapa.set(db, c * faixas); }
  const pico = mapa.slice().sort()[Math.floor(mapa.length * .998)];
  tela.width = cols; tela.height = faixas; const ctx = tela.getContext('2d'), img = ctx.createImageData(cols, faixas), px = new Uint32Array(img.data.buffer), linha = new Float32Array(cols);
  for (let k = 0; k < faixas; k++) {
    for (let c = 0; c < cols; c++) linha[c] = mapa[c * faixas + k];
    const base = Math.max(linha.slice().sort()[Math.floor(cols * .3)] + 7, pico - 42), vai = 255 / Math.max(12, pico - base);      // do barulho de fundo do lugar até o som mais forte
    for (let c = 0; c < cols; c++) px[(faixas - 1 - k) * cols + c] = CORES[Math.max(0, Math.min(255, (linha[c] - base) * vai)) | 0];
  }
  ctx.putImageData(img, 0, 0);
}
