# E7b: Importar o arquivo do álbum

**Situação:** validada, pronta para desenvolver depois da E7
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md)). O momento da importação é o da SN-5
**Base:** `por-ordem-na-casa` com a E7. Escrita sobre `feat/site-novo-e7`, commit `b2bd28e`, ainda em revisão: conferir os nomes ao começar. "Linhas" são de `apps/legacy/`, versão 10.2
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual", "Importar o álbum (E7b)" e "Dados guardados no navegador", da spec geral
**Contrato do arquivo:** "Formato do arquivo, versão 1" e "Obrigações de quem importa", da [spec de exportar](../2026-12-31-exportar-album/spec.md). Se esta spec discordar, vale aquela
**Corre junto com:** a [E8](../2026-12-31-site-novo-e8/spec.md). Veja "Onde a E7b e a E8 se encontram"

## Objetivo

Trazer para o app novo o que está num arquivo criado por "Exportar meu álbum". Serve para mudar de aparelho, recuperar o que se perdeu e testar com um álbum de verdade. **Para a troca do site não é preciso importar:** o app novo abre o mesmo banco.

**A regra dos dados:** importar só acrescenta ou completa o que está vazio. Nada que já está no aparelho é apagado, trocado ou renumerado. Um arquivo ruim não muda nada.

**A regra do que aparece:** a tela não tem modelo no site atual. Ela copia a folha, os botões e o tom de `album-export-ui.js`. Os textos novos estão aqui e vão para `revisao-final.md`.

## Fora do escopo

| Não entra | Fica para |
| --- | --- |
| Exportar | E10 |
| Treinar de novo uma espécie com lições importadas; mostrar espécies ensinadas | E12 |
| Importar no site atual; mudar o formato do arquivo | não será feito |
| Abrir a pasta que o computador tirou do `.zip` | não será feito: a tela pede o `.zip` |
| Testar com arquivo de iPhone e Android de verdade | teste final. O arquivo nunca vai para o repositório |

## Comportamento esperado

### Onde fica

Em Ajustes, o botão "Importar um álbum" (`data-importar`), logo abaixo de "Exportar meu álbum", com o mesmo estilo. É o único lugar: o fim do Álbum continua igual ao atual.

Enquanto o app escuta: a folha fecha e aparece "Pare a escuta antes de importar."

### As folhas

| Passo | Título | O que aparece |
| --- | --- | --- |
| 1. Escolher | "Importar um álbum" | "Traz o que está num arquivo feito em “Exportar meu álbum”. Nada do que já está aqui é apagado." / "Se você continua neste mesmo navegador, não precisa importar: seu álbum já está aqui." / "Importe só um arquivo seu ou de alguém em quem você confia." / botão cheio "Escolher o arquivo" / "Se o álbum veio em partes, escolha todas juntas." |
| 2. Conferir | "Conferindo o arquivo" | barra e "Cancelar" |
| 3. O que há | "O que há no arquivo" | a data da cópia; uma linha por tipo, como "34 encontros no álbum, 30 novos"; os avisos que couberem (abaixo); "Importar" e "Fechar". Sem nada novo: "Tudo o que está neste arquivo já está aqui." e só "Fechar" |
| 4. Guardar | "Importando" | "Deixe esta tela aberta." e a barra sem número. Sem "Cancelar": é uma gravação só |
| 5. Fim | "Pronto" | o que entrou, o que já estava aqui e o que faltou; "Fechar" |

- Contagens como em `summaryLines` e `missingNotice` (`album-export-ui.js`), com singular e plural. Zero não aparece.
- O campo de arquivo aceita vários: `accept=".zip,application/zip"`, `multiple`. O nome do arquivo não vale nada: quem decide é o `backup.json`.
- Fechar a folha nos passos 1 a 3 interrompe tudo, sem nada gravado. No passo 4, fechar só esconde a folha: a gravação termina, e um recado diz "Álbum importado." ou que não deu.
- Uma resposta atrasada nunca desenha por cima de uma folha que a pessoa já deixou.

