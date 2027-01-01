// Texts copied letter by letter from grupos.js: what they say about the animals is the
// researcher's call. {key} is a source of dados/grupos.json. tests/groups compares them.

import type { CameraView, ViewerItem } from '@/viewer3d/Viewer3d';
import type { Group } from './group-of';

export const PAGE_TITLE = 'Sapo, rã ou perereca?';
export const TRIO_LABEL = 'Um sapo, uma rã e uma perereca em três dimensões';
export const STAGE_LABEL_END = ' em três dimensões';
export const EXTREMES_LABEL = 'O sapinho-pulga em cima de uma moeda e a rã-golias ao lado de uma';
export const LEAD =
  'Os três são <b>anuros</b>, os anfíbios que não têm rabo quando crescem. Sapo, rã e perereca são nomes do povo, não da ciência: dizem como o bicho é e onde ele vive, e não de quem ele é parente.';
export const RECOGNIZE_TITLE = 'Para reconhecer';
export const RECOGNIZE =
  'São regras do olho, com exceções{butantan}. Mais de um sinal junto é que ajuda a decidir.';
export const NAMES_TITLE = 'Os nomes enganam';
export const NAMES_POINTS = [
  'O <b>sapo-ferreiro</b> (<i>Boana faber</i>) é uma perereca. O macho faz na beira da lagoa uma panela de barro, e é nela que os girinos crescem{butantan}.',
  'O <b>sapinho-pulga</b> (<i>Brachycephalus pulex</i>) não é da família dos sapos: está mais perto das rãzinhas do chão da mata{portik}.',
  'A <b>rã-paradoxal</b> (<i>Pseudis</i>) vive na água e é da família das pererecas{manzano}.',
];
export const ORIGIN_TITLE = 'De onde eles vêm';
export const ORIGIN_INTRO =
  'Leia da esquerda, há 270 milhões de anos, para a direita, hoje. Cada linha termina numa família que vive no Brasil, com o nome que o povo dá a ela. Repare: sapos, rãs e pererecas estão misturados.';
export const TIMELINE: [when: string, what: string][] = [
  ['270 milhões', 'Os anuros e as salamandras se separam{hime}.'],
  [
    '250 milhões',
    'Vive em Madagascar o <i>Triadobatrachus</i>, o parente mais antigo dos sapos que se conhece. Ainda não era bom de pulo{ascarrunz}.',
  ],
  [
    '210 milhões',
    'Vive o último ancestral de todos os anuros de hoje. Dois estudos grandes, com genes diferentes, chegam perto dessa data{feng}{hime}. No Arizona há ossos do fim do Triássico de um parente bem próximo dele{stocker}.',
  ],
  [
    'Jurássico',
    'O <i>Prosalirus</i>, do Arizona, já tem a perna comprida e o quadril de quem pula{shubin}.',
  ],
  [
    '66 milhões',
    'A extinção que levou os grandes dinossauros. Três linhagens que sobraram se multiplicam ao mesmo tempo, e delas vêm uns 88% das espécies de hoje. Todas as famílias que vivem em árvore, como a das pererecas, aparecem daí para a frente{feng}.',
  ],
];
export const ORIGIN_NOTE =
  'A ordem das linhas segue as árvores feitas com genes de Feng e outros{feng} e de Portik e outros, com 5.242 espécies{portik}. O que nasceu na explosão de 66 milhões de anos veio tão junto que a ordem ali ainda se discute, e por isso as linhas saem do mesmo ponto.';
export const COUNT_TITLE = 'Quantos são';
export const COUNTS: [count: string, what: string][] = [
  ['8.085', 'anuros no mundo, 88% de todos os anfíbios{aweb}'],
  ['1.206', 'no Brasil, na lista de 2026{sbh}'],
];
export const COUNT_NOTE_START = 'A lista deste app vem de outra cópia da AmphibiaWeb e tem ';
export const COUNT_NOTE_WORLD = ' no mundo e ';
export const COUNT_NOTE_END = ' no Brasil: todo ano entram e saem nomes.';
export const EXTREMES_TITLE = 'O menor e o maior';
export const REPRODUCTION_TITLE = 'Do ovo ao adulto';
export const REPRODUCTION = [
  'Nem todo anuro põe ovos na água. Já foram descritos 71 jeitos diferentes de se reproduzir{nunes}, e só na Mata Atlântica há 27{haddad}.',
  'Umas põem os ovos numa espuma, que ajuda a proteger ovos e girinos dos predadores{castro}. No sapo-pipa, os ovos crescem dentro da pele das costas da fêmea; nas pererecas-marsupiais, numa dobra da pele das costas{butantan}.',
];
export const CALLS_TITLE = 'Por que cantam';
export const CALLS =
  'Quase sempre é o macho, chamando a fêmea e avisando os outros machos. Cada espécie tem o seu canto, e é por isso que dá para reconhecê-las de ouvido{kohler}.';
