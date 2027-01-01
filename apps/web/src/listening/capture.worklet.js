// captura.worklet.js of the current app. It runs inside the audio system of the browser and joins
// the sound in blocks of 1,024 samples. Plain JavaScript with no imports: it is published as it is,
// without the packages of the page.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(1024);
    this.n = 0;
  }

  process([channels]) {
    if (channels.length) {
      const left = channels[0];
      const right = channels[1];
      for (let i = 0; i < left.length; i++) {
        this.block[this.n++] = right ? (left[i] + right[i]) / 2 : left[i];
        if (this.n === 1024) {
          this.port.postMessage(this.block.slice());
          this.n = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor('captura', Capture);
