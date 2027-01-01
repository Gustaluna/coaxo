# E8: Ouvir, abrir uma gravação e guardar o registro

**Situação:** validada, pronta para desenvolver depois da E7
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E7. Escrita sobre `feat/site-novo-e7`, commit `b2bd28e`, ainda em revisão: conferir os nomes ao começar. "Linhas" são de `apps/legacy/`, versão 10.2
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual" e "Dados guardados no navegador", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)
**Corre junto com:** a [E7b](../2026-12-31-site-novo-e7b/spec.md). A tabela de quem mexe em quê está lá, em "Onde a E7b e a E8 se encontram"

## Objetivo

O app novo passa a ouvir: pelo microfone, por um arquivo de som ou pelo exemplo. Mostra quem canta enquanto ouve, guarda o registro e conta o encontro no álbum. Entrega também o contrato do modelo do canto, que a E9, a E11 e a E12 usam.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`.

**A regra da gravação:** depois que a pessoa tocou em "Ouvir", nenhuma falha nossa pode jogar fora o que o microfone pegou. Na dúvida, o som é guardado, mesmo sem nome. Veja "A gravação não se perde".

## Fora do escopo

| Não entra | Até lá | Fica para |
| --- | --- | --- |
| Foto durante a escuta e a tela de foto | "Foto" parado: como hoje. Ouvindo: aviso provisório, sem sair da tela nem parar | E9 |
| "Baixar o som", "Apagar" | aviso provisório | E10 |
| "Conferir um nome" | no "Mais", com o aviso provisório | E11 |
| "Ensinar um canto", "Ensinar com esta gravação"; ouvir o que foi ensinado no aparelho | idem | E12 |
| Guardar um rascunho enquanto grava | como no atual: só na memória | decisão de Arthur, em "Dúvidas" |

## Comportamento esperado

Os textos são os do código. Aqui ficam os estados que precisam ser cobertos.

### Abrir o modelo (`app.js` 55 a 70)

- Ao abrir o app, os três arquivos (`ouvido.onnx`, `lugar.onnx` e `cabeca.bin`) são baixados juntos. "Preparando o ouvido do app: N%", e os olhos da perereca se abrem com a porcentagem.
- Pronto: a conta do lugar é feita, o `body` ganha `data-pronto`, o botão acende e a dica muda. `data-place-ready`, provisório da E5, sai.
- Falha: "Não consegui abrir o modelo (motivo). Confira a internet e tente de novo.", com o link que recarrega. O resto do app funciona.
- O modelo de lugar continua no mesmo Web Worker. Como no atual, "Por perto" agora espera os três.

### Ouvir (`app.js` 126 a 230)

| Momento | O que acontece |
| --- | --- |
| Tocar em "Ouvir" | "Cancelar" e "Toque em “Permitir”…". Cancelar antes da permissão desliga o microfone assim que ele abrir |
| Microfone negado, ausente ou ocupado | a folha "O microfone não abriu", com o motivo |
| Ouvindo | "Parar", desenho do som, relógio, papo que enche com o volume. A tela não apaga |
| A cada segundo, a partir de 3 s | uma análise dos últimos 3 s. Se a anterior não acabou, pula |
| Um canto de referência toca no app | não analisa até 3 s depois de ele parar |
| Lista de achados | entram na ordem em que apareceram e ficam no lugar; quem canta agora é marcado; rivais embaixo; dúvida com até 3 candidatas; a dica diz o que ouve, ou o barulho que atrapalha |
| Abrir uma espécie pela lista | continua ouvindo; voltar mostra "Parar" |
| Tocar numa aba, ou no lugar lá em cima | "Pare a escuta antes de sair desta tela." / "Pare a escuta antes de trocar de lugar." |
| "Voltar" do aparelho | para e guarda |
| 15 minutos, ou o aparelho toma o microfone | para e guarda; no segundo caso, avisa "O celular interrompeu a escuta. Guardei o que deu tempo de ouvir." |
| A tela apaga, ou chega uma ligação | ao voltar, acorda o som e continua |
| Parar com menos de 2 s | "Gravação curta demais. Deixe ouvindo pelo menos 3 segundos." Não guarda |
| Parar | guarda e abre o registro no lugar da escuta. Se a pessoa está numa tela que não é aba: "A escuta terminou. Está em Registros." |

### Abrir uma gravação (`app.js` 259 a 279)

- "Mais", "Abrir uma gravação". Folha "Ouvindo o arquivo", com barra e "Cancelar". Fechar cancela e não guarda nada.
- Mais de 40 minutos, ou sem duração conhecida e mais de 90 MB: folha "Esse som é longo demais". Menos de 1 s, arquivo que não abre: recado. Mais de 15 minutos: analisa os primeiros 15 e avisa.
- Passo de 1 s, ou 2 s acima de 90 s de som.
- `quando` é a data do arquivo; `titulo`, o nome; `origem`, `arquivo`. Não conta no álbum sozinho.

### O exemplo

"Mais", "Ouvir um exemplo": toca `modelo/exemplo.mp3` como se fosse o microfone, sem usar o lugar na decisão. `origem` é `exemplo`; não conta no álbum. "Foto" some enquanto toca.

### Guardar e contar (`app.js` 242 a 255)

- Ficha com os mesmos campos e valores do atual, `conferir: null`, `titulo: ''` e `fotos: []` inclusive, e WAV mono de 16 bits na taxa do microfone.
- **Encontro no álbum:** só pelo microfone, com certeza de 70% ou mais (`grau` 3 ou 4) e **só de espécie que já está no álbum**. Recado: "Mais um encontro com … no seu álbum." ou "Mais N encontros no seu álbum."
- **Sem espaço:** "Sem espaço para guardar. Esta gravação vai sumir ao fechar." O registro abre da memória, com `id` `'solta…'` e sem "Apagar".
- Recado só depois do `complete` do banco. O atual anuncia o encontro mesmo quando não conseguiu gravá-lo; aqui, só o que o banco confirmou (em `revisao-final.md`).

### "Gravar o canto dele" (registro que só tem foto)

Volta à primeira tela já ouvindo. Ao parar, nasce um registro com as fotos do antigo e o som; os encontros passam a apontar para ele, e o antigo sai. No atual são vários passos; aqui, `replaceRecord`, numa transação. Se falhar, **o antigo fica como estava**, e o novo vira registro solto. Cancelar, ou gravar menos de 2 s, não muda nada.

## A gravação não se perde

| Perigo | Regra |
| --- | --- |
| Um pedaço do app que não baixa na hora de parar | tudo o que analisa, guarda e conta vem com a página, sem `import()`. Lista de espécies, régua e `extra.json` são lidos antes de o botão acender. A tela do registro é baixada ao começar a ouvir, e guardar não depende dela |
| O programa que capta o som (`capture.worklet`) não estar no aparelho | é arquivo obrigatório do service worker, e o teste sem internet grava de verdade. Se não abrir, a pessoa vê o erro **antes** de gravar |
| O modelo falhar no meio | o som continua sendo captado; ao parar, guarda com o que houver |
| A conta dos achados falhar ao parar | guarda o som mesmo assim, com `achados: []`. Nunca trocar o som por um erro |
| Conexão do banco caída | `src/storage/` abre outra (E7) |
| Falta de espaço | registro solto, com o recado. **Só 3 soltos ficam na memória,** como no atual: o mais velho some |
| A E9 falhar ao guardar uma foto | regra para ela: o som é guardado primeiro, e uma foto nunca impede isso |
| Atualização do site no meio | a página nunca recarrega sozinha (E6) |

**O que continua como no atual, e Arthur precisa saber:** enquanto grava, o som está só na memória. Fechar a aba, recarregar ou o celular encerrar o navegador perde até 15 minutos, sem aviso.

## Desenho técnico

### Contrato do modelo do canto (E9, E11 e E12)

```ts
// src/model/model-client.ts
/** Opens the song and the place models together, once. */
export function openModel(): Promise<void>;
/** From 0 to 1, over the 34 MB of the current app. Called at once with the last value. */
export function onOpening(listener: (part: number) => void): () => void;
export function placeChances(at: PlaceAndWeek): Promise<Chances>;              // as it is today