export const SONG_TYPES_BUTTON = 'Que tipos de canto existem?';
export const THREAT_TITLE = 'Eles precisam de ajuda';
export const THREAT_END =
  ' das espécies de anfíbios correm risco de extinção. Nenhum outro grupo de vertebrados está tão ameaçado{luedtke}.';
export const THREAT_CAUSES =
  'As causas principais são a perda das matas e dos brejos, uma doença causada por fungo e, cada vez mais, a mudança do clima{luedtke}.';
export const MYTHS_TITLE = 'Não é verdade';
export const MYTHS_NOTE =
  'Mesmo assim, olhe sem pegar. O veneno da pele pode arder nos olhos e na boca, e cachorro que morde sapo pode passar mal{butantan}.';
export const REFERENCES_TITLE = 'Referências';
export const GROUP_LEADS: Record<Group, string> = {
  sapo: 'Pele rugosa e mais seca, uma glândula de veneno atrás de cada olho, pulinhos curtos{butantan}. O nome vale primeiro para a família <i>Bufonidae</i>, a do cururu. Outros bichos do chão, de corpo largo, também o ganharam.',
  ra: 'Pele lisa e úmida, dedos de ponta fina, pulos longos, quase sempre perto da água{butantan}. No Brasil, a maior parte é da família <i>Leptodactylidae</i>, parente dos sapos e das pererecas. Da família das rãs da Europa, a <i>Ranidae</i>, só uma espécie é daqui.',
  perereca:
    'Corpo leve, olhos saltados e um disco na ponta de cada dedo, para subir em plantas e paredes{butantan}. Na conta deste app, é o grupo com mais espécies no Brasil.',
};
export type Story = { title: string; figure?: 'gland' | 'foam' | 'toeDisc'; paragraphs: string[] };
export const STORIES: Record<Group, Story[]> = {
  sapo: [
    {
      title: 'Por dentro da glândula',
      figure: 'gland',
      paragraphs: [
        'Desenho feito a partir do estudo da parotoide do sapo-cururu do Nordeste{jared}. Cada buraco do favo guarda uma glândula cheia de veneno e tem uma saída quase entupida. Quando a boca do predador aperta, a tampa cede.',
      ],
    },
    {
      title: 'Como ganharam o mundo',
      paragraphs: [
        'Uma linhagem de sapos da família <i>Bufonidae</i> foi juntando, aos poucos, as características de quem consegue ir longe, e aí se espalhou e se dividiu em centenas de espécies{vanbocxlaer}. Os pulos emendados devem ter ajudado: com eles, o sapo mantém a velocidade e vai mais longe{reilly}.',
      ],
    },
  ],
  ra: [
    {
      title: 'O ninho de espuma',
      figure: 'foam',
      paragraphs: [
        'Muitas rãs brasileiras, como a rã-cachorro (<i>Physalaemus cuvieri</i>) e a rã-pimenta-da-Caatinga (<i>Leptodactylus vastus</i>), põem os ovos numa espuma. Ela ajuda a proteger os ovos e os girinos dos predadores{castro}.',
      ],
    },
    {
      title: 'Na árvore da vida',
      paragraphs: [
        '“Rã” é o nome mais espalhado dos três. A rã-manteiga daqui (<i>Leptodactylus</i>) é mais parente do cururu e das pererecas do que das rãs da Europa: as duas linhagens se separaram há uns 125 a 130 milhões de anos{feng}.',
      ],
    },
  ],
  perereca: [
    {
      title: 'Como o disco gruda',
      figure: 'toeDisc',
      paragraphs: [
        'Não é uma ventosa. A sola do disco é um piso de células de seis lados, com uns 10 milésimos de milímetro cada, e entre elas correm canais com um muco quase tão ralo quanto a água{federle}. Cada célula ainda é coberta de pinos muito menores, de 0,3 milésimo de milímetro{scholz}.',
        'O muco escorre pelos canais, e a pele encosta de verdade na folha: boa parte da força vem desse atrito{federle}. Os cientistas ainda discutem quanto cada efeito ajuda{langowski}.',
      ],
    },
    {
      title: 'Na árvore da vida',
      paragraphs: [
        'Os anuros de árvore não são todos parentes próximos, e discos parecidos apareceram em famílias diferentes{langowski}. No dedo das pererecas há uma pecinha a mais, entre os dois últimos ossos. Na árvore dos anuros ela aparece de cinco a sete vezes, em ramos separados, mas a receita para fazê-la pode ser uma só, bem antiga{manzano}. Ver como ela se forma em girinos de duas linhagens distantes deu força a essa ideia{nakanishi}.',
      ],
    },
    {
      title: 'Um casaco contra a seca',
      paragraphs: [
        'As pererecas do gênero <i>Phyllomedusa</i> espalham pelo corpo, com as patas, uma gordura feita na própria pele, e depois ficam paradas, encolhidas{gomez06}. Numa delas, a <i>P. sauvagii</i>, a perda de água é só de 5 a 10% da dos outros anuros testados, parecida com a de um lagarto{shoemaker}.',
      ],
    },
  ],
};
/** The parts the page lights up on the model. The view is measured on the animal: snout to vent = 1. */
export type Part = { name: string; part: number; view: CameraView; text: string };
export const PARTS: Record<Group, Part[]> = {
  sapo: [
    {
      name: 'Glândulas',
      part: 4,
      view: { az: 1.12, el: 0.42, middle: [0.17, 0.31, 0.12], radius: 0.25 },
      text: 'Atrás de cada olho o sapo tem uma glândula grande, a <b>parotoide</b>. Por dentro ela lembra um favo de mel, com veneno em cada buraquinho. Ele não ataca nem injeta nada: o veneno só sai, num jato fino, quando um bicho morde ou aperta a glândula{jared}.',
    },
    {
      name: 'Pele',
      part: -1,
      view: { az: 2.35, el: 0.75, middle: [0, 0.26, -0.08], radius: 0.42 },
      text: 'É rugosa e mais seca que a das rãs e das pererecas{butantan}. Os calombos são da própria pele e não passam para ninguém: verruga de gente vem de um vírus{verruga}.',
    },
    {
      name: 'Pernas',
      part: 2,
      view: { az: 1.5, el: 0.3, middle: [0.28, 0.1, -0.14], radius: 0.46 },
      text: 'Curtas, de quem anda no chão. Quase toda rã foge com um pulo só, o mais longo que der. O sapo trocou distância por fôlego: dá muitos pulos curtos, um emendado no outro{reilly}.',
    },
  ],
  ra: [
    {
      name: 'Pernas',
      part: 2,
      view: { az: 1.5, el: 0.34, middle: [0.3, 0.13, -0.1], radius: 0.5 },
      text: 'Compridas e fortes. Entre os anuros, quem tem a perna mais comprida para o tamanho do corpo sai do chão com mais velocidade{moen}. As que vivem de cavar têm a perna curta e pulam pouco{gomes}.',
    },
    {
      name: 'Pés',
      part: 5,
      view: { az: 1.05, el: 0.85, middle: [0.5, 0.02, 0.0], radius: 0.27 },
      text: 'Os dedos terminam em ponta fina, sem disco{butantan}. As que passam a vida entre a água e a margem têm muita pele entre os dedos do pé e a perna musculosa, e nadam depressa{moen}.',
    },
    {
      name: 'Pele',
      part: -1,
      view: { az: 1.1, el: 0.48, middle: [0.08, 0.3, 0.02], radius: 0.42 },
      text: 'Lisa e úmida{butantan}. Todo anuro respira também pela pele e é por ela que bebe água, na parte de baixo da barriga{noticia}.',
    },
  ],
  perereca: [
    {
      name: 'Discos',
      part: 1,
      view: { az: 0.72, el: 0.72, middle: [0.29, 0.02, 0.3], radius: 0.25 },
      text: 'Cada dedo termina num disco que gruda até em vidro molhado. Numa perereca da Amazônia, a força para arrastar os discos chegou a 14 vezes o peso do bicho{langowski}. Como isso funciona está no desenho logo abaixo.',
    },
    {
      name: 'Olhos',
      part: 7,
      view: { az: 0.92, el: 0.22, middle: [0.11, 0.38, 0.3], radius: 0.21 },
      text: 'Grandes e saltados. Num estudo com 220 espécies de todas as famílias, as que escalam têm os maiores olhos para o tamanho do corpo; as que cavam, os menores{thomas}.',
    },
    {
      name: 'Pernas',
      part: 2,
      view: { az: 1.5, el: 0.34, middle: [0.28, 0.12, -0.08], radius: 0.48 },
      text: 'Finas e compridas. O nome vem do tupi <i>pere’reg</i>, “ir aos saltos”{butantan}.',
    },
  ],
};
export type Sign = {
  title: string;
  figure: 'fingertip' | 'jump' | 'skin';
  labels: [sapo: string, ra: string, perereca: string];
};
export const SIGNS: Sign[] = [
  {
    title: 'A ponta do dedo',
    figure: 'fingertip',
    labels: ['grossa, sem disco', 'fina, sem disco', 'com um disco que gruda'],
  },
  {
    title: 'O pulo',
    figure: 'jump',
    labels: ['muitos e curtos', 'um só, bem longo', 'salta e escala'],
  },
  { title: 'A pele', figure: 'skin', labels: ['rugosa e seca', 'lisa e úmida', 'lisa e úmida'] },
];
export const MYTHS: [claim: string, answer: string][] = [
  [
    '“Xixi de sapo cega.”',
    'Não cega. É quase só água, que ele guarda na bexiga como reserva e solta quando se assusta{butantan}.',
  ],
  [
    '“Pegar em sapo dá verruga.”',
    'Verruga de gente vem de um vírus, o HPV{verruga}. Sapo não tem nada com isso.',
  ],
  ['“A rã é a mulher do sapo.”', 'São bichos diferentes, e cada um tem macho e fêmea{noticia}.'],
];
/** The smallest and the largest, each drawn at its size beside a coin. */
export type Extreme = {
  button: string;
  items: ViewerItem[];
  turn: number;
  tilt: number;
  text: string;
};
export const EXTREMES: [Extreme, Extreme] = [
  {
    button: 'O menor',
    items: [{ name: 'sapo', mm: 7.1 }],
    turn: 0.25,
    tilt: 0.5,
    text: 'O menor vertebrado que se conhece mora na Bahia: o sapinho-pulga, <i>Brachycephalus pulex</i>. O macho tem em média 7,1 mm{bolanos}. Aqui, do tamanho dele, um sapo em cima de uma moeda de R$ 1.',
  },
  {
    button: 'O maior',
    items: [{ name: 'ra', mm: 340 }],
    turn: 0.2,
    tilt: 0.32,
    text: 'A rã-golias, <i>Conraua goliath</i>, dos rios da África Central, passa de 34 cm sem contar as pernas, e faz ninhos para os filhotes{schafer}. Aqui, do tamanho dela, uma rã ao lado da mesma moeda.',
  },
];
export const NAMES: Record<Group, string> = { sapo: 'Sapo', ra: 'Rã', perereca: 'Perereca' };
export const PLURALS: Record<Group, string> = { sapo: 'Sapos', ra: 'Rãs', perereca: 'Pererecas' };
export const MODEL_HINT =
  'Modelo genérico, que não é de uma espécie só. Toque numa parte para ver de perto.';
export const WHOLE_BUTTON = 'Inteiro';
export const FAMILIES_TITLE = 'As famílias';
export const FAMILIES_START = 'No Brasil, ';
export const FAMILIES_MIDDLE = ' espécies levam aqui o nome de ';
export const FAMILIES_END = ' ou parecido';
export const FAMILIES_ALSO: Record<Group, string> = {
  sapo: ' (sapinho, sapo aquático)',
  ra: ' (rãzinha, rã-d’água)',
  perereca: ' (perereca-de-vidro, perereca-marsupial)',
};
export const FAMILIES_NOTE =
  'Contas da lista do app, feita com a AmphibiaWeb. O nome popular de cada família foi escolhido para este app: em outros lugares do país, pode mudar.';
export const HEAR: Record<Group, string> = {
  sapo: 'um sapo',
  ra: 'uma rã',
  perereca: 'uma perereca',
};
/** A common species of Brazil, whose song stands for the group. */
export const EXAMPLE_SPECIES: Record<Group, string> = {
  sapo: 'Rhinella diptycha',
  ra: 'Leptodactylus fuscus',
  perereca: 'Boana albomarginata',
};
