/**
 * The classes of the stage of a model: "pronto" with the scene drawn, "parado" with the still
 * pictures of a device without 3D.
 */
export function stageClasses(from: Element, mark: string): DOMTokenList | undefined {
  return from.closest('main > section')?.querySelector(`[data-palco="${mark}"]`)?.classList;
}

/**
 * True once the model loaded, or gave up. grupos.js only wires the buttons that use a model after
 * that, so before it they do nothing.
 */
export function stageSettled(from: Element, mark: string): boolean {
  const classes = stageClasses(from, mark);
  return Boolean(classes?.contains('pronto') || classes?.contains('parado'));
}
