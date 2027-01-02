# E12: Ensinar um canto

**Situação:** validada, pronta para desenvolver depois da E8 e da base comum
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E8 e a BC, a base comum descrita na [spec da E9](../2026-12-31-site-novo-e9/spec.md). Escrita sobre a E8 implementada, commit `1ce4fc0`, ainda em revisão: conferir os nomes ao começar. "Linhas" são de `apps/legacy/`, versão 10.4
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual" e "Dados guardados no navegador", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)
**Corre junto com:** a E9 e a [E11](../2026-12-31-site-novo-e11/spec.md). Quem mexe em quê está na spec da E9, em "Ordem e divisão"

## Objetivo

A pessoa ensina um canto no próprio aparelho: escolhe a espécie, diz de quem é o som, o app confere, aprende e passa a reconhecer. Também vê, apaga e baixa o que ensinou. E o app novo passa a usar o que já tinha sido ensinado no atual.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`, e a dúvida vira uma linha em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md).

**A regra do som:** a lição guarda 1.280 números por trecho, nunca o áudio. Som de outra pessoa não é gravado no aparelho de jeito nenhum.

## Fora do escopo

| Não entra | Até lá | Fica para |
| --- | --- | --- |
| Exportar o álbum, com as lições | aviso provisório | E10 |
| Juntar no computador o que foi ensinado | `ensinar.py` já lê o arquivo | fora da migração |
| Mudar cortes, contas ou `contraste.bin` | | fora da migração |
| Cancelar um treino no meio | o atual não tem | |

## Comportamento esperado

Os textos são os de `ensino.js`. Aqui ficam os estados que precisam ser cobertos.

### Por onde se entra

| De onde | O que abre |
| --- | --- |
| "Mais", "Ensinar um canto" | escolher a espécie. A folha é trocada, sem fechar |
| Página da espécie, "Ensinar este canto" | "De onde vem o som?". O botão não existe para as que o app já sabe bem. Ouvindo: "Pare a escuta antes de ensinar." |
| Registro, "Ensinar com esta gravação" | escolher, já com o som na mão; do resultado de uma conferência que não deu "não", vai direto à espécie |
| Ajustes, "O que eu ensinei" | a lista |

### A conversa (`ensino.js` 24 a 72)

| Folha | Regra |
| --- | --- |
| "Ensinar um canto" | qualquer espécie do mundo; 3 letras; até 25; as que o app já conhece bem por último. Nada: "Não achei. Tente o nome científico." |
| "Este canto o app já sabe" | 10 amostras ou mais, e não ensinada aqui. Para por aí |
| "De onde vem o som?" | "Eu ouvi ou gravei" (`minha`), "com autorização" (`autorizada`), "sem autorização" (`falta`). Diz quantas gravações já foram dadas |
| "Falta o sim do dono" | "Pedir autorização" compartilha o convite; sem isso, copia; sem isso, mostra o texto para copiar. "Só conferir o nome" chama `openNameCheck(sci)`, da E11. **Nada é aprendido** |
| "De quem é?" | só para `autorizada`. Vazio: "Escreva o nome de quem gravou." |
| "Agora, o canto" | ouvir ou abrir um arquivo. Com o som já na mão, pula |

### O som da lição (`app.js` 182 a 184, 243 a 250 e 264)

| Som | No aparelho | Lugar |
| --- | --- | --- |
| `minha`, pelo microfone | vira registro comum, **sem contar no álbum** e sem abrir. Sem espaço: o recado da E8, e a lição continua | usado para ouvir; vai na lição |
| `minha`, por arquivo | nada | nenhum |
| `autorizada`, de qualquer jeito | nada | nem para ouvir, nem na lição |
| De um registro já guardado | nada novo | o do registro, se foi pelo microfone e é `minha` |

A escuta acontece na primeira tela, sem "Foto"; ao parar, a folha abre por cima dela. Cancelar, ou parar antes de 2 s, não guarda lição.

### Conferir e aprender (`ensino.js` 76 a 135; `licoes.js`; `aprender.js`)

| Momento | O que acontece |
| --- | --- |
| "Conferindo o canto" | até 90 janelas de 3 s, espalhadas pelo som inteiro, com barra |
| Só fala ou música | "Não aprendi com este som" |
| Soa como outra, ou não parece anuro | "Fiquei em dúvida": "Não usar este som" ou "Tenho certeza, pode aprender" |
| Combina | aprende direto |
| "Aprendendo" | grava a lição, junta as que soam iguais e, com 3 diferentes, treina e testa |
| Menos de 3 diferentes | "Guardei este canto", com quantas faltam, e o aviso de que algumas contam como uma só |
| Aprendeu (`sabe`) | "Aprendi …", com o resultado do teste. A partir daqui o app a reconhece |
| `sabia` / `ainda nao` | "Eu já reconhecia" / "Ainda não aprendi" |
| O som novo enganava outra ensinada aqui | a outra reaprende. Se não der mais para separar: "Este canto é parecido demais com o de …" |
| Falha ao ouvir / ao aprender | "Não consegui conferir" / "Não consegui aprender agora". A lição já gravada fica |

Só com `sabe` os pesos são guardados e usados.

### O que muda no resto do app

Uma espécie ensinada aqui entra no fim da lista do app, ou soma ao que ele já sabia dela. Aparece, **sem recarregar**, em: escuta e arquivo, "Por perto" (primeiro na lista do lugar), busca, página da espécie ("que você ensinou", os créditos, a frase "Você já deu…"), álbum, registros, foto, conferir um nome e a conta de espécies em Ajustes. Não depende do "tem anuro?", e a nota não tem teto.

Ao abrir o app, o mesmo vale para o que está guardado, inclusive o que foi ensinado no atual. Se a leitura de `ensinadas` falhar, o app abre sem nenhuma.

### "O que eu ensinei" (`ensino.js` 137 a 155)

- Lista por nome científico, com quantas gravações e o estado. Vazia: "Ainda nada. …".
- "Apagar", depois "Apagar mesmo": apaga as lições e o que foi aprendido, tenta de novo as que estavam em `ainda nao` e volta à lista.
- "Baixar o que ensinei": `coaxo-ensinei-AAAA-MM-DD.json`, com `{ coaxo: 1, licoes }`, números em 16 bits e o lugar com uma casa.

## Desenho técnico

```ts
// src/model/messages.ts, two more tasks in the same queue, and { lesson: number } as progress
group: { data: { lessons: Float32Array[] }; value: number[][] };
learn: { data: { lessons: Float32Array[]; others: Float32Array[]; species: number | null;
  sci: string }; value: Learned };

