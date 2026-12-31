// Avisa quando um pedaço da tela está para aparecer, para o que é pesado (fotos, listas compridas) entrar um pouco antes de a pessoa chegar lá.
// Cada tela do app rola por dentro. É preciso dizer ao navegador qual delas rola: sem isso a folga não vale nada, e tudo só começa a carregar depois de já estar à vista.
const vigias = new Map(), oQueFazer = new WeakMap();
export function quandoChegar(alvo, fazer, folga = 700) {
  const raiz = alvo.closest('.creditos, main > section, dialog'), chave = `${raiz?.id || ''} ${folga}`; let v = vigias.get(chave);
  if (!v || v.root !== raiz) vigias.set(chave, v = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { x.target.isConnected && oQueFazer.get(x.target)?.(x.target); oQueFazer.delete(x.target); v.unobserve(x.target); } }, { root: raiz, rootMargin: `${folga}px 0px` }));
  oQueFazer.set(alvo, fazer); v.observe(alvo);
}

// Parte um nome comprido em sílabas (hífen que só aparece se for preciso), para não ser cortado no meio de qualquer jeito numa coluna estreita
export const silabas = (t, desde = 13) => t.replace(/[a-zà-ú]{8,}/gi, p => p.length < desde ? p : p.replace(/([aeiouyà-ú])(?=(?:[bcdfgkpt][lr]|[cglnpstrhqw]h|[bcdfgjklmnpqrstvwxz])[aeiouyà-ú])/gi, (m, v, i) => i > 2 && i < p.length - 4 ? v + '\u00ad' : v));