export type Heard = { scores: Float32Array;      // one per species, in the order of loadAppSpecies()
  noise: Float32Array;                           // one per name of noiseNames()
  frog: number;                                  // "tem anuro?"
  summary?: Float32Array };                      // the 1,280 numbers, only when asked (E12)
/** 3 s at 32 kHz, mono: 96,000 samples. The array is handed over and cannot be used again. */
export function listen(sound: Float32Array, withSummary?: boolean): Promise<Heard>;
export function noiseNames(): Promise<string[]>;

/** For E12: the lines taught on this device, over the ones of the kit. Replaces the last call. */
export type TaughtLine = { species: number; weights: Float32Array; bias: number };
export function assemble(total: number, taught: TaughtLine[]): Promise<void>;
```

- `messages.ts` ganha as tarefas `listen` e `assemble` e o aviso `progress`. A E12 acrescenta `group` e `learn`, com a mesma fila. Uma tarefa por vez, na ordem.
- **Mesmas contas de `ouvido.js`:** pesos de 16 bits, `ajuste`, `portao`, `teto`, `uma`, as duas formas de olhar o resumo (puro em `cabeca.bin`, normalizado no que foi ensinado) e as opções do ONNX Runtime.
- `cabeca.bin` tem de ter `n × 1.280 × 2 + n × 4` bytes, com `n` de `dono.length`. Outro tamanho é versão trocada: o modelo não abre, em vez de dar nomes errados.
- **E9:** o modelo da foto tem o próprio Web Worker, como no atual. Não passa por aqui.

### A escuta

```ts
// src/lib/listening.ts. Small and without imports, so that any screen may ask
export function isListening(): boolean;
export function setListening(value: boolean): void;                            // only session.ts