// src/model/model-client.ts. assemble(), of E8, is what puts the taught lines to work
export function groupLessons(lessons: Float32Array[]): Promise<number[][]>;
export function learnSong(data: Tasks['learn']['data'], onProgress: (part: number) => void):
  Promise<Learned>;

// src/lib/app-species.ts
/** Forgets the list and the neighbours; the next loadAppSpecies() reads the database again. */
export function forgetAppSpecies(): void;
/** How many species the open model has: only those have a line of their own in cabeca.bin. */
export function openModelSize(): Promise<number>;

// src/teaching/learn.ts. estudar(), refazer() and atualizarEspecies()
/** Learns again each species, from all its lessons, and refreshes the app once. For E7b too. */
export function relearn(names: string[]): Promise<Map<string, TaughtSpecies | null>>;
export function refreshTaught(): Promise<void>;
```

- **Do contrato da E8:** `listen(sound, true)` com `summary`, `assemble`, `openSoundFile`, `startListening({ withPlace, withPhoto: false, finish })`. **Da BC:** `openTeaching`, `openTaughtList`, `pickSoundFile`, `describeRecording`, `storeRecording` e `download`. Nada disso muda aqui.
- **`refreshTaught()`, nesta ordem:** esquecer as listas → `assemble(total, linhas)` → `updateRegion()` → redesenhar a tela aberta. Uma escuta que começa depois já usa tudo.
- **Apagar durante uma escuta é possível,** por Ajustes: a lista encolhe, e a sessão ainda tem números da antiga. Se a espécie apagada foi ouvida, o atual falha ao parar e perde a gravação. Aqui a E8 guarda o som mesmo sem os nomes: a P4 prova isso.
- **Quem guarda a lista precisa soltá-la:** `loadAppSpecies`, `loadNeighbours`, `built` em `species/similar.ts` e a lista de `NearbyScreen`, que hoje só troca quando muda o conjunto das fotos. Procurar outros no começo.
- **As posições da lista não mudam:** as espécies novas entram depois das do kit. O modelo de lugar continua com o `total` da abertura; para as que vêm depois, a chance é `null`.
- **Ao abrir,** o modelo sobe só com o kit e recebe `assemble` antes de `data-pronto`. Assim o "Ouvir" só acende já sabendo o que foi ensinado. Uma falha nesse passo não impede o app de abrir.
- **`loadDossier(sci)`** usa a espécie da lista juntada; `estudar` passa só a do modelo aberto, ou nenhuma. A `ficha` guardada tem de ser a do atual.
- **`contraste.bin`** (com `?v=`) e `contraste.json` vêm de `sharedUrl`, só no primeiro treino. O service worker já os guarda.
- **`emJanelas`** ainda não existe no app novo: fica em `src/teaching/windows.ts`, com a conversão de `listening/resample.ts`.
- **Banco:** `addLesson`, `deleteLesson`, `saveTaught`, `deleteTaught`, `listLessons` e `listTaught`, da E7, sem mudança. Só `src/teaching/` entra na lista `WRITERS`. Pedir `navigator.storage.persist()` depois da lição.

## Partes e contratos

**Ordem:** P1 → P2 e P3 ao mesmo tempo → P4. A P1 cria os arquivos de fronteira com a assinatura final.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | As contas | `src/model/`; `src/teaching/judge-lesson.ts`, `lesson-file.ts`, `windows.ts`; `tests/model/` e `tests/teaching/` desses | BC |
| P2 | O app passa a saber o que foi ensinado | `src/lib/app-species.ts`, `src/region/`, `src/species/`, `src/nearby/NearbyScreen.tsx`, `src/settings/SpeciesCount.tsx`, `species-count.ts`; os testes deles | P1 |
| P3 | A conversa, aprender e a lista | `src/teaching/`, o resto; `tests/teaching/` | P1; contrato da P2 |
| P4 | Juntar e provar | `e2e/teaching.spec.ts`, `e2e/fidelity/e12.fidelity.ts`; os arquivos de todas; consertos na E12 | P2, P3 |

### P1: as contas

**Ler:** `ouvido.js` 48 a 104, `aprender.js` e `licoes.js` inteiros; `som.js` 88 a 92; em `apps/web/`, `src/model/`, `tests/model/legacy-song-model.ts`.

**Pronto quando:** `group`, `learn`, `judge-lesson` e o arquivo de baixar dão o mesmo que o código do atual, rodado como está, com os modelos e o `contraste.bin` de verdade, número por número: com espécie do modelo e sem ela, com e sem outras ensinadas, com `contraste.bin` faltando (e a tentativa seguinte funcionando).

### P2: o app passa a saber

**Ler:** `app.js` 37 a 91, 350 a 358 e 425 a 433; `catalogo.js`, `situacoesEm` e `dossie`; `pagina.js` 88 a 105; em `apps/web/`, todos os usos de `loadAppSpecies` e `loadNeighbours`.

**Pronto quando:** com um `ensinadas` inventado (espécie nova, espécie do modelo, espécie do kit, `ainda nao`, com pontos e parecidas), a lista, as vizinhas, as situações e a página são iguais às de `montarEspecies`; `refreshTaught` muda cada lugar da lista de "O que muda no resto do app" sem recarregar; leitura que falha abre o app.

### P3: a conversa

**Ler:** `ensino.js` inteiro; `app.js` 182 a 250 e 384 a 392; `estilo.css` 137 e 235; em `apps/web/`, `src/frame/sheet.tsx`, `src/listening/`.

**Pronto quando:** cada linha das tabelas tem teste; falhas provocadas ao gravar a lição, ao treinar e ao gravar o aprendido; a tabela "O som da lição" é provada olhando o banco; fechar a folha no meio se comporta como no atual.

### P4: juntar e provar

**O som dos testes:** `modelo/exemplo.mp3` e os cantos inventados de `testes/canto_inventado.mjs`. **Nenhuma gravação nova no repositório.**

**Cenas de `e12.fidelity.ts`,** em 390×844 e 1280×800: cada folha da conversa; conferindo e aprendendo na metade; dúvida com e sem outra espécie; cada resultado, e o de cantos parecidos demais; a lista cheia, vazia e com "Apagar mesmo"; a página, "Por perto" e o registro de uma espécie ensinada. Escolher, origem e lista também em 320×568 e com luz vermelha.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` (todas as entregas já juntadas) passam, com o resultado no PR. `testar_regras.mjs` e `testar_app.mjs` também.
2. O trecho de ensinar de `testar_app.mjs` (linhas 95 a 118) passa no app novo.
3. **Mesmos sons, mesmo aprendizado:** os itens de `licoes` e `ensinadas` e o arquivo baixado são iguais nos dois apps, fora `id` e horários. É aqui, e não na E10, que o primeiro arquivo baixado é comparado.
4. Ensinado no atual, reconhecido no novo, e o contrário, na mesma porta; apagado num, esquecido no outro. O atual exporta as lições feitas no novo.
5. Som de outra pessoa: o banco só ganha a lição, e nenhum item dele contém áudio.
6. Nenhum pedido sai com som, lugar ou nome. Depois de um treino com internet, tudo funciona sem ela.
7. Os revisores percorreram os arquivos de "Ler" procurando estado sem teste.
8. Nenhuma cena com tolerância maior ou pedaço escondido. O PR só mexe em arquivos da E12 e nos de todas.

