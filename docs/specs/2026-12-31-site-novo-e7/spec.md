# E7: Álbum e Registros, só para ver

**Situação:** validada, pronta para desenvolver depois da E5
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E5. Escrita sobre `feat/site-novo-e5`, commit `77570d7`, ainda em revisão: conferir os nomes ao começar. "Linhas" são de `apps/legacy/`, versão 10.2
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual" e "Dados guardados no navegador", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)
**Corre junto com:** a [E6](../2026-12-31-site-novo-e6/spec.md). A tabela de quem mexe em quê está lá, em "Onde a E6 e a E7 se encontram"

## Objetivo

Mostrar no app novo o que a pessoa já guardou: o álbum, cada figurinha, a lista de registros e cada registro, com som, desenho, fotos e certeza (F10). Acender as marcas do álbum no resto do app. E criar `src/storage/`, o único lugar que abre o banco, já com as funções de gravar que as próximas entregas usam.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`.

**A regra dos dados:** na troca, o app novo abre **o mesmo banco** do atual. Nesta entrega nenhuma tela grava, muda ou apaga nada nele. Qualquer dúvida que toque nisso para o trabalho e vai a Arthur.

## Fora do escopo

| Não entra | Fica para |
| --- | --- |
| Registrar, contar encontros sozinho, "Gravar o canto dele", registros só na memória (`soltas`) | E8 |
| Olhar fotos, "Ajustar o quadro", "É um anuro adulto, sim", "Juntar uma foto" | E9 |
| Colar, "Não era ela", "Eu já encontrei esta", "Anotar outro encontro", trocar a foto, comparar, baixar, apagar, exportar | E10 |
| O quadro "O nome dito" de um registro (`conferir`): esses registros nunca são guardados (`app.js` 249) | E11 |
| "Ensinar com esta gravação"; espécies ensinadas neste aparelho na lista do app | E12 |
| Importar | E7b |

Até a E12, uma espécie que **só** foi ensinada no aparelho não está na lista do app novo: no álbum ela aparece pelo nome científico, e o achado dela num registro não aparece. O dado continua no banco.

**Os botões que faltam aparecem,** no lugar e com o texto do atual, e dão o aviso provisório. "Apagar" não chega a "Toque de novo para apagar".

## Comportamento esperado

Os textos são os do código. Aqui ficam os estados que precisam ser cobertos.

### Registros (`registro.js` 36 a 44)

- Do mais novo para o mais velho, pela ordem em que foram guardados. Lidos do banco a cada entrada na tela.
- **Cara:** a primeira foto do registro; sem foto, o retrato do primeiro achado ou de `resumo`; sem nada, olhos.
- **Nome:** até três espécies e "e mais N"; "Foto sem nome certo" ou o texto de `parece`; "Anuro sem nome certo"; "Nenhum anuro reconhecido".
- **Linha de baixo:** data, duração, "com foto" ou "foto", e o lugar, o nome do arquivo ou "exemplo gravado na Guiana Francesa".
- **Vazio, ou banco que não abre:** "Suas gravações e fotos aparecem aqui, guardadas só neste aparelho."

### Um registro (`registro.js` 66 a 113)

| Caso | O que aparece |
| --- | --- |
| Não existe mais, ou tem duração e está sem som | "Este registro não está mais no aparelho." |
| Com som | título, data e lugar; desenho do som, com a agulha; "Tocar"/"Pausar" e o tempo; os achados, com chance, bolinha, rivais e até 12 momentos que tocam dali |
| Sem achado, com dúvida | as candidatas, com 30%, 15% e 10% (`chanceDaCandidata`) |
| Sem achado, com anuro; ou sem nada | os dois textos de `nenhum`, com o barulho e "Escolher o seu lugar também ajuda." quando cabe |
| Só foto | a foto em círculo e a lista, ou "Um girino", "Uma desova", "Não parece um anuro", "Anuro, mas qual?" |
| Foto e som | as duas partes; "A foto e o canto combinam." ou "Este não é o bicho que mais aparece na gravação..."; "Confirmada também pela foto." |
| Foto que ainda não foi olhada | "Olhando a foto…", depois o aviso "Não consegui olhar a foto agora. Ela ficou guardada com a gravação.", e o registro abre sem ela. É o que o atual faz quando o modelo não abre. **Nada é gravado.** Até a E9 |
| Arquivo da foto sumiu | o círculo fica vazio |
| Espécie que o app não conhece pelo canto | sai dos achados; na foto, "o app só a reconhece por foto" |

- **Foto com lugar depende do modelo de lugar:** enquanto ele abre, a tela fica vazia, sem o "Voltar". É do atual. Registro só com som não espera.
- Tocar na foto mostra a inteira. "No álbum, N encontros" abre a figurinha; "Ver e ouvir" e a linha abrem a espécie.
- "No álbum" e "Colar no álbum" não aparecem no exemplo.
- Sair da tela para o som e solta os endereços dos arquivos.

### Álbum (`album.js` 62 a 145)

- Fase, com o círculo que se enche; Da região, Do país e As minhas; placar; Todas, Coladas e Faltam; as nove conquistas; famílias e gêneros, com números; "De outros lugares"; no fim, o convite para exportar.
- **Sem lugar:** o convite para escolher e "As minhas", sem trocar o que está guardado em `coaxo-escopo`.
- **Modelo ainda abrindo:** "Preparando a lista da sua região…", quando não há o que mostrar.
- As famílias entram uma a uma; o nome da família gruda no alto. Com mais de duas, tocar nele abre "Ir para uma família".
- Olhos e fotos só entram perto da tela (1.200 px). Com movimento, um par de olhos pisca de vez em quando.
- **Foto da figurinha:** a escolhida (`coaxo-capas`); senão, a da pessoa mais nova; senão, a do app. Se a escolhida sumiu do banco, a do app.
- Nada mudou desde a última vez: a tela e a rolagem ficam como estavam. Uma conta nova do lugar refaz, se o Álbum está na tela.
- Trocar o escopo grava `coaxo-escopo`. **É a única coisa que a E7 grava,** na mesma chave do atual. O filtro vale até recarregar.

### Uma figurinha (`album.js` 148 a 169)

- **Falta:** os olhos, "Esta ainda falta no seu álbum." e os dois botões.
- **Tem:** a foto, "No álbum desde...", o crédito quando a foto é do app ou do iNaturalist, os quatro números, as horas (do meio-dia ao meio-dia), a melhor faixa de 3 horas com 3 encontros ou mais, os meses, o mapa dos lugares, a lista de lugares e "Um por um".
- Encontro com registro abre o registro. Se o registro foi apagado, ou nunca coube no aparelho (`gravacao` é um texto `'solta…'`), a tela diz "Este registro não está mais no aparelho."
- Encontros sem lugar contam em "Lugar não informado" e ficam fora do mapa e do número de lugares.

### Marcas do álbum no resto do app

| Onde | O quê |
| --- | --- |
| Primeira tela | um par de olhos por espécie, até 12. A mata só é desenhada depois de o álbum ser lido (`app.js` 165) |
| Por perto, "Aqui" | a marca no cartão, "Você já encontrou N." e o filtro "Faltam no álbum". É um retrato de quando a lista foi feita |
| Página da espécie | "No seu álbum: N encontros" ou "Ainda falta no seu álbum"; os dois abrem a figurinha |

## Desenho técnico

### `src/storage/`: o único lugar que abre o banco

Regras, além das cinco da spec geral:

1. **Abrir:** `indexedDB.open('coaxo', 3)`, com os três passos de `onupgradeneeded` iguais aos de `gravacoes.js` 6 a 10. O banco nasce ao abrir o app, como no atual. Nenhum outro arquivo de `src/` usa `indexedDB`.
2. **Conexão caída:** o atual guarda a conexão para sempre. Se o navegador a fecha, tudo o que se grava depois falha até recarregar, e a gravação se perde ao fechar (`gravacoes.js` 4 e 12; lido no código, não visto num aparelho). Aqui, `onclose`, `onversionchange` e uma abertura que falhou ou ficou bloqueada esquecem a conexão, e a próxima chamada abre outra. Se a transação **não chegou a começar** (`InvalidStateError`), tenta uma vez mais. Nunca repete uma transação que começou: gravaria em dobro.
3. **`VersionError`:** não conserta. O app segue como com o banco fechado e avisa uma vez: "Este álbum foi guardado por uma versão mais nova do Coaxo. Nada foi apagado."
4. **Uma ação, uma transação.** Onde o atual usa duas (ficha e depois som), aqui é uma: ou entra tudo, ou nada.
5. **Mudar um registro** é ler, mudar e gravar **na mesma transação**, a partir do que está no banco naquele instante. Assim, campos que o app novo não conhece ficam, e um registro apagado em outra aba não volta.
6. Espera o `complete` da transação para dizer que gravou.
7. Nada é traduzido nem convertido: nomes de campo e valores do atual.
8. **Não importa nada de fora da pasta,** fora tipos, e os `import` internos levam `.ts`. É o que deixa o teste rodar estes arquivos num navegador, com o banco de verdade.

```ts
// src/storage/types.ts. Field names and values are those of the current app
export type Finding = { sci: string; melhor: number; vezes: number; momentos: [number, number][];
  situacao: string; treinada: boolean; uma?: boolean; rivais?: string[] };
