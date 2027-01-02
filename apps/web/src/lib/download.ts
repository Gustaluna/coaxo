// baixar() of app.js.

// The browser reads the address after the click returns: it is given back much later.
const KEPT_MS = 60_000;

/** Saves the file on the device under this name. */
export function download(file: Blob, name: string): void {
  const link = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(file),
    download: name,
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), KEPT_MS);
}
