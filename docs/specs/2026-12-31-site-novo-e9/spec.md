# E9: Foto, e foto junto com o canto (e a base comum da E9, da E11 e da E12)

**Situação:** validada, pronta para desenvolver depois da E8
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E8. Escrita sobre a E8 implementada, commit `1ce4fc0`, ainda em revisão: conferir os nomes ao começar. "Linhas" são de `apps/legacy/`, versão 10.4
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual" e "Dados guardados no navegador", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)
**Corre junto com:** a [E11](../2026-12-31-site-novo-e11/spec.md) e a [E12](../2026-12-31-site-novo-e12/spec.md), depois da base comum (BC), que está nesta spec

## Objetivo

O app novo passa a identificar por foto: tirar ou escolher, enquadrar o bicho, olhar e guardar o registro. Também fotografa sem parar a gravação e junta uma foto a um registro que já existe.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`, e a dúvida vira uma linha em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md).

**A regra da foto:** a foto não sai do aparelho, e uma foto que falha nunca impede de guardar o som.

## Ordem e divisão com a E11 e a E12

```
E8 ──► BC (base comum, PR próprio) ──┬─► E9 (P1 → P2 e P3 → P4) ──► E10
                                     ├─► E11
                                     └─► E12
```

- **A BC vai primeiro, sozinha,** com os 2 OKs, e é juntada em `por-ordem-na-casa`. As três saem dela, em ramos separados.
- **Depois da BC, nenhum arquivo de código é de duas entregas:**

| Dono | Arquivos em `apps/web/src/` |
| --- | --- |
| E9 | `photo/`, `place/`; em `records/`, tudo menos os dois arquivos da E11; em `frame/screens.ts`, a linha `foto`; `certainty/read-photo.ts`, se precisar de conserto |
| E11 | `name-check/`; em `records/`, só `VerdictBlock.tsx` e `verdict.ts` |
| E12 | `teaching/`, `model/`, `lib/app-species.ts`, `region/`, `species/`, `nearby/NearbyScreen.tsx`, `settings/SpeciesCount.tsx` e `species-count.ts` |
| E7b | `backup/`, `settings/SettingsSheet.tsx`, `storage/import.ts`, `album/covers.ts` |
| Ninguém | `package.json`, lockfile, `service-worker/`, a montagem, o resto de `storage/`, `home/`, `listening/`, `apps/legacy/`, `testes/`, `.github/` |

- Quem achar um defeito em arquivo de outra, ou de ninguém, conserta em PR próprio e pequeno, com um teste que falhava antes.
- **Arquivos de todas,** mexidos só na última parte, depois de trazer `por-ordem-na-casa`: `apps/web/README.md`, a linha de `apps/web/` no `CLAUDE.md`, `revisao-final.md`, `tests/storage/boundaries.test.ts` (lista `WRITERS`), `e2e/e7.spec.ts` (avisos provisórios que saem) e `playwright.config.ts`. Quem junta depois resolve o encontro e roda tudo de novo.
- **A E10 espera a E9** (as duas mexem em `records/`). Pode correr junto com a E11 e a E12.
- **O que se prova no encontro,** por quem juntar depois: E9 e E12, uma foto de espécie ensinada no aparelho usa a lista nova, sem recarregar. E9 e E11, a conferência não oferece foto.

## Fora do escopo

| Não entra | Até lá | Fica para |
| --- | --- | --- |
| "Colar no álbum", "Comparar os cantos", "Baixar a foto", "Apagar a foto" | aviso provisório | E10 |
| Trocar a foto da figurinha (`#imagem-album`) | aviso provisório | E10 |
| Encontro no álbum por foto | nunca entra sozinho: a pessoa cola | E10 |
| Mudar o modelo, os cortes ou as contas da foto | | fora da migração |

## Comportamento esperado

Os textos são os do código. Aqui ficam os estados que precisam ser cobertos.

### A tela de foto (`foto.js` 168 a 192; `app.js` 118, 232 a 236, 378, 493 a 513)