export type PhotoLook = { versao?: number; anuro: number; outros: Record<string, number>;
  especies: [sci: string, p: number][] };
/** A text id ("solta...") is a photo that did not fit on the device. */
export type RecordPhoto = { id: number | string; olhar?: PhotoLook; sim?: boolean };
export type RecordData = { quando: number; origem: string; titulo?: string; taxa?: number;
  duracao: number; lugar: Place | null; achados: Finding[]; duvida?: string[]; anuro?: boolean;
  barulho?: string | null; fotos?: RecordPhoto[]; resumo?: string; parece?: string };
export type StoredRecord = RecordData & { id: number };
export type Photo = { corte: Blob; inteira: Blob; quadro: { x: number; y: number; z: number };
  de?: { id: number; autor: string; lic: string } };
export type EncounterData = { sci: string; quando: number; lugar: Place | null;
  como: 'canto' | 'foto' | 'canto e foto' | 'visto'; situacao?: string | null;
  certeza?: { pct: number; texto: string }; gravacao?: number | string; foto?: number };
export type Encounter = EncounterData & { id: number };
export type LessonData = { sci: string; quando: number; origem: string; credito?: string;
  lugar?: Place | null; certeza?: unknown; soa?: unknown;
  x: Float32Array };
export type Lesson = LessonData & { id: number };
export type TaughtSpecies = { sci: string; estado: string } & Record<string, unknown>;
```

Quem escreve a P1 confere cada campo nos pontos em que o atual grava (`app.js` 246 a 253; `registro.js` 125, 148 e 155 a 158; `foto.js` 55 e 141; `album.js` 181, 186 e 202; `ensino.js`). Campo a mais é mantido, não é erro.

```ts
// src/storage/read.ts
export function listRecords(): Promise<StoredRecord[]>;               // the newest first
export function readRecord(id: number): Promise<StoredRecord | undefined>;
export function readSound(id: number): Promise<Blob | undefined>;
export function readPhoto(id: number): Promise<Photo | undefined>;
export function listEncounters(): Promise<Encounter[]>;
export function listLessons(): Promise<Lesson[]>;
export function listTaught(): Promise<TaughtSpecies[]>;
/** retrato(): the six stores in one transaction, for the export (E10) and the import (E7b). */
export function readEverything(): Promise<Record<StoreName, { key: IDBValidKey; value: unknown }[]>>;