### Avisos do que não entrou

| Caso | Texto |
| --- | --- |
| Falta uma parte | "Falta a parte 2 de 3. Os sons e as fotos dela não entram agora. Quando achar o arquivo, importe de novo: só entra o que falta." |
| O arquivo já dizia que algo faltou (`missing`) | "Quando o arquivo foi feito, não deu para ler 1 gravação." |
| Item com dado estragado | "1 registro estava estragado no arquivo e ficou de fora." |
| Item que entrou sem um campo dispensável | "1 encontro entrou sem um dado que estava estragado." |
| Lições de espécie que já foi ensinada aqui | "Os cantos ensinados de *Boana faber* ainda não entram, porque você já ensinou esta espécie aqui. Guarde o arquivo para importar de novo mais tarde." |

### Erros, todos sem mudar nada

| Caso | Texto |
| --- | --- |
| Não é um arquivo do Coaxo | "Este não é um arquivo do Coaxo. Escolha o .zip feito em “Exportar meu álbum”." |
| `version` maior que 1 | "Este arquivo é de uma versão mais nova do Coaxo." |
| Cortado, tamanho ou CRC errado, comprimido, com senha, caminho estranho | "O arquivo está incompleto ou foi mudado. Exporte de novo no aparelho de origem. Nada foi importado." |
| Partes de cópias diferentes (`exportId`) escolhidas juntas | "Estes arquivos são de cópias diferentes. Importe uma cópia de cada vez." |
| Sem espaço | "Não há espaço neste aparelho para tudo isto. Nada foi importado." Se há partes: "Tente uma parte de cada vez." |
| Banco fechado ou outra falha | "Não consegui importar. Nada mudou no seu álbum. Feche as outras abas do Coaxo e tente de novo." |
| O código da tela não baixou | recado: "Não consegui abrir a importação. Confira a internet, feche o app e abra de novo." |

"Nada foi importado" só pode aparecer depois de a transação ter sido desfeita de fato.

### O que é novo e o que já existe

Vale a tabela de "Obrigações de quem importa". Os detalhes que ela deixa abertos:

- **Duas fichas com a mesma identidade existem de verdade** (abrir o mesmo arquivo de som duas vezes dá os mesmos `quando`, `origem`, `duracao` e `titulo`). Elas casam na ordem da chave: a 1ª do arquivo com a 1ª daqui, a 2ª com a 2ª. As que sobram no arquivo entram. Vale também para encontros e lições.
- **Ficha que já existe:** não muda nada nela. Som que falta aqui e veio no arquivo entra. A foto de mesma posição é considerada a mesma, ainda que o quadro tenha sido ajustado. Foto daqui com número não é trocada, e foto a mais no arquivo não entra.
- **Foto sem ficha** (da figurinha ou só de um encontro): casa por tamanho e CRC-32 de `corte` e `inteira`. Sem par, entra.
- **Só uma das duas imagens pôde ser lida:** ela vale para as duas. Nenhuma: a ligação fica vazia.
- **O registro foi apagado aqui** e está no arquivo: volta como novo. É o que "recuperar" quer dizer, e a folha mostra a contagem antes.
- **Ordem:** os registros novos ganham números novos, na ordem das chaves do arquivo. Como a lista segue o número, aparecem no alto de Registros, mesmo os antigos.

### Partes em momentos diferentes

Cada parte traz o texto inteiro, mas só os seus sons e fotos. Importar a parte 1 cria todos os registros; a parte 2, outro dia, completa os sons e as fotos. **O `importBatch` da E7 não sabe completar uma ligação depois**, e sem isso as fotos da parte 2 ficariam perdidas. Por isso ele ganha `links` (abaixo). Um vazio só é preenchido quando:

- o som: a ficha daqui não tem som;
- a foto de um registro: o `id` daqui é um texto (`'solta…'`);
- `gravacao` ou `foto` de um encontro: não existe, é um texto ou aponta para um número que não está mais no banco.