// src/listening/session.ts. One session at a time, outside the screens
/** What the camera gives (E9). frame in pixels of the image, as camera() of foto.js. */
export type SessionPhoto = { file: Blob; frame: { x: number; y: number; z: number } };
export type Found = { list: Listed[]; guesses: number[] | null; noise: string | null };
export type Ended = { sound: Int16Array; rate: number; when: number; place: Place | null;
  decider: Decider; origin: 'microfone' | 'exemplo' | 'arquivo'; title: string;
  photos: SessionPhoto[] };                                                    // empty until E9
/** Where the sound goes. Default: saveRecording. E11 and E12 pass their own, so that what belongs
 *  to other people is not stored. */
export type Finish = (ended: Ended) => Promise<void>;
export type StartOptions = { example?: AudioBuffer; withPlace?: boolean; withPhoto?: boolean;
  finish?: Finish };
export function startListening(options?: StartOptions): Promise<void>;
export function stopListening(): Promise<void>;
export function useListening(): { state: 'loading' | 'failed' | 'stopped' | 'asking' | 'listening';
  seconds: number; found: Found; withPhoto: boolean; reason?: string };
/** Each block of 1,024 samples, for the drawing and the volume, without redrawing React. */
export function onBlock(listener: (block: Float32Array, rate: number) => void): () => void;
export function addSessionPhoto(photo: SessionPhoto): void;                    // for E9

// src/listening/sound-file.ts
/** Opens and checks the file, with the sheet or the toast of each refusal. null: refused. */
export function openSoundFile(file: File): Promise<Float32Array | null>;       // for E12 too
export function analyzeFile(file: File, options?: { withPlace?: boolean; finish?: Finish }):
  Promise<void>;

// src/listening/save-recording.ts
export function saveRecording(ended: Ended, joinTo?: OpenRecord): Promise<number | string>;

// src/records/loose-records.ts. soltas of registro.js: the last 3 records, saved or not
export type OpenRecord = { record: RecordData & { id: number | string }; sound: Blob | null;
  photos?: Map<string, Photo> };
export function keepLoose(one: OpenRecord): void;
export function readLoose(id: number | string): OpenRecord | undefined;