// src/storage/write.ts. Each call is one transaction and resolves when it is complete
export function addRecord(record: RecordData, sound?: Blob): Promise<StoredRecord>;    // E8, E9
/** change is synchronous and gets a copy of what is stored now. null: the record is gone. */
export function changeRecord(id: number, change: (now: StoredRecord) => StoredRecord):
  Promise<StoredRecord | null>;                                                        // E9, E10
/** A photo-only record that gained its song: adds the new one, points the encounters to it and
 *  deletes the old one. The old id is a text when it never fit on the device. */
export function replaceRecord(oldId: number | string, record: RecordData, sound: Blob):
  Promise<StoredRecord>;                                                               // E8
/** Deletes the record, its sound and its photos, except those an encounter uses or in `keep`. */
export function deleteRecord(id: number, keep: ReadonlySet<number>): Promise<void>;     // E10
export function addPhoto(photo: Photo): Promise<number>;                                // E8 to E10
export function replacePhoto(id: number, photo: Photo): Promise<void>;                  // E9
export function deletePhoto(id: number): Promise<void>;
export function addEncounter(encounter: EncounterData): Promise<Encounter>;             // E8, E10
export function deleteEncounter(id: number): Promise<void>;                             // E10
export function addLesson(lesson: LessonData): Promise<Lesson>;                         // E12
export function deleteLesson(id: number): Promise<void>;                                // E12
export function saveTaught(species: TaughtSpecies): Promise<void>;                      // E12
export function deleteTaught(sci: string): Promise<void>;                               // E12

