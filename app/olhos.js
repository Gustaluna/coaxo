// Os olhos no escuro: enquanto uma espécie não foi encontrada, só o que se vê dela é isto. A cor da íris e a forma da pupila mudam com o grupo.
const CORES = ['#d9a441', '#c98236', '#b99a4c', '#d2b25c', '#a9a55c', '#c56f3b'];
const conta = t => { let h = 7; for (const c of t) h = h * 31 + c.charCodeAt(0) >>> 0; return h; };
const EM_PE = /^(Phyllomedus|Phasmahyla|Phrynomedusa|Pithecopus|Agalychnis|Callimedusa|Cruziohyla|Hylomantis|Phasmahyla|Pelobates|Scaphiopus|Spea|Megophrys|Xenophrys|Leptobrach|Alytes|Ascaphus|Rhinophrynus|Hemisus|Kassina|Afrixalus|Phlyctimantis|Leptopelis|Heleioporus|Neobatrachus|Mixophyes)/, REDONDA = /^(Pipa|Xenopus|Hymenochirus|Pseudhymenochirus|Elachistocleis|Chiasmocleis|Dermatonotus|Gastrophryne|Hypopachus|Ctenophryne|Myersiella|Stereocyclops)/, DE_PONTA = /^(Bombina|Barbourula)/;
const pupila = (sci, x) => EM_PE.test(sci) ? `<ellipse cx="${x}" cy="50" rx="3.2" ry="10"/>` : REDONDA.test(sci) ? `<circle cx="${x}" cy="50" r="6.5"/>` : DE_PONTA.test(sci) ? `<path d="M${x - 8} 45h16l-8 12z"/>` : `<ellipse cx="${x}" cy="50" rx="9.5" ry="4"/>`;
// grupo: 'Perereca' (olhos grandes, afastados), 'Sapo' ou 'Rã'
export function olhos(sci = '', grupo = '') {
  const cor = /^(Agalychnis|Duellmanohyla)/.test(sci) ? '#c0452f' : CORES[conta(sci.split(' ')[0]) % CORES.length], [d, r] = { Perereca: [23, 14], Sapo: [18, 12] }[grupo] || [20, 12.5];
  return `<svg class="olhos" viewBox="0 0 100 100" aria-hidden="true"><g class="acesos"><g fill="${cor}"><circle cx="${50 - d}" cy="50" r="${r}"/><circle cx="${50 + d}" cy="50" r="${r}"/></g><g fill="#050c08">${pupila(sci, 50 - d)}${pupila(sci, 50 + d)}</g><g fill="#fffbe9"><circle cx="${45.5 - d}" cy="44.5" r="2"/><circle cx="${45.5 + d}" cy="44.5" r="2"/></g></g></svg>`;
}