// src/album/count-encounters.ts. contar() of album.js
export function countEncounters(candidates: EncounterData[]): Promise<Encounter[]>; // the saved ones
```

- **A sessão vive fora do React.** Trocar de tela ou redesenhar não a toca. Fora dela, só `setLeaveGuard` e as telas que perguntam `isListening()`.
- **"Gravar o canto dele"** é `startListening({ finish: (ended) => saveRecording(ended, record) })`.
- **Quem chega depois** de a sessão terminar não muda nada: cada resposta confere se a sessão ainda é a mesma.
- **Microfone:** sem eco, ruído nem ganho automáticos; 32 kHz, ou a taxa do aparelho, convertida por janela. Blocos de 1.024 amostras, por `AudioWorklet`.
- **O arquivo do `AudioWorklet`** roda sem os pacotes da página. A P2 confere como o Turbopack o publica: JavaScript pronto, com `import`s resolvidos, no endereço certo debaixo de `/coaxo/` e na lista do service worker. Se não der, o código vai como texto num endereço `blob:`. Não pedir nada de `apps/legacy/` nem mudar a montagem.
- **`types.ts`:** `PhotoLook.versao` passa a `string | number` (o atual grava texto, de `olho.json`; ninguém lê), e `RecordData` ganha `conferir?: unknown`.
- `decode-sound.ts` passa a oferecer também as amostras antes dos 16 bits: a análise do arquivo usa essas, e o WAV, as de 16 bits, como no atual.

## Partes e contratos

**Ordem:** P1 → P2, P3 e P4 ao mesmo tempo → P5. Um ramo para cada parte, a partir do ramo da E8. A P1 cria os arquivos de fronteira com a assinatura final e um miolo simples; depois, cada arquivo tem um dono.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | O modelo do canto e os contratos | `src/model/`, `src/region/region.ts`, `src/lib/listening.ts`, `src/lib/model-ready.ts`, `src/lib/app-species.ts`, `src/storage/types.ts`; `tests/model/`, `tests/region/`; a troca de `data-place-ready` em todos os `e2e/` | validação e E7 |
| P2 | O som | `src/listening/microphone.ts`, `capture.worklet.ts`, `wav.ts`, `resample.ts`, `live-spectrogram.ts`, `sound-file.ts`; `src/songs/spectrogram.ts`, `decode-sound.ts`, `use-song-player.ts`; `tests/listening/` desses, `tests/songs/` | P1 |
| P3 | Sessão, guardar e contar | `src/listening/session.ts`, `save-recording.ts`; `src/album/count-encounters.ts`; `src/records/`; os testes deles, `tests/storage/boundaries.test.ts`; `e2e/records.spec.ts` | P1; contrato da P2 |
| P4 | As telas | `src/home/`, `src/listening/FoundList.tsx`, `MoreSheet.tsx`; `src/frame/HeaderActions.tsx`; os testes deles; `e2e/home.spec.ts`, `header.spec.ts` | P1; contratos da P2 e da P3 |
| P5 | Juntar e provar | `e2e/listen.spec.ts`, `e2e/fake-microphone.ts`, `e2e/fidelity/e8.fidelity.ts`, `e2e/e7.spec.ts`, `offline.spec.ts`, `stored-data.ts`, `playwright.config.ts`; documentos comuns; consertos em arquivos da E8 | P2 a P4 |

### P1: o modelo

**Ler:** `ouvido.js` e `app.js` 37 a 91 inteiros; `aprender.js` 14 a 20 (`normalizar`); `decisao.js`, os cortes; em `apps/web/`, `src/model/`, `src/region/region.ts`, `tests/model/legacy-place-model.ts`.

**Pronto quando:** para o exemplo, um tom, silêncio e ruído com semente fixa, janela a janela, `scores`, `noise`, `frog` e `summary` são iguais aos de `ouvido.js`, número por número, com os modelos de verdade; `assemble` com uma linha inventada também; arquivo que falta, cortado ou de outra versão mostra o motivo; a porcentagem só cresce e termina em 100; "Por perto", registro com foto e a contagem de espécies de Ajustes passam com `data-pronto`.

### P2: o som

**Ler:** `som.js` e `captura.worklet.js` inteiros; `espectrograma.js` 1 a 62; `app.js` 152 a 160 e 259 a 279; em `apps/web/`, `src/songs/`.

**Pronto quando:** com os mesmos blocos, o WAV é igual byte por byte ao do atual, em 32, 44,1 e 48 kHz, mono e estéreo; a janela convertida também; o desenho ao vivo dá os mesmos pontos; cancelar em cada `await` de abrir solta o microfone; cada recusa de arquivo tem teste; o `AudioWorklet` abre no site montado em `/coaxo/`, com e sem internet; `use-song-player` diz se um canto toca.

### P3: sessão, guardar e contar

**Ler:** `app.js` 182 a 255; `registro.js` 28 a 66 e 104 a 114; `album.js` 41 a 53 e 190; `decisao.js`; em `apps/web/`, `src/storage/write.ts`, `src/certainty/decider.ts` e `chance.ts`, `src/album/album-store.ts`.

- `RecordScreen` aceita `id` em texto, lê primeiro os soltos e depois o banco. "Apagar" só aparece com número.
- `countEncounters` grava um por um, como o atual, e só depois põe na memória.

**Pronto quando:** cada linha de "A gravação não se perde" tem um teste que provoca a falha; com a mesma sequência de notas, a ficha é igual à do atual; `grau` 2 não conta, 3 conta, espécie fora do álbum não conta, exemplo e arquivo não contam; falha de um encontro não anuncia esse encontro; "Gravar o canto dele" com registro do banco e com registro solto, com falha no meio; quatro registros soltos seguidos deixam os três últimos.

### P4: as telas

**Ler:** `app.js` 93 a 168, 209 a 222 e 479 a 494; `index.html`, `#tela-ouvir`; `estilo.css`, a primeira tela; `testes/testar_app.mjs`, do começo ao trecho de "Registros"; em `apps/web/`, `src/home/`, `src/frame/`, `src/species/SpeciesRow.tsx`.

