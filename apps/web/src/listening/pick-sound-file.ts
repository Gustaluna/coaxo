// The one file chooser for sounds: #arquivo, which HomeScreen keeps always mounted. Who picks
// says where the file goes, as the data-dito and data-aula marks of app.js.

import { analyzeFile } from './sound-file';

type Receive = (file: File) => void;

const analyze: Receive = (file) => {
  analyzeFile(file).catch((error: unknown) => console.error(error));
};

// Replaced at every pick, so a chooser given up never keeps its destination for the next one.
let destination = analyze;

/** Opens the chooser; the file goes to receive. Default: analyzeFile. Lasts until the next pick. */
export function pickSoundFile(receive: Receive = analyze): void {
  destination = receive;
  document.getElementById('arquivo')?.click();
}

/** Only #arquivo, in HomeScreen. */
export function receiveSoundFile(file: File): void {
  destination(file);
}