// src/storage/import.ts (E7b). Only adds: no list here can name something to change or delete
/** What a link points to: something already on the device, or the n-th item added by this call. */
export type Link = { existing: number } | { added: number };
export type ImportBatch = {
  photos: Photo[];
  records: { value: Omit<RecordData, 'fotos'>; sound?: Blob;
    photos: (Omit<RecordPhoto, 'id'> & { link: Link | null })[] }[];
  /** The sound of a record that is already here without one. */
  sounds: { record: number; sound: Blob }[];
  encounters: { value: Omit<EncounterData, 'gravacao' | 'foto'>; record: Link | null;
    photo: Link | null }[];
  lessons: LessonData[];
  taught: TaughtSpecies[];
};
/** All or nothing. Gives the new numbers, in the order of the lists, for the covers. */
export function importBatch(batch: ImportBatch):
  Promise<{ photos: number[]; records: number[]; encounters: number[] }>;
```

- **Ligação quebrada na importação** (`null`): o campo fica de fora. Manter o número do outro aparelho ligaria o encontro a outro registro. Na foto de um registro, `id` vira um texto `'solta…'`, que o atual já sabe tratar.
- `importBatch` recusa `taught` de espécie que já existe e `sounds` de registro que já tem som ou não existe: desfaz tudo e falha. Quem decide o que entra é a E7b.
- **`deleteRecord` guarda também a foto escolhida para uma figurinha** (`keep`, com os números de `coaxo-capas`). O atual só olha os encontros (`registro.js` 111): se a pessoa tirou o encontro e deixou a foto na figurinha, apagar o registro leva a foto, apesar do recado "O que está no álbum continua lá". Quem chama isso é a E10. **Arthur deve saber antes dela.**
- **Só depois da E7** estas funções são chamadas por uma tela. Aqui elas são provadas por teste.

**Regra para a E8:** o código que grava um registro, e tudo o que ele importa, vem com a página, nunca por `import()`. Se o site for atualizado com a pessoa gravando, um pedaço baixado na hora pode não existir mais, e a gravação se perderia. No atual, tudo isso já está carregado.

### O resto

- **Álbum na memória** (`src/album/album-store.ts`): lido uma vez, ao abrir o app; se falhar, fica vazio, como no atual. O que outra aba gravar só aparece ao recarregar. É do atual.
- **País do lugar:** `Region` ganha `country: string | null` (`paisDaqui`, `app.js` 87), de `findRegion`.
- **Certeza** (`src/certainty/`): `juntar.js`, `decisao.js` e a parte de leitura de `foto.js` e `registro.js` reescritas, sem tela. `decisao.js` entra inteiro, com o `Decisor`, embora só a E8 o use ouvindo: é F10, não depende de nada e tem prova pronta.
- **`interpretar`** usa `placeChances` com o lugar e a semana **do registro**, não os de hoje, e `situationsAt` com as espécies que só a foto conhece (`semCanto`). O lugar não sai do aparelho.
- **Marcas do atual que ficam:** `data-gravacao`, `data-fig`, `data-foto-de`, `data-ir`, `data-tocar`, `data-escopo`, `data-mostrar`, `data-familias`, `.figurinha`, `.colada`, `.folha-album`, `.numeros` e as outras que `testar_app.mjs` e `testar_exportar_tela.mjs` usam.

## Partes e contratos

**Ordem:** P1 → P2, P3, P4 e P5 ao mesmo tempo → P6. Um ramo para cada parte, a partir do ramo da E7. A P1 cria os arquivos de fronteira, com a assinatura final e um miolo simples que funciona; depois cada arquivo tem um dono. Mudar contrato passa pelo coordenador.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | O banco, o álbum na memória e a montagem | `src/storage/`, `src/album/album-store.ts` e `covers.ts`, `src/region/region.ts`, `src/preferences/preferences.ts`, `src/frame/screens.ts`; `tests/storage/`, `tests/album/album-store.test.ts`, `tests/region/`, `tests/preferences/`; `e2e/storage.spec.ts`, `e2e/storage-swap.spec.ts`, `e2e/stored-data.ts`, `e2e/new-app.spec.ts` | validação e E5 |
| P2 | Certeza (F10) | `src/certainty/`, `tests/certainty/` | P1 |
| P3 | Registros: a lista e o registro | `src/records/`, `src/species/SpeciesRow.tsx` e `species-row.module.css`; `tests/records/`, `tests/species/species-row.test.ts`; `e2e/records.spec.ts` | P1; contrato da P2 |
| P4 | O Álbum e a figurinha | o resto de `src/album/`, `src/map/`; `tests/album/`, `tests/map/`; `e2e/album.spec.ts` | P1 |
| P5 | As marcas | `src/home/`, `src/nearby/NearbyScreen.tsx`, `src/nearby/here/HereList.tsx`, `HereCount.tsx` e `HereCard.tsx`, `src/species/SpeciesScreen.tsx`, `page-extras.ts` e `page/SpeciesPage.tsx`; os testes dessas pastas; `e2e/home.spec.ts`, `here.spec.ts`, `nearby.spec.ts` e `species-page.spec.ts` | P1 |
| P6 | Juntar e provar | `e2e/fidelity/e7.fidelity.ts`, `apps/web/README.md`, a linha de `apps/web/` no `CLAUDE.md`, `revisao-final.md`; e consertos, em qualquer arquivo da E7 | P2 a P5 |

**Nenhuma parte mexe em** `KeepRegion.tsx`, `src/photos/`, `src/songs/`, `src/offline/`, `src/app/`, `playwright.config.ts`, `package.json` nem na montagem: são da E6 ou de ninguém.

### P1: o banco e a montagem

**Ler:** `gravacoes.js` inteiro; `album.js` 33 a 53 e 190; `app.js` 242 a 255; `registro.js` 46 a 49, 111 e 142 a 159; a [spec de exportar](../2026-12-31-exportar-album/spec.md), do inventário às "Obrigações de quem importa"; em `apps/web/`, `src/region/region.ts`, `src/preferences/preferences.ts`, `src/frame/screens.ts`, `e2e/new-app.spec.ts`, `e2e/root-swap.spec.ts`.

```ts
// src/album/album-store.ts
export type Album = { encounters: Encounter[];                          // the oldest first
  bySpecies: ReadonlyMap<string, Encounter[]> };
