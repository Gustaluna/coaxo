// The model is open when the body has data-pronto, the mark of the current app. E8 puts it.

let ready: Promise<void> | undefined;

/** Resolves once the model is open. Only in the browser. */
export function whenModelReady(): Promise<void> {
  ready ??= new Promise((done) => {
    if (document.body.dataset.pronto) {
      done();
      return;
    }
    const observer = new MutationObserver(() => {
      if (document.body.dataset.pronto) {
        observer.disconnect();
        done();
      }
    });
    observer.observe(document.body, { attributeFilter: ['data-pronto'] });
  });
  return ready;
}