| Momento | O que acontece |
| --- | --- |
| "Foto" com a escuta parada | "Que bicho é este?", "Tirar uma foto" (`#tirar-foto`, câmera do aparelho), "Escolher da galeria" (`#escolher-foto`) e as dicas |
| Voltar para ela de uma tela de dentro | continua como estava. Entrar de novo recomeça |
| Escolher | "Abrindo a foto…". Não abriu: volta ao começo, com "Não consegui abrir esta foto. Tente uma em JPG ou PNG." |
| Aberta | "Enquadre o bicho", a data e o lugar. O app procura o bicho e aproxima em 420 ms (direto, com menos movimento) |
| Primeira foto do aparelho | "Preparando o olho do app: N%" enquanto o modelo desce |
| A procura falha | a foto fica, com "Arraste a foto e aproxime até o bicho encher o quadro." |
| A pessoa mexe no quadro | quem mexeu continua mandando: a procura não move mais nada |
| "Foi em outro lugar?" / "Dizer o lugar" | a folha do lugar, só para esta foto: não muda a preferência. Some se a foto já trouxe o lugar ou se vai para um registro |
| "Identificar" | "Olhando…", guarda e abre o registro no lugar da tela de foto |
| Não conseguiu olhar | "Não consegui olhar a foto. Na primeira vez, o app precisa de internet para baixar o modelo." O botão volta |
| Saiu da tela antes do fim | guarda assim mesmo e avisa "A foto está em Registros." |
| Outra foto escolhida no meio | a resposta da primeira é ignorada |

- **Quadro:** arrastar, dois dedos, roda do mouse, setas e a barra "Aproximar" (1 a 8 vezes).
- **Data:** EXIF; senão, agora (câmera); senão, a do arquivo. **Lugar:** o do registro que recebe; senão, EXIF com duas casas; senão, a preferência. O EXIF (o que a câmera escreve dentro do JPEG) é lido nos primeiros 256 KB, e um estragado vale como nenhum.
- **Tamanho:** a foto é reduzida a 1600 pontos no lado maior; `corte` tem até 1024 e `inteira`, até 1280, em JPEG 0,88.

### Guardar (`registro.js`, `receberFoto`)

- Foto primeiro, ficha depois. Registro só de foto: `origem: 'foto'`, `titulo: ''`, `duracao: 0`, `achados: []`, `resumo` (a primeira da lista, com 40% ou mais) e `parece`.
- Com destino ("Juntar uma foto"), entra no fim de `fotos` daquele registro.
- O que se guarda em `olhar` é o olhar puro, sem o lugar: até 60 espécies acima de 0,00002, com 3 algarismos, e `outros` acima de 0,01, com 4 casas.
- **Sem espaço:** "Sem espaço para guardar. Esta foto vai sumir ao fechar." A foto fica só na memória, com `id` `'solta…'`, e o registro a mostra. Se é a mudança na ficha que não cabe: "Sem espaço para guardar esta mudança."

### No registro (`registro.js` 48 a 166)

| Momento | O que acontece |
| --- | --- |
| Abrir um registro com foto ainda não olhada | "Olhando a foto…" ou a porcentagem do modelo; olha todas, guarda e mostra |
| Não conseguiu | "Não consegui olhar a foto agora. Ela ficou guardada com a gravação." Mostra o resto e tenta de novo na próxima vez |
| "Ajustar o quadro" | folha "Enquadre o bicho", no quadro guardado. "Identificar de novo" troca o recorte e o olhar e mantém a `inteira`. Falhas: "Não consegui olhar a foto." e "Esta foto não está mais no aparelho." |
| "É um anuro adulto, sim" | grava `sim: true` e mostra as mais parecidas |
| "Juntar uma foto" | a tela de foto, com o registro como destino |
| Foto e canto | "A foto e o canto combinam." e "Confirmada também pela foto.", já portados em `certainty/` |

### A câmera durante a escuta (`app.js` 232 a 240; `foto.js` 147 a 164)

- "Foto" ouvindo abre um `dialog.camera` por cima. **A gravação continua.** Mira em círculo, "Voltar", o disparo e "Lanterna", só se o aparelho tiver.
- Tirou: "Foto guardada com esta gravação.", e a miniatura aparece em `#fotos-da-sessao`. A foto só é olhada quando o registro abre.
- Negada: "O navegador não deixou usar a câmera. Libere no cadeado ao lado do endereço." Outra falha: "Não consegui abrir a câmera. Você pode juntar uma foto depois."
- **Toda saída desliga a câmera:** Voltar, Esc, disparo, câmera tomada por outro app e erro ao abrir. Se a escuta termina com a câmera aberta, ela continua aberta, como no atual: veja a dúvida 1.