export function loadAlbum(): Promise<Album>;                            // once; empty when it fails
export function useAlbum(): Album | null;                               // null: not read yet
/** For E8 and E10, after the database said yes. */
export function changeAlbum(change: (encounters: Encounter[]) => Encounter[]): void;

// src/album/covers.ts. coaxo-capas, read again at each call, as the current app does
export function readCovers(): Record<string, number | 'app'>;
```

- `Preferences` ganha `escopo: 'aqui' | 'pais' | 'minhas'`, com `'aqui'` de partida.
- `screens.ts` já liga as quatro telas, com `LazyScreen`. Só a leitura entra por `import()`.
- **Como testar o banco sem pacote novo:** `e2e/storage.spec.ts` serve os arquivos de `src/storage/` numa rota só do teste, sem os tipos (`stripTypeScriptTypes`), e os importa na página. O banco é o do navegador.
- `e2e/stored-data.ts` enche o banco e as preferências com dados fixos, pelos mesmos passos, para os testes e o `fidelity`. Nada de gravação ou foto de gente: som inventado e fotos de `apps/legacy/fotos/`.

**Pronto quando:**

- num aparelho limpo, o banco criado pelo novo é igual ao criado pelo atual: versão, tabelas, `keyPath` e `autoIncrement`. A partir de um banco nas versões 1 e 2, com dados, também, e sem perder nada;
- **cada função de gravar tem teste nos dois sentidos, na mesma porta** (`storage-swap.spec.ts`): o atual grava e o novo lê; o novo grava e o atual lê, mostra e exporta;
- uma falha no meio de `addRecord`, `replaceRecord`, `deleteRecord` e `importBatch` deixa o banco como estava;
- `changeRecord` mantém um campo inventado, no registro, no achado e na foto; num registro apagado, devolve `null` e não cria nada;
- conexão fechada à força: a gravação seguinte funciona e entra uma vez só. Banco na versão 4: aviso, nada mudado;
- `deleteRecord` mantém a foto de um encontro e a de `keep`, e apaga as outras;
- abrir e percorrer o app com o banco cheio deixa as seis tabelas iguais, byte por byte.

### P2: certeza

**Ler:** `juntar.js`, `decisao.js` e `testes/testar_regras.mjs` inteiros; `foto.js` 88 a 113; `registro.js` 16 a 26; em `apps/web/`, `src/region/situations.ts`, `src/model/model-client.ts`, `tests/model/legacy-place-model.ts`.

```ts
// src/certainty/chance.ts (juntar.js)
export type Chance = { p: number; pct: number; grau: 1 | 2 | 3 | 4; texto: string };
export type Ranking = [sci: string, p: number][];
export function toChance(p: number): Chance;                                   // dizer()
export function songChance(finding: Finding, ruler: Ruler | null): Chance;     // chanceDoCanto()
export function candidateChance(order: number, ruler: Ruler | null): Chance;   // chanceDaCandidata()
export function loadRuler(): Promise<Ruler>;                                   // dados/regua.json
// also placeWeight, photoRanking, frogThreshold, photoRuler, crossPhoto and confirmSong