Uma transação para tudo o que foi escolhido de uma vez. Qualquer ordem das partes dá o mesmo conteúdo.

### Preferências e figurinhas

- Só as chaves `lugar`, `sensibilidade`, `vermelha`, `teste`, `pais`, `escopo` e `capas`, com valor aceito pelo app. `coaxo-fotos` (região guardada) nunca entra: os arquivos dela não vieram.
- Uma preferência só entra se a chave **não existe** aqui. `null` guardado quer dizer que a pessoa escolheu "sem lugar": fica.
- `capas` se junta por espécie: entra a que falta aqui, com o número novo da foto. Se a foto não veio, a capa não entra agora.
- Isto fica no `localStorage`, fora da transação: grava depois de o banco confirmar. Se falhar, o álbum está salvo, e importar de novo completa.
- Ao terminar: o álbum em memória é relido do banco (`changeAlbum`), e um lugar novo refaz a conta da região. Registros e Álbum mostram o que entrou sem recarregar.

## Desconfiar do arquivo

Ele pode vir de qualquer pessoa. **Problema de estrutura** recusa o arquivo todo. **Problema num item** deixa só o item de fora, contado no resumo; se o campo ruim é dispensável (`certeza`, `lugar`, um dos `momentos`), sai só ele, e o item entra. A própria exportação pode ter gravado um número inválido como `null`, e o resto do álbum não pode se perder por isso.

**Estrutura:** só ZIP sem compressão, sem senha, sem ZIP64, sem "data descriptor"; diretório central e cabeçalhos de acordo; entradas que não se repetem nem se sobrepõem; caminhos em ASCII, sem `..`, sem `\` e sem `/` no começo; `backup.json` de até 200 MB (escolhido); só o que está em `files` é lido, com `bytes` e `crc32` conferidos em pedaços de 4 MB. Cada `{ "$file": … }` aponta para uma entrada de `files`. Se só falta a mídia de outra parte, não é erro.

**Itens.** Três defeitos do app atual fazem esta conferência proteger também quem voltar para ele depois de importar. Lidos no código, não vistos num aparelho:

| Campo | O que aceitar | Por quê |
| --- | --- | --- |
| `certeza` do encontro | `pct` de 0 a 100 e `texto` entre as quatro frases do app | O atual escreve `certeza.texto` e `gravacao` como HTML (`album.js` 162): um arquivo feito de má-fé rodaria código na página |
| `momentos` do achado | pares de números finitos | o atual os escreve como HTML (`registro.js` 84, `data-ir`) |
| `como` | `canto`, `foto`, `canto e foto` ou `visto` | o atual chama `.includes` nele |
| `achados` da ficha | uma lista | sem ela, a lista de Registros do atual não abre |
| `ensinadas` | `pesos` com 1.280 números finitos e `vies` finito quando `estado` é `sabe`; `am` número; `parecidas`, `pontos`, `creditos` e `gemeas` listas, se existirem; `ficha` um objeto | um item estragado impede o app atual de **abrir** (`montarEspecies`, `app.js`) |
| `x` da lição | números finitos, com tamanho múltiplo de 1.280 e maior que zero | usado no treino |
| `lugar` | `null`, ou `nome` em texto, `lat` de -90 a 90 e `lon` de -180 a 180 | mapas e contas |
| `quando`, `duracao`, `taxa` | finitos e não negativos; `taxa` de 8.000 a 192.000 | datas e som |
| tipo do `Blob` | `audio/wav`, `image/jpeg`, `image/png`, `image/webp`; outro vira `application/octet-stream` | nunca um HTML ou SVG guardado como foto |

- A P1 percorre `album.js`, `registro.js`, `app.js` e `ensino.js` e confere **todo** campo guardado que o atual põe na tela sem `limpo`. A tabela é o que já se achou, não o limite.
- Campo que o app não conhece fica como veio, menos `__proto__`, `constructor` e `prototype`, tirados em qualquer profundidade.
- **`olhar.versao`** sai do app atual como texto (`'2026-12-29'`, de `olho.json`), e `gerar_exemplo.mjs` o escreve como o número `1`. **Não importa:** nenhum código lê o campo (`foto.js` 54 só escreve), e a spec de exportar não pede tipo para ele. Aceita texto ou número e guarda como veio. O exemplo não muda. Quem acerta o tipo em `types.ts` é a E8.
- Nada do conteúdo vai para o `console`, para um endereço ou para fora do aparelho.

## Desenho técnico

```ts
// src/backup/crc32.ts
export function crc32Of(file: Blob, signal?: AbortSignal): Promise<string>;      // 8 hex digits