**No encontro,** por quem juntar depois:

- **Com a E11:** os três pontos do fim da spec dela.
- **Com a E9:** uma foto de espécie ensinada aqui usa a lista nova.
- **Com a [E7b](../2026-12-31-site-novo-e7b/spec.md):** lições novas de uma espécie já ensinada passam a **entrar** na importação (regra 5 da spec geral); as espécies que ganharam lições, e as que vieram com o item de `ensinadas` estragado, passam por `relearn`; e toda importação de ensinadas termina em `refreshTaught()`. O aviso "ainda não entram…" sai. Repetir a importação não duplica nem treina de novo.

**Não dá para provar aqui,** e fica para o teste final: o tempo do treino e a memória num celular simples.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Gravar o som de outra pessoa | critério 5; `autorizada` nunca chama `storeRecording` |
| Aprender errado e estragar o que o app sabia | contas iguais às do atual; `assemble` troca só as linhas ensinadas |
| Uma tela com a lista velha e números trocados | espécies novas só no fim; P2 procura todos os usos |
| Treino travar a tela | roda no Web Worker do modelo; enquanto isso, a folha mostra o andamento |
| Ponto exato de espécie ameaçada no arquivo baixado | uma casa decimal, como no atual, com teste |

## Dúvidas e respostas

Nada trava a E12. Resolvido copiando o atual, para a P4 passar a `revisao-final.md`:

1. **Um item estragado em `ensinadas` impede o app atual de abrir** (pesos que não são lista, por exemplo). Defeito copiado; a importação da E7b já recusa esses itens. **Para Arthur, antes da troca (E13):** ignorar o item estragado e abrir?
2. **Fechar a folha durante "Conferindo" ou "Aprendendo" não cancela:** ela abre de novo com o resultado. Igual ao atual.
3. **A lição fica mesmo quando o treino falha.** A próxima lição da espécie, ou apagar outra, refaz a conta. Igual ao atual.
4. **O recado de falta de espaço do registro pode ficar por trás da folha da lição.** Igual ao atual.