// src/certainty/read-photo.ts (pesosDoLugar() and interpretar())
export type PhotoReading = { tipo: 'anuro' | 'girino' | 'ovos' | 'outro'; parece?: string;
  lista: ({ sci: string; situacao: Situation | null } & Chance)[]; bruto: Ranking;
  genero?: { nome: string; irmas: number } & Chance; duvidaBicho?: string | null };
export function readPhotoLook(look: PhotoLook, place: Place | null, when: number, sure?: boolean):
  Promise<PhotoReading>;

// src/certainty/read-record.ts (juntarTudo())
export type RecordReading = { cantos: (Finding & { c: Chance; comFoto?: boolean })[];
  fotos: (RecordPhoto & { r: PhotoReading; combina?: 'sim' | 'nao' | null })[] };
export function readWholeRecord(record: RecordData): Promise<RecordReading>;

// src/certainty/decider.ts (decisao.js): RULES, placeRule, certainty, Decider and checkName
```

**Pronto quando:** com as mesmas entradas, a saída é igual à do atual, número por número: os casos de `testar_regras.mjs` nas duas versões; 2.000 sequências de notas sorteadas com semente fixa no `Decisor`; cada função de `juntar.js` com e sem régua, com e sem lugar e nos limites (0, 1, lista vazia); `interpretar` e `juntarTudo` com o `lugar.onnx` de verdade, em Recife, São Paulo, Lisboa e sem lugar, para anuro, girino, desova, outro bicho, "sim" da pessoa, foto que combina e que não combina.

### P3: Registros

**Ler:** `registro.js` 1 a 114; `app.js` 135 a 151 e 222; `espectrograma.js` 64 a 77; `estilo.css` 78 a 110 e 218 a 236; `testes/testar_app.mjs` 62 a 65; em `apps/web/`, `src/songs/spectrogram.ts` e `SongDrawing.tsx`, `src/settings/RarityLegend.tsx`, `src/lib/screen-change.ts`.

- `SpeciesRow` ganha `chance`, `situation` e o aro. Sem eles, nada muda. A P5 não a toca.
- O som é lido como no atual: os bytes depois dos 44 do cabeçalho, 16 bits. O desenho usa `spectrogram.ts`.
- Trocar de registro antes de o primeiro chegar não mostra o primeiro.
- Endereços `blob:` são soltos ao sair. Nenhum vai para o `console`.

**Pronto quando:** cada linha da tabela "Um registro" tem teste, e a lista tem um registro de cada `origem`; o som toca, pausa, anda ao tocar no desenho e num momento, e para ao sair; registro apagado em outra aba mostra o aviso; passam no app novo os trechos 62 a 65 do roteiro, com o registro já no banco; depois de tudo, o banco está igual.

### P4: Álbum e figurinha

**Ler:** `album.js` 11 a 39 e 62 a 169; `app.js` 120, 121 e 375; `mapa.js` 26 a 62; `olhos.js`; `vigia.js` 11 (`silabas`); `estilo.css` 189 a 211, 261 e 267; `testes/testar_app.mjs` 132; em `apps/web/`, `src/home/Eyes.tsx`, `src/map/`, `src/frame/use-near-viewport.ts`, `src/lib/world.ts`.

- O mapa ganha `mine` (`meus`): pontos dourados, que também contam no enquadramento. Sem ele, o mapa da espécie não muda.
- Conquistas: as nove regras, na ordem do atual, numa função sem tela.
- "Dia", "mês" e "hora" são os do relógio do aparelho, como no atual.
- As famílias entram uma por vez, dando a vez à tela entre uma e outra; sair no meio interrompe.

**Pronto quando:** para álbuns com 0, 1, 4, 5, 12, 50 e 100 espécies, a fase e as conquistas são as do atual; para Recife, Lisboa, Nuuk e sem lugar, cada escopo e cada filtro tem o mesmo HTML de `album.js`, fora classes de estilo; "Do país" no Brasil rola até o fim; voltar de uma figurinha devolve a rolagem; figurinha com encontros de todos os tipos, sem lugar, com registro apagado e com `'solta…'`; as três origens da foto, e a escolhida que sumiu; passa o trecho 132 do roteiro, com o álbum já no banco.

### P5: as marcas

**Ler:** `app.js` 161 a 168, 318 a 336 e 357; `perto.js` 13 a 30; `mata.js` 56 a 62; `pagina.js` 92 e 108; em `apps/web/`, os arquivos da tabela e `tests/nearby/here/here.test.ts`.

- O álbum entra no retrato da lista (`Build`), ao lado do lugar e da conta. "Aqui" espera o álbum ser lido.
- A página da espécie lê o número de encontros junto com o resto, antes de aparecer.
- **Não mudar a chamada de `KeepRegion`:** ele recebe a região inteira, não a filtrada.

**Pronto quando:** 0, 1, 12 e 13 espécies acendem 0, 1, 12 e 12 pares de olhos, nos lugares do atual; marca, conta e filtro certos em Recife com 3 espécies, e "Você já encontrou todas. Que coleção!" com todas; os dois textos da espécie, e 1 e 2 encontros; com o banco fechado, tudo é como com o álbum vazio.

### P6: juntar e provar

**Cenas de `e7.fidelity.ts`,** com os mesmos dados de `stored-data.ts` nos dois lados, em 390×844 e 1280×800:

- Registros vazio e cheio, até o fim; um registro de cada caso da tabela, com e sem lugar; a foto inteira aberta; tocando (o som fixo, parado num ponto);
- Álbum vazio, com 3 e com 30 espécies, em cada escopo e filtro; conquistas abertas; "Ir para uma família" e o pulo; "De outros lugares"; sem lugar; modelo carregando;
- figurinha que falta, com 1 encontro e com muitos; barra com foco;
- primeira tela com 3 e 12 espécies; "Aqui" com marcas e "Faltam no álbum"; página da espécie nos dois casos;
- Álbum e registro em 320×568, 700×900, 844×390 e com luz vermelha; foco e mouse nos botões; animações do Álbum.

**Não se compara:** tocar nos botões provisórios; a hora em que um par de olhos pisca, sorteada sobre o que está na tela: a animação é comparada, e o sorteio tem teste à parte.

**À mão, pelo QA:** a troca em miniatura, na mesma porta. Criar no atual um álbum de verdade (exemplo, foto, encontro anotado, foto trocada, registro apagado), abrir no novo, percorrer tudo, voltar ao atual e conferir que nada mudou.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` (E2 a E7) passam, com o resultado no PR. `testar_regras.mjs`, `testar_app.mjs` e `testar_exportar_tela.mjs` também.
2. **O banco fica igual.** Depois de todas as telas e de todos os botões, provisórios inclusive, as seis tabelas são iguais, byte por byte, às de antes. No `localStorage`, só `coaxo-escopo` muda.
3. `grep` em `src/` acha `indexedDB` só em `src/storage/`, e nenhuma tela importa `write.ts` nem `import.ts`.
4. Os revisores conferiram, nos dois sentidos, cada função de gravar. O de funcionalidade percorreu `album.js`, `registro.js` e `gravacoes.js` procurando estado sem teste.
5. Nenhum pedido sai do aparelho com lugar, foto ou som da pessoa. Para fora, só o que o atual já faz: o número das espécies, ao iNaturalist.
6. Nenhuma cena com tolerância maior ou pedaço escondido.
7. O PR não muda `apps/legacy/`, `testes/`, `.github/`, `package.json`, o lockfile nem os arquivos da E6.
8. O encontro com a E6, por quem juntar por último, como está na spec dela.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Estragar o banco que os dois apps dividem | Nenhuma tela grava; versão 3 fixa; mesma criação de tabelas; comparação byte por byte; testes nos dois sentidos |
| Um defeito nas funções de gravar só aparecer na E8 ou depois | Provadas aqui, no navegador e com o atual lendo o resultado |
| A pessoa achar que perdeu tudo, com o banco fechado | O atual mostra o álbum vazio, e o novo também. Só `VersionError` ganha aviso. Está em `revisao-final.md` |
| Expor lugar, foto ou voz | Nada sai do aparelho; os testes usam dados inventados, porque o repositório é público |
| Uma porcentagem sair diferente | Mesmas entradas nas duas versões, com a mesma saída |
| P3 e P4 precisarem do que é da P2 ou da E6 | Contratos nesta página; mudar passa pelo coordenador |
| Álbum do país com mais de mil figurinhas travar | Famílias aos poucos e fotos só perto da tela, como no atual |

## Dúvidas e respostas

Nada em aberto para a E7. **Para Arthur, antes da E10:** ao apagar um registro, manter a foto que a pessoa escolheu para a figurinha (proposto aqui) ou apagar junto, como o atual faz hoje?

O que o site atual resolveu está em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md), nas linhas da E7.