// src/backup/zip-reader.ts. Entries are slices of the file: nothing is loaded in memory
export function readZip(file: Blob): Promise<Map<string, { file: Blob; crc32: string }>>;

// src/backup/validate.ts
export class BackupError extends Error {
  reason: 'not-a-backup' | 'newer-version' | 'damaged' | 'different-exports' }
/** What the file says, with its numbers still those of the other device. */
export type ValidBackup = {
  createdAt: number; parts: { total: number; present: number[] };
  records: { key: number; value: Omit<RecordData, 'fotos'>; photos: RecordPhoto[];
    sound: Blob | 'other-part' | 'missing' | null }[];                 // null: it never had one
  photos: { key: number; value: Photo | null; waiting: boolean;
    print: { corte: string; inteira: string } }[];                     // "bytes-crc32" of each
  encounters: { key: number; value: EncounterData }[];
  lessons: LessonData[]; taught: TaughtSpecies[];
  preferences: Partial<Preferences>; covers: Record<string, number | 'app'>;
  missing: { store: StoreName; key: IDBValidKey }[];
  leftOut: Partial<Record<StoreName, number>>;                         // damaged items
  trimmed: Partial<Record<StoreName, number>>;                         // came in without a field
};
export function validateBackup(files: Blob[], options: { signal: AbortSignal;
  onProgress(part: number): void }): Promise<ValidBackup>;

// src/backup/merge-plan.ts
export type Current = Awaited<ReturnType<typeof readEverything>> & {
  prints: ReadonlyMap<number, { corte: string; inteira: string }> };
export type MergePlan = { batch: ImportBatch; counts: PlanCounts;
  lessonsLeftOut: string[];                                            // scientific names
  covers: Record<string, Link | 'app'>; preferences: Partial<Preferences> };
export function planMerge(backup: ValidBackup, current: Current): MergePlan;     // pure

// src/backup/apply.ts
/** CRC only of the photos here with the size of one in the file. */
export function readCurrent(backup: ValidBackup): Promise<Current>;
/** Reads the database again and plans again: what was shown may be old by now. */
export function applyBackup(backup: ValidBackup): Promise<ImportSummary>;

// src/storage/import.ts: ImportBatch gains
  /** Fills only what is empty now; otherwise the whole call fails. */
  links: { recordPhotos: { record: number; index: number; photo: Link }[];
    encounters: { encounter: number; record?: Link; photo?: Link }[] };

