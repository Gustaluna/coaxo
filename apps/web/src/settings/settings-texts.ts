// The texts of "Ajustes", copied letter by letter from folhaAjustes() in app.js.

import type { Preferences } from '@/preferences/preferences';

export const SENSITIVITIES: [Preferences['sensibilidade'], string][] = [
  ['baixa', 'Baixa'],
  ['normal', 'Normal'],
  ['alta', 'Alta'],
];

export const SENSITIVITY_HELP =
  'Alta acha mais espécies e erra mais. Baixa só mostra o que é bem claro.';

export const IN_TESTING_OPTION = 'Mostrar espécies em teste, que o app conhece por poucas amostras';

export const RED_LIGHT_OPTION = 'Luz vermelha, para os seus olhos não perderem o costume do escuro';

export const PERCENTAGE_PARAGRAPHS = [
  'A porcentagem diz quanto confiar. Ela foi medida em gravações e fotos que o app nunca tinha visto: das vezes em que ele disse 90%, acertou perto de 9 em cada 10.',
  '<b>Muito provável</b>: 90% ou mais. <b>Provável</b>: de 70% a 89%. <b>Talvez</b>: de 40% a 69%. <b>Pouco provável</b>: menos de 40%.',
];

export const PERCENTAGE_WARNING =
  'Mesmo com 95%, um em cada vinte sai errado. Compare com o canto e com as fotos da espécie.';

export const SOURCES_TEXT =
  'O reconhecimento usa os modelos abertos BirdNET+ V3.0 e BirdNET Geomodel V4.1, do Cornell Lab of Ornithology e da TU Chemnitz (Apache 2.0), adaptados para anuros. A identificação por foto parte da rede aberta TinyViT, da Microsoft (MIT), treinada aqui com fotos abertas do iNaturalist. O Coaxo é um projeto independente. Nomes, países e situação vêm da AmphibiaWeb. Fotos e cantos de referência são de pessoas do iNaturalist e do Xeno-canto e de artigos científicos, com o crédito em cada um. Cada página de espécie lista as próprias fontes. O treino feito aqui usou gravações abertas do iNaturalist, do Xeno-canto e do AnuraSet.';

export const FREE_APP_TEXT =
  'O Coaxo é livre, de graça e sem anúncios. O resultado é um palpite: confirme antes de usar em pesquisa.';
