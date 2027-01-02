// Whether a session of listening is open. Small and without imports, so that any screen may ask.

let listening = false;

export function isListening(): boolean {
  return listening;
}

/** Only listening/session.ts. */
export function setListening(value: boolean): void {
  listening = value;
}
