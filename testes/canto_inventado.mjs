// Um "anuro" que não existe: assobio que treme, subindo de 1,3 para 2,2 kHz. Serve para testar o ensino sem depender de gravação de ninguém.
// Cada número dá uma gravação diferente: outro bicho, outra distância, outra noite, outro aparelho.
import { writeFileSync } from 'node:fs';

function sorte(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function inventar(arquivo, numero, segundos = 14, taxa = 32000) {
  const r = sorte(numero * 7919 + 13), n = segundos * taxa, y = new Float32Array(n), entre = (a, b) => a + (b - a) * r();
  const tom = 1300 * entre(.88, 1.12), sobe = entre(.5, .8), treme = entre(17, 25), fundo = entre(.03, .06), nota = entre(.42, .62), pausa = entre(.35, .9), perto = entre(.1, .5), harm = entre(.08, .4), eco = entre(0, .6), atraso = Math.round(entre(.015, .11) * taxa);
  for (let ini = entre(.1, .5); ini < segundos - nota; ini += nota + pausa * entre(.8, 1.2)) for (let k = 0, i0 = Math.round(ini * taxa), fase = 0; k < nota * taxa; k++) { const u = k / taxa, p = u / nota; fase += 2 * Math.PI * tom * (1 + sobe * p + fundo * Math.sin(2 * Math.PI * treme * u)) / taxa; y[i0 + k] += (Math.sin(fase) + harm * Math.sin(2 * fase) + harm * .5 * Math.sin(3 * fase)) * Math.sin(Math.PI * p) ** .5 * perto; }
  for (let i = atraso; i < n; i++) y[i] += y[i - atraso] * eco * .6;
  const chiado = entre(.003, .05), cor = entre(.01, .95), grilos = [0, 1, 2].map(() => [entre(3300, 8500), entre(0, .035), entre(7, 60)]), ronco = [entre(60, 240), entre(0, .05)], corte = entre(.15, .95); let q = 0, s = 0;     // o fundo e o aparelho mudam de noite para noite
  for (let i = 0; i < n; i++) { q += cor * ((r() * 2 - 1) - q); let v = y[i] + q * chiado * 3 + ronco[1] * Math.sin(2 * Math.PI * ronco[0] * i / taxa); for (const [f, a, t] of grilos) v += Math.sin(2 * Math.PI * f * i / taxa) * Math.max(0, Math.sin(2 * Math.PI * t * i / taxa)) * a; s += corte * (v - s); y[i] = s; }
  const b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(taxa, 24); b.writeUInt32LE(taxa * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-1, Math.min(1, y[i])) * 32767 | 0, 44 + i * 2);
  writeFileSync(arquivo, b);
}
