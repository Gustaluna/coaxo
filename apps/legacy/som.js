// Tudo o que mexe com som: microfone, arquivos, conversão e gravação em WAV.
export const TAXA = 32000;   // o modelo ouve em 32 mil amostras por segundo
export const JANELA = 3;     // e em pedaços de 3 segundos

// Escuta o microfone (ou toca um exemplo) e guarda tudo o que passou.
export class Escuta {
  constructor(aoChegar) { this.aoChegar = aoChegar; this.blocos = []; this.amostras = 0; }

  async abrir(exemplo = null) {
    let fluxo = null;
    if (!exemplo) {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('sem microfone', 'NotFoundError');
      // os "melhoramentos" do celular para voz apagam o canto dos sapos, por isso ficam desligados
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    }
    const saiu = () => { if (!this.fechada) return; fluxo?.getTracks().forEach(t => t.stop()); this.ctx?.close().catch(() => {}); throw new DOMException('cancelado', 'AbortError'); };
    saiu();                                   // a pessoa desistiu enquanto a permissão estava aberta
    try { this.ctx = new AudioContext({ sampleRate: TAXA }); this.entrada = fluxo && this.ctx.createMediaStreamSource(fluxo); }
    catch { this.ctx?.close(); this.ctx = new AudioContext(); this.entrada = fluxo && this.ctx.createMediaStreamSource(fluxo); }
    this.taxa = this.ctx.sampleRate; this.fluxo = fluxo;
    this.anel = new Float32Array(Math.round(JANELA * this.taxa)); this.pos = 0;
    await this.ctx.audioWorklet.addModule(new URL('captura.worklet.js', import.meta.url)); saiu();
    const no = new AudioWorkletNode(this.ctx, 'captura'), mudo = new GainNode(this.ctx, { gain: 0 });
    no.port.onmessage = ({ data }) => this.receber(data);
    no.connect(mudo).connect(this.ctx.destination);
    if (exemplo) {
      this.entrada = new AudioBufferSourceNode(this.ctx, { buffer: exemplo });
      this.entrada.connect(this.ctx.destination); this.entrada.onended = () => this.aoAcabar?.(); this.entrada.start();
    }
    this.entrada.connect(no); this.no = no;
    fluxo?.getAudioTracks().forEach(t => { t.onended = () => this.aoAcabar?.(true); });    // outro app tomou o microfone
    await this.acordar(); saiu();
  }

  // o celular pode pausar o som quando a tela apaga ou chega uma ligação
  async acordar() { if (this.ctx && !this.fechada && this.ctx.state !== 'running') await this.ctx.resume().catch(() => {}); }

  receber(bloco) {
    if (this.fechada) return;
    const n = this.anel.length;
    for (let i = 0; i < bloco.length; i++) this.anel[(this.pos + i) % n] = bloco[i];
    this.pos = (this.pos + bloco.length) % n; this.amostras += bloco.length;
    this.blocos.push(para16bits(bloco)); this.aoChegar(bloco);
  }

  get segundos() { return this.taxa ? this.amostras / this.taxa : 0; }

  // os últimos 3 segundos, do mais antigo para o mais novo
  ultimaJanela() {
    const s = new Float32Array(this.anel.length);
    s.set(this.anel.subarray(this.pos)); s.set(this.anel.subarray(0, this.pos), this.anel.length - this.pos);
    return s;
  }

  fechar() {
    this.fechada = true; if (this.entrada?.stop) { this.entrada.onended = null; try { this.entrada.stop(); } catch {} }
    this.fluxo?.getTracks().forEach(t => t.stop()); this.ctx?.close().catch(() => {});
    return juntar(this.blocos);
  }
}

export function para16bits(x) {
  const s = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) s[i] = Math.max(-1, Math.min(1, x[i])) * 32767;
  return s;
}

function juntar(blocos) {
  const s = new Int16Array(blocos.reduce((a, b) => a + b.length, 0)); let p = 0;
  for (const b of blocos) { s.set(b, p); p += b.length; }
  return s;
}

// Volume de 0 a 1, para o papo do sapo encher
export function volume(bloco) {
  let s = 0; for (const v of bloco) s += v * v;
  return Math.max(0, Math.min(1, (20 * Math.log10(Math.sqrt(s / bloco.length) + 1e-6) + 58) / 42));
}

// Converte um trecho para 32 kHz quando o aparelho não grava nessa taxa
export async function para32k(x, taxa) {
  if (taxa === TAXA) return x;
  const off = new OfflineAudioContext(1, Math.round(x.length * TAXA / taxa), TAXA), b = off.createBuffer(1, x.length, taxa);
  b.copyToChannel(x, 0); const f = off.createBufferSource(); f.buffer = b; f.connect(off.destination); f.start();
  return (await off.startRendering()).getChannelData(0);
}

// Um som comprido visto de 3 em 3 segundos, sem converter tudo de uma vez (som: números de 16 bits ou de -1 a 1)
export function emJanelas(som, taxa) {
  const n = JANELA * taxa, escala = som instanceof Int16Array ? 1 / 32768 : 1;
  return { segundos: som.length / taxa, pegar(t) { const i = Math.round(t * taxa), x = new Float32Array(n); for (let k = 0; k < n && i + k < som.length; k++) x[k] = som[i + k] * escala; return para32k(x, taxa); } };
}

// Abre mp3, m4a, wav, ogg... e devolve um AudioBuffer já em 32 kHz
export async function abrirArquivo(dados) {
  return new OfflineAudioContext(1, 1, TAXA).decodeAudioData(dados);
}

// Quantos segundos tem o arquivo, sem abrir ele inteiro na memória (null quando o navegador não sabe dizer)
export function duracaoDe(arquivo) {
  return new Promise(ok => {
    const url = URL.createObjectURL(arquivo), a = new Audio(), fim = s => { clearTimeout(limite); a.removeAttribute('src'); URL.revokeObjectURL(url); ok(Number.isFinite(s) && s > 0 ? s : null); }, limite = setTimeout(() => fim(null), 4000);
    a.preload = 'metadata'; a.onloadedmetadata = () => fim(a.duration); a.onerror = () => fim(null); a.src = url;
  });
}

export function mono(buffer) {
  const n = buffer.numberOfChannels, s = new Float32Array(buffer.length);
  for (let c = 0; c < n; c++) { const x = buffer.getChannelData(c); for (let i = 0; i < s.length; i++) s[i] += x[i] / n; }
  return s;
}

export function fazerWav(som16, taxa) {
  const v = new DataView(new ArrayBuffer(44)), txt = (p, t) => [...t].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0))), n = som16.length * 2;
  txt(0, 'RIFF'); v.setUint32(4, 36 + n, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, taxa, true); v.setUint32(28, taxa * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n, true);
  return new Blob([v.buffer, som16], { type: 'audio/wav' });
}