// src/album/covers.ts
/** Adds the ones of species without a cover here. */
export function addCovers(covers: Record<string, number | 'app'>): void;
```

- **`importBatch` confere de novo, dentro da transação,** que cada vazio de `links` ainda está vazio. Lê, muda e grava na mesma transação, e os outros campos ficam.
- Dentro da transação não se espera nada que não seja do banco: todos os `Blob` já foram conferidos.
- **Lições:** se a espécie não está em `ensinadas` nem em `licoes` daqui, entram as lições e o item de `ensinadas`. Se está, só se contam as que já existem; as novas ficam de fora, com o nome no aviso. Um item de `ensinadas` estragado fica de fora, e as lições dele entram.
- A tela entra por `import()`, no toque, como a exportação do atual. `src/backup/` não importa nada de tela.

## Partes e contratos

**Ordem:** P1 e P2 ao mesmo tempo → P3 → P4. Um ramo para cada parte, a partir do ramo da E7b. A P2 trabalha com `ValidBackup` feitos à mão, pelo contrato acima.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | Ler e desconfiar | `src/backup/crc32.ts`, `zip-reader.ts`, `validate.ts`; `tests/backup/` desses três; `tests/backup/make-zip.ts` (monta arquivos ruins na memória) | validação e E7 |
| P2 | Decidir e gravar | `src/backup/merge-plan.ts`, `apply.ts`; `src/storage/import.ts`; `src/album/covers.ts`; os testes deles; a parte de `importBatch` em `e2e/storage.spec.ts` e `storage-swap.spec.ts` | validação e E7 |
| P3 | A tela | `src/backup/ImportSheet.tsx`, `import-texts.ts`; `src/settings/SettingsSheet.tsx`; `tests/backup/import-sheet.test.ts`, `tests/settings/settings-sheet.test.ts`; as cenas de Ajustes de `e2e/fidelity/e3.fidelity.ts` | P1, P2 |
| P4 | Juntar e provar | `e2e/import.spec.ts`; documentos comuns; consertos em arquivos da E7b | P3 |

### P1: ler e desconfiar

**Ler:** a spec de exportar, de "Formato do arquivo" ao fim das obrigações; `album-export.js` e `zip-writer.js` inteiros; `testes/gerar_exemplo.mjs`; `album.js` 33 a 53 e 148 a 169; `registro.js` 16 a 113; `app.js` 73 a 85; `src/storage/types.ts`.

**Pronto quando:**

- `exemplos/backup-v1.zip` é lido com as contagens dele, o item de `missing` e textos com `<b>` sem mudança;
- cada linha das duas listas de "Desconfiar do arquivo" tem um arquivo ruim no teste, com o resultado esperado: recusado, só o item de fora ou só o campo de fora;
- arquivos de verdade do `album-export.js`, em 1 e em 3 partes (limite de tamanho reduzido no teste), são aceitos, em qualquer ordem;
- um arquivo de 500 MB é conferido sem ler mais que um pedaço por vez (o teste conta os bytes pedidos ao `Blob`); cancelar para no pedaço seguinte.

### P2: decidir e gravar

**Ler:** "Obrigações de quem importa"; `src/storage/` inteiro; `gravacoes.js`; `album.js` 33 a 53 e 190; `registro.js` 142 a 159; `tests/album/album-store.test.ts`.

**Pronto quando:**

- cada linha de "O que é novo e o que já existe" e de "Partes em momentos diferentes" tem teste;
- o mesmo banco exportado e importado dá zero itens novos, inclusive com fichas gêmeas, foto com quadro ajustado e encontro com ligação quebrada;
- importar 1, 2 e 3, 3, 1 e 2 com pausas, ou todas juntas, dá o mesmo conteúdo e as mesmas ligações, fora os números;
- falha forçada em cada loja, na última escrita e por falta de espaço: as seis tabelas e o `localStorage` iguais, byte por byte, aos de antes;
- `links` recusa, e desfaz tudo, quando o vazio já foi preenchido;
- com 5.000 registros e 10.000 encontros inventados, o plano sai em menos de 2 s no computador.

### P3: a tela

**Ler:** `album-export-ui.js` e `testes/testar_exportar_tela.mjs`; `app.js`, `exportar` e `folhaAjustes`; `src/frame/sheet.tsx` e `toast.tsx`; `src/settings/`.

- **Cenas de Ajustes do `fidelity`:** o atual não tem o botão. O teste põe um botão igual no atual, no mesmo lugar, antes de comparar. Assim o resto da folha continua comparado, sem esconder nada nem subir a tolerância.

**Pronto quando:** cada passo, aviso e erro das tabelas tem teste; fechar a folha em cada passo faz o que está escrito; textos do arquivo com `<b>` e `<img onerror>` aparecem como texto; o foco, o leitor de tela e as medidas 320×568 e 1280×800 funcionam como na folha de exportar; dois toques em "Importar" importam uma vez.

### P4: juntar e provar

**Pronto quando:** passam os critérios abaixo, e o encontro com a E8 foi conferido por quem juntou por último.

## Onde a E7b e a E8 se encontram

As duas saem da E7, correm juntas e gravam no banco. **Nenhum arquivo de código tem dois donos**, e quem quiser mudar algo do outro lado fala com o coordenador.

| Lugar | E7b | E8 |
| --- | --- | --- |
| Banco | `src/storage/import.ts` | `src/storage/types.ts`. `write.ts`, `db.ts` e `read.ts` não mudam em nenhuma das duas |
| Álbum | `src/album/covers.ts` | `src/album/count-encounters.ts` (novo) |
| Ajustes | `src/settings/` | não mexe |
| Som e telas | não mexe | `src/listening/`, `src/model/`, `src/home/`, `src/records/`, `src/songs/`, `src/frame/`, `src/region/`, `src/lib/` |
| Testes | `import.spec.ts`, `storage.spec.ts`, `storage-swap.spec.ts`, `e3.fidelity.ts` | os outros `e2e/`, `conditions.ts`, `playwright.config.ts`, `stored-data.ts` |
| `package.json`, lockfile, `service-worker/`, montagem | ninguém | ninguém |
| `tests/storage/boundaries.test.ts` | deixa `src/backup/apply.ts` importar `import.ts` | deixa `save-recording.ts` e `count-encounters.ts` importarem `write.ts` |
| `README.md`, `CLAUDE.md`, `revisao-final.md` | na última parte de cada uma; a segunda a juntar resolve | |

- Os testes novos da E7b esperam `body[data-pronto], body[data-place-ready]`: a E8 tira o segundo.
- **Quem juntar por último** liga `isListening()` (`src/lib/listening.ts`, da E8) ao botão de importar e prova: ouvindo, o botão só dá o recado, e a gravação continua e é guardada; depois de importar 3 espécies, ouvir uma delas conta mais um encontro na figurinha certa; um registro guardado pela E8 é exportado pelo atual e reconhecido pela E7b como já existente; gravar numa aba enquanto outra importa guarda as duas coisas.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` passam, com o resultado no PR. `testar_exportar.mjs`, `testar_exportar_tela.mjs` e `testar_exemplo.mjs` também.
2. O exemplo entra num navegador limpo com as contagens certas. Uma segunda vez, e exportar e importar no mesmo navegador, dão **zero itens novos**.
3. Depois de importar, o **app atual**, na mesma porta, abre, lista os registros, mostra o álbum e cada figurinha, toca os sons e exporta. O arquivo que ele exporta, importado de novo, não traz nada novo.
4. Nenhum arquivo recusado nem importação interrompida muda um byte do banco ou do `localStorage`.
5. Um arquivo com código escondido em cada campo de texto não o executa, nem no app novo nem no atual.
6. Os revisores percorreram `album-export.js` e a tabela de igualdade linha por linha.
7. O PR não traz arquivo de álbum, som ou foto além do exemplo que já existe, e não muda `apps/legacy/`, `testes/`, `.github/`, `package.json` nem os arquivos da E8.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Apagar ou trocar o que a pessoa tem | `importBatch` só acrescenta ou preenche vazio, e confere isso dentro da transação |
| Álbum pela metade | uma transação; o recado de sucesso só depois do `complete` |
| Fotos perdidas quando as partes vêm em dias diferentes | `links` |
| Arquivo malicioso, ou que impede o app atual de abrir depois de uma volta | as listas de "Desconfiar do arquivo", testadas também no app atual |
| Duplicar registros | identidade casada na ordem; "zero itens novos" é critério de aceite |
| Arquivo grande derrubar o navegador do celular | fatias e pedaços de 4 MB. O `backup.json` com muitas fotos é só texto. Em celular, não foi medido: teste final |
| Expor lugar, voz ou foto | nada sai do aparelho nem vai ao repositório |

## Dúvidas e respostas

Nada em aberto. O que foi decidido sem perguntar está em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md), em "E7b e E8".