## Desenho técnico

```ts
// src/photo/photo-model.ts. A Web Worker of its own, opened only on use. A failure may be tried again
export function openPhotoModel(onProgress?: (part: number) => void): Promise<void>;
export function findAnimal(picture: ImageBitmap, aim: Frame | null,
  onProgress?: (part: number) => void): Promise<Frame>;                       // melhorQuadro()
export function identify(picture: ImageBitmap, crop: OffscreenCanvas, frame: Frame,
  onProgress?: (part: number) => void): Promise<{ look: PhotoLook; photo: Photo }>;

// src/photo/framing.ts. frame: x, y in pixels of the image; z from 1 to 8
export type Frame = { x: number; y: number; z: number };

// src/photo/save-photo.ts. receberFoto(), and what the record screen changes
export type PhotoTarget = { id: number | string; lugar: Place | null; quando: number };
export function savePhoto(taken: { look: PhotoLook; photo: Photo; when: number;
  place: Place | null; target: PhotoTarget | null }): Promise<number | string>;
export function lookAtPending(record: OpenRecord, onProgress: (text: string) => void): Promise<void>;
```

- **O modelo da foto não usa `src/model/`.** `olho.onnx?v=` e `olho.json` vêm de `sharedUrl`. O service worker da E6 já guarda os dois: nada muda nele.
- **Contas iguais às de `olho.js` e `foto.js`:** vistas, média das vistas, `temperatura`, `media` e `desvio`, redução pela metade e `quadradoDoMapa`.
- **Do contrato da E8:** `addSessionPhoto`, `useListening().photos`, `saveRecording` (já guarda as fotos da sessão, depois do som), `keepLoose` e `readLoose`.
- **O registro na memória e o do banco andam juntos.** `RecordScreen` lê primeiro `readLoose`. Toda mudança grava com `changeRecord` e atualiza a cópia da memória; senão, a tela mostra a versão velha.
- **Uma foto se acha pelo `id`,** nunca pela posição: a lista da tela pode ter menos fotos que a ficha. `id` em texto é lido de `OpenRecord.photos`; hoje `RecordScreen` só lê por número.
- **Lugar só para a foto:** `PlaceSheet` ganha a opção `onChoose`; com ela, não grava a preferência nem mostra "Não usar lugar".

## BC: a base comum

**Um implementador, um PR próprio, com os 2 OKs. O que aparece na tela não muda.** Ela só troca os avisos provisórios por portas de entrada, cada uma num arquivo que a entrega seguinte preenche.

**Ler:** esta spec, a da E11 e a da E12; `app.js` 242 a 307, 386 a 392 e 455 a 495; `registro.js` 48 a 114; em `apps/web/src/`, `home/HomeScreen.tsx`, `listening/`, `records/`, `species/SpeciesRow.tsx`, `species/page/SongBlock.tsx`, `settings/SettingsSheet.tsx`.

```ts
// Entry points: until their delivery, each one only shows NOT_MIGRATED_MESSAGE
// src/photo/photograph-session.ts (E9)
export function photographSession(): Promise<void>;
// src/name-check/open-name-check.ts (E11). sci: straight to that species ("Só conferir o nome")
export function openNameCheck(sci?: string): void;
// src/teaching/open-teaching.ts (E12)
export type TeachingSound = { sound: Int16Array | Float32Array; rate: number; place: Place | null };
export function openTeaching(sci?: string | null, sound?: TeachingSound): void;
export function openTaughtList(): void;

// src/listening/pick-sound-file.ts. #arquivo stays in HomeScreen, always mounted
/** Opens the chooser; the file goes to receive. Default: analyzeFile. Lasts until the next pick. */
export function pickSoundFile(receive?: (file: File) => void): void;

// src/listening/save-recording.ts. saveRecording() is made of these, with no change
export function describeRecording(ended: Ended): Promise<{ record: RecordData; wav: Blob }>; // stores nothing
/** null: no room, and the person was told. Does not count, keep loose nor open. */
export function storeRecording(made: { record: RecordData; wav: Blob }): Promise<number | null>;

// src/lib/download.ts. baixar() of app.js, for E12 and E10
export function download(file: Blob, name: string): void;

// src/records/verdict.ts (E11)
export type Verdict = { texto: string; sci: string | null; bate: 'sim' | 'talvez' | 'nao';
  motivo: string; qual: string | null; outra: string | null };
export function verdictOf(record: RecordData): Verdict | null;                 // until E11: null
```

