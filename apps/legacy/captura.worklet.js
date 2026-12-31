// Roda dentro do sistema de áudio do navegador: junta o som em blocos de 1.024 amostras.
class Captura extends AudioWorkletProcessor {
  constructor() { super(); this.bloco = new Float32Array(1024); this.n = 0; }
  process([canais]) {
    if (canais.length) {
      const e = canais[0], d = canais[1];
      for (let i = 0; i < e.length; i++) {
        this.bloco[this.n++] = d ? (e[i] + d[i]) / 2 : e[i];
        if (this.n === 1024) { this.port.postMessage(this.bloco.slice()); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor('captura', Captura);