- "Ouvir" ganha os estados `carregando`, `parado`, `pedindo` e `ouvindo` em `data-estado`, e as marcas `#achados`, `data-i`, `canta`, `duvida` e `.rivais`.
- A lista não refaz a linha que não mudou: refazer pisca a foto e interrompe o leitor de tela.
- As cinco linhas do "Mais", com os `id` do atual.

**Pronto quando:** cada linha da tabela "Ouvir" que se vê tem teste; a guarda vale para as abas e o lugar; abrir e voltar da espécie não interrompe; o foco, o teclado e o leitor de tela acompanham "Ouvir", "Cancelar" e "Parar"; com menos movimento, nada anima.

### P5: juntar e provar

**O microfone dos testes:** `fake-microphone.ts` troca `getUserMedia` e `AudioWorkletNode`, igualmente nos dois apps, por blocos fixos de 1.024 amostras. O próximo bloco que completa um segundo só sai depois de a análise anterior acabar: assim os dois ouvem as mesmas janelas. Um teste à parte usa o microfone falso do Chrome, com o `AudioWorklet` de verdade.

**O som dos testes:** `modelo/exemplo.mp3`, que já está no app, e sons gerados na hora. **Nenhuma gravação nova no repositório.**

**Cenas de `e8.fidelity.ts`,** em 390×844 e 1280×800:

- modelo abrindo em 40%, falha ao abrir, parado com e sem lugar;
- pedindo o microfone; folha de microfone negado e ausente;
- ouvindo: sem nada, com um achado, com dois e um cantando, com rivais, com dúvida, com barulho; o relógio em 0:12;
- "Mais"; "Ouvindo o arquivo" na metade; "Esse som é longo demais";
- registro recém-guardado, com o recado do encontro; registro solto, com o recado de falta de espaço;
- ouvindo em 320×568, 700×900, 844×390 e com luz vermelha; animações de ouvir.

**Pronto quando:** passam os critérios abaixo e o encontro com a E7b.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` (E2 a E8) passam, com o resultado no PR. `testar_regras.mjs` e `testar_app.mjs` também.
2. **Mesmo som, mesmo registro.** O exemplo e um arquivo aberto, nos dois apps, com e sem lugar: fichas iguais, fora `id` e `quando`, e o WAV igual byte por byte.
3. O registro e o encontro guardados pelo novo abrem, tocam, aparecem no álbum e são exportados pelo atual, na mesma porta; e o contrário.
4. Cada perigo de "A gravação não se perde" foi provocado, e o som estava lá no fim.
5. Sem internet, depois de uma visita: abre o modelo, grava, guarda e mostra o registro.
6. Nenhum pedido sai do aparelho com som ou lugar, conferido com a rede gravada durante uma escuta. Nenhum som vai para o `console`.
7. Os revisores percorreram `app.js` 37 a 279, `som.js` e `ouvido.js` procurando estado sem teste. O de funcionalidade ouviu cantos de verdade, com um microfone de verdade, no Chrome.
8. 15 minutos de escuta no computador: para sozinha, guarda e toca até o fim.
9. Nenhuma cena com tolerância maior ou pedaço escondido. O PR não muda `apps/legacy/`, `testes/`, `.github/`, `package.json`, a montagem, o service worker nem os arquivos da E7b.
10. O encontro com a E7b, por quem juntar por último, como está na spec dela.

**Não dá para provar aqui,** e fica para o teste final em Android e iPhone: microfone de verdade em 48 kHz, ligação no meio, tela apagada, outro app tomando o microfone e 15 minutos num aparelho simples.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Perder a gravação | a tabela acima, toda com teste |
| Ouvir um nome diferente do atual | comparação número por número no modelo, na decisão e na ficha |
| Microfone ligado depois de cancelar ou parar | teste em cada espera; a luz do aparelho é conferida à mão |
| Gravação guardar voz de alguém | fica só no aparelho; nada novo no repositório |
| A E9, a E11 ou a E12 precisarem mudar a sessão | `finish`, `withPhoto`, `addSessionPhoto`, `openSoundFile`, `summary` e `assemble` já estão no contrato, com teste |
| `_next/static` com nome novo a cada versão | `AudioWorklet` na lista do service worker, conferido sem internet |

## Dúvidas e respostas

Nada trava a E8. **Para Arthur, antes da troca (E13):**

1. **Rascunho durante a gravação?** Hoje, fechar ou recarregar no meio perde tudo, sem aviso. Proposto: igual ao atual na E8, e decidir depois se o app novo guarda um rascunho, num banco separado do álbum.
2. **Registros soltos:** sem espaço, só os 3 últimos ficam na memória, e a saída é "Baixar o som" (E10). Proposto: igual ao atual.

O que o site atual resolveu está em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md), em "E7b e E8".