- **`HomeScreen`:** "Conferir um nome" e "Ensinar um canto" chamam as portas **sem fechar a folha**, como o atual: quem abre troca o conteúdo. Até lá, a porta fecha e avisa.
- **`SpeciesRow`** ganha `pick?: { marks: Record<string, string>; onPick(): void }`: a linha escolhe em vez de abrir a página, com as marcas `data-dito` e `data-era` no lugar de `data-sci`.
- **`RecordBody`** é dividido em `PhotoBlock.tsx`, `SongPart.tsx` e `VerdictBlock.tsx` (vazio até a E11). O único `notYet` vira uma ação por botão: `paste`, `compare`, `download`, `remove` (E10), `adjustPhoto(id)`, `confirmFrog(id)`, `addPhoto` (E9) e `teach`, que já chama `openTeaching` com o som e, do veredito, `bate !== 'nao' ? sci || qual : null`.
- **`isOwn`** volta a ter a regra do atual: um registro com `conferir` não é da pessoa.
- **`SongBlock`:** "Ensinar este canto" chama `openTeaching(sci)`; ouvindo, "Pare a escuta antes de ensinar." **`SettingsSheet`:** "O que eu ensinei" chama `openTaughtList()`. Se a E7b ainda não foi juntada, combinar com ela: é o único arquivo das duas.

**Pronto quando:** tudo da E8 passa sem mudar nenhuma cena de `fidelity`; `saveRecording` dá as mesmas fichas; `pickSoundFile` entrega o arquivo ao último destino pedido, e desistir do seletor não deixa o destino valer para o "Abrir uma gravação" seguinte; nenhuma tela importa `NOT_MIGRATED_MESSAGE` por causa de foto, conferir ou ensinar.

## Partes e contratos da E9

**Ordem:** P1 → P2 e P3 ao mesmo tempo → P4. A P1 cria os arquivos de fronteira com a assinatura final.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | O olho | `src/photo/photo-model.ts`, `photo-worker.ts`, `framing.ts`, `exif.ts`, `open-photo.ts`; `tests/photo/` desses | BC |
| P2 | Tela de foto, câmera e lugar da foto | `src/photo/PhotoScreen.tsx`, `FrameCanvas.tsx`, `CameraDialog.tsx`, `photograph-session.ts`, estilos; `src/place/`; a linha `foto` de `src/frame/screens.ts`; os testes deles | P1; contrato da P3 |
| P3 | Guardar e o registro | `src/photo/save-photo.ts`; `src/records/`, menos os arquivos da E11; os testes deles; `e2e/records.spec.ts` | P1; `FrameCanvas` da P2 |
| P4 | Juntar e provar | `e2e/photo.spec.ts`, `e2e/fidelity/e9.fidelity.ts`; os arquivos de todas; consertos na E9 | P2, P3 |

### P1: o olho

**Ler:** `olho.js` inteiro; `foto.js` 1 a 140; `juntar.js`; em `apps/web/`, `src/certainty/read-photo.ts`, `src/model/worker.ts`, `tests/model/legacy-song-model.ts`.

**Pronto quando:** com os mesmos pontos de imagem, as duas saídas do modelo e o `olhar` guardado são iguais aos do atual, número por número; `quadradoDoMapa` também, com mapa vazio, mancha na borda, foto em pé e deitada; EXIF com data, com lugar nos quatro hemisférios, sem nada e cortado; uma falha ao baixar o modelo deixa tentar de novo, sem recarregar.

### P2: as telas

**Ler:** `foto.js` 113 a 192; `app.js` 110 a 120, 232 a 240, 405 a 412 e 493 a 513; `estilo.css` 67, 75, 215 a 224, 240, 252, 258 e 277; `index.html`, os dois `input`.

**Pronto quando:** cada linha da tabela da tela de foto tem teste; o quadro anda igual com dedo, roda, setas e barra; a câmera desliga em cada saída da lista; a escuta continua com a câmera aberta, e o som não perde blocos; a folha do lugar não muda a preferência; foco e leitor de tela acompanham.

### P3: guardar e o registro

**Ler:** `registro.js` inteiro; em `apps/web/`, `src/records/`, `src/listening/save-recording.ts`, `src/storage/write.ts`, `src/certainty/read-record.ts`.

**Pronto quando:** as fichas e as fotos são iguais às do atual, fora `id` e horários; registro do banco e registro solto passam por todas as ações; falta de espaço provocada na foto e na ficha; uma foto que falha entre duas não troca a ordem nem o alvo dos botões; mudar o lugar refaz a lista sem olhar de novo.

### P4: juntar e provar

**As fotos dos testes** são `testes/fotos/boana_boans.jpg` e `lagarto.jpg`, que já estão no repositório. A câmera é falsa, igual nos dois apps, com uma imagem parada. **Nenhuma foto nova.**

**Cenas de `e9.fidelity.ts`,** em 390×844 e 1280×800: começo; enquadrando, antes e depois de achar; com e sem lugar; modelo em 40%; falha ao olhar; registro só de foto com nome, com dúvida, "Parece mais…" e girino; registro com canto e foto, combinando e não; "Ajustar o quadro"; folha do lugar da foto; câmera aberta, com e sem lanterna; miniatura durante a escuta. Começo, enquadrar e câmera também em 320×568, 844×390 e luz vermelha.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` (E2 a E9) passam, com o resultado no PR. `testar_regras.mjs` e `testar_app.mjs` também.
2. Os trechos de foto de `testar_app.mjs` (linhas 120 a 130 e 140) passam no app novo, fora o que é da E10.
3. **Mesma foto, mesmo registro,** nos dois apps, com e sem lugar. JPEG se compara pela imagem aberta, não pelos bytes.
4. O registro com foto guardado pelo novo abre no atual, na mesma porta, e o contrário; o atual o exporta.
5. Sem internet, depois de uma primeira foto: tira, olha, guarda e mostra.
6. Nenhum pedido sai com foto ou lugar, conferido com a rede gravada. Nada disso vai para o `console`.
7. Os revisores percorreram `foto.js`, `olho.js` e `registro.js` procurando estado sem teste.
8. Nenhuma cena com tolerância maior ou pedaço escondido. O PR só mexe em arquivos da E9 e nos de todas.

**Não dá para provar aqui,** e fica para o teste final em Android e iPhone: câmera e lanterna de verdade junto com o microfone, foto HEIC e o que o seletor do celular tira do EXIF.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Câmera ligada depois de sair | teste em cada saída, e a luz do aparelho conferida à mão |
| Abrir a câmera parar o microfone | teste com a escuta correndo; no iPhone, teste final |
| Foto perdida | foto primeiro, ficha depois; a da sessão, depois do som; veja a dúvida 1 |
| Memória em aparelho simples | `ImageBitmap` fechado depois do uso; endereços `blob:` devolvidos ao sair |
| Ponto exato de um bicho ameaçado | o lugar do EXIF fica só no aparelho, com duas casas, como no atual |

## Dúvidas e respostas

Nada trava a E9. Resolvido copiando o atual, para a P4 passar a `revisao-final.md`:

1. **A escuta termina com a câmera aberta** (15 minutos, ou o microfone tomado). O atual diz "Foto guardada com esta gravação.", mas a foto se perde. **Não copiado,** porque é perda de dado: a foto tirada depois do fim é guardada como registro só de foto, ainda não olhado, com "A foto está em Registros.". O texto já existe.
2. **Foto juntada a um registro cuja ficha não pôde ser gravada:** a foto fica no aparelho sem ninguém apontar para ela. Igual ao atual.
3. **"Ajustar o quadro" não atualiza `parece`,** só `resumo`: a lista de Registros pode continuar dizendo "Não parece um anuro". Defeito copiado.
4. **Abrir um registro com fotos pendentes apaga `resumo`.** No atual só acontece em registro com canto, que não o usa. Copiado, menos no registro só de foto da dúvida 1: nele, olhar a foto preenche `resumo` e `parece`, como `savePhoto`.
5. **Com uma foto não olhada antes de outra,** os botões do atual contam pela lista filtrada e mexem na foto errada. **Não copiado,** porque troca o recorte de outra foto: aqui vale o `id`.
