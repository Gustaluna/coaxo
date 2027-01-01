# E6: sem internet

**Situação:** validada, pronta para desenvolver depois da E5
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E5. Escrita sobre `feat/site-novo-e5`, commit `77570d7`, ainda em revisão: conferir os nomes ao começar. "Linhas" são de `apps/legacy/`, versão 10.2
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual" e "Service worker, caches e instalação", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)
**Corre junto com:** a [E7](../2026-12-31-site-novo-e7/spec.md). Veja "Onde a E6 e a E7 se encontram"

## Objetivo

Fazer o app novo abrir e funcionar sem internet, como o atual, e fazer "Guardar tudo daqui para usar sem internet" guardar de verdade. Na troca, quem já usa o Coaxo recebe o app novo como atualização, sem baixar de novo os modelos e sem perder a região que guardou.

Dois termos: **service worker** é um programa pequeno que o navegador mantém entre o app e a internet, e que responde com o que está guardado. **Cache** é a gaveta de arquivos que ele usa.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`, salvo os nomes e a limpeza dos caches, que são os da spec geral.

## Fora do escopo

- Publicar, mudar `publicar.yml`, ícone instalado e manifesto (E13).
- Qualquer leitura ou escrita no banco `coaxo`: é da E7. O service worker nunca abre o IndexedDB.
- Usar o modelo da foto (E9). O botão só o deixa guardado.
- Corrigir defeito do site atual.

## Comportamento esperado

### Ao abrir o app

Nada muda na tela. O app registra o service worker em silêncio, como o atual (`app.js` 517). Se o navegador não tiver ou recusar, o app funciona sem ele. Não há aviso de "versão nova", e **a página nunca é recarregada sozinha**: isso apagaria uma gravação em andamento.

### Sem internet, depois de aberto uma vez com internet

| O quê | Funciona? |
| --- | --- |
| A página, todas as telas, textos, listas, mapa de contornos, desenhos em 3D, letras | Sim: guardados na instalação |
| As fotos grandes que vêm no app (44 espécies) | Sim |
| O modelo de lugar e o programa que o roda | Sim, a partir da segunda abertura com internet. Na primeira, o pedido sai antes de o service worker assumir. É do atual |
| Miniaturas (`.pac`) e cantos | Os que já passaram pelo service worker, e os da região guardada |
| Fotos do iNaturalist | As da região guardada, em qualquer tamanho pedido |
| Mais fotos, cantos da internet e camada do GBIF | Não, como no atual |

### "Guardar tudo daqui para usar sem internet" (`perto.js` 32 a 35)

| Momento | O botão |
| --- | --- |
| A lista aparece | "Guardado para usar sem internet" se `coaxo-fotos` tem o nome do lugar; senão, "Guardar tudo daqui para usar sem internet". Escondido sem espécies ou sem `caches` |
| Toque | fica desligado, com o mesmo texto, enquanto baixa o modelo da foto |
| Cantos | "Guardando: 10%" a "Guardando: 40%" |
| Fotos | "Guardando: 40%" a "Guardando: 100%" |
| Fim | grava `coaxo-fotos` e diz "Guardado para usar sem internet"; volta a aceitar toque |
| O modelo da foto não baixou, ou o lugar foi tirado no meio | "Não consegui guardar agora"; volta a aceitar toque |

- Guarda a região inteira, seja qual for o filtro.
- Uma foto ou um canto que falha não para o resto nem aparece na tela.
- O trabalho continua se a pessoa sair de Por perto. Se a lista for refeita no meio, o botão volta ao texto inicial e aceita toque, e o progresso do trabalho antigo o sobrescreve em seguida. É do atual.
- O nome gravado no fim é o do lugar **daquele momento**, não o do começo. É do atual.

### Na troca (E13), para quem usa o atual

Abre o mesmo endereço e vê o app novo. Por trás: o service worker novo se instala, copia o que é pesado dos caches antigos e só então os apaga. A região guardada continua, com as fotos **e** os cantos.

| Caso | O que acontece |
| --- | --- |
| Falta espaço para copiar | Segue sem copiar. Os modelos são baixados quando forem usados. Álbum, registros e fotos da pessoa não são tocados |
| A internet cai no meio da instalação | O service worker antigo continua, com os caches dele inteiros. O navegador tenta de novo depois |
| Internet muito lenta na primeira abertura | O service worker **antigo** pode entregar a página antiga guardada, e os arquivos dela não existem mais no site: a tela fica parada até recarregar. Nada se perde. É do código já publicado e só a E13 pode aliviar |

## Desenho técnico

### O arquivo `sw.js`

- **Fonte:** `apps/web/service-worker/worker.ts`, um arquivo só, com `tsconfig.json` próprio (`lib`: `esnext` e `webworker`). O `tsconfig.json` de `apps/web/` o deixa de fora, e `npm run check` confere os dois.
- **Sem `import` nem `export`.** O atual registra o dele como programa clássico, e é nesse mesmo registro que o novo entra: um módulo não abriria, e os aparelhos ficariam presos ao antigo.
- **Montagem:** `assemble-site.ts` tira os tipos com `stripTypeScriptTypes` (`node:module`, modo `strip`; experimental, conferido no Node 25.9 e a confirmar no 24), põe na frente `const BUILD = {...};` e grava `_site/sw.js`. Não entra pacote.
- **`BUILD` vai dentro do `sw.js`,** e não num arquivo ao lado: assim a lista e o programa são sempre da mesma versão. São uns 89 kB, ou 31 kB comprimidos, medidos com os 1.637 arquivos pesados de hoje.

```ts
// Addresses are relative to /coaxo/. Generated by assemble-site.ts, never written by hand.
type Build = {
  /** The commit; "local-<hash of the lists>" on a computer, so that each build is a new version. */
  version: string;
  /** Without one of these, the version is not installed. */
  required: string[];
  /** Tried once; a failure is ignored. */
  optional: string[];
  /** Every published .onnx .bin .wasm .pac .mp3, with "?v=" when the app asks with it, and the
   *  first 16 hex digits of its sha256. */
  heavy: Record<string, string>;
};
declare const BUILD: Build;
```

| Lista | Como é gerada |
| --- | --- |
| `required` | `./` e tudo de `out/`, menos a 404, os `.txt` do Next.js e fontes `.ts`; `manifest.webmanifest`; `modelo/*.json`; `dados/*.json`; `fontes/*.woff2`; `bichos3d/*`; `icones/icone.svg` e `icone-192.png`; `vendor/ort/ort.mjs` |
| `optional` | `modelo/contraste.bin?v=<versao>`; `fotos/<id>m.webp` e `fotos/<id>.webp`, pelos `id` de `dados/fotos.json` |
| `heavy` | `?v=` de `modelo/especies.json` para `ouvido`, `lugar`, `cabeca` e `contraste`; de `modelo/olho.json` para `olho` |

Conferido em 01/01/2027: a parte compartilhada de `required` é exatamente a de `BASICO` (34 arquivos, 4,6 MB).

### Os caches

| Cache | O que guarda | Quando some |
| --- | --- | --- |
| `coaxo-app-<versão>` | o que não é pesado | quando outra versão assume |
| `coaxo-heavy` | `.onnx`, `.bin`, `.wasm`, `.pac`, `.mp3` | fica de uma versão para outra; só sai o que não confere com `heavy` |
| `coaxo-fotos` | fotos da região, com as chaves do atual | **nunca** é apagado nem esvaziado |
| `coaxo-<número>` | do atual | depois de copiado |
| qualquer outro | de outros apps do mesmo endereço | nunca é tocado |

### O que o service worker faz

**Instalar,** nesta ordem (`sw.js` 12 a 23):

1. Guarda `required` com `cache: 'no-cache'`. Uma falha cancela a instalação. **Exceção, para os desenhos em 3D** (`bichos3d/*.bin`, obrigatórios e pesados): se o aparelho já tem um com o conteúdo desta versão, não é baixado de novo; e falta de espaço para guardá-lo não cancela. Falha de internet, mesmo no meio do arquivo, ou conteúdo diferente ainda cancelam.
2. **Herda:** para cada arquivo de cada cache `/^coaxo-\d/`, um por vez, copia se o endereço está em `heavy`, o conteúdo confere e ele ainda não está em `coaxo-heavy`.
3. Limpa de `coaxo-heavy` o que não está em `heavy` ou não confere.
4. Se havia algum `olho.onnx`, em cache antigo ou em `coaxo-heavy`, e falta o de agora, baixa.
5. Guarda `optional`.
6. Herda outra vez (passo 2), para não perder o que o app atual guardou durante a instalação, e `skipWaiting()`.

Dos passos 2 a 5, nenhuma falha cancela a instalação, nem a de espaço (`QuotaExceededError`).

**Por que conferir o conteúdo:** `cantos/Boana_boans-1.mp3` pode mudar sem mudar de nome, e `coaxo-heavy` sobrevive às versões. Sem conferir, o aparelho tocaria o canto velho para sempre. No atual isso não acontece porque os cantos guardados são jogados fora a cada versão (`serve`, `sw.js` 14, não os inclui), embora o botão continue dizendo "Guardado". Herdar os cantos está na spec geral.

**Ativar:** apaga `coaxo-app-...` de outras versões e `/^coaxo-\d/`; `clients.claim()`. Nada mais.

**Responder** (`sw.js` 25 a 37):

| Pedido | Resposta |
| --- | --- |
| Não é `GET` | não mexe |
| `inaturalist-open-data.s3.amazonaws.com` | a foto média de `coaxo-fotos`, se houver, para qualquer tamanho; senão, internet, sem guardar |
| Outro endereço de fora | não mexe |
| `.onnx .bin .wasm .pac .mp3` | `coaxo-heavy` e depois internet, guardando |
| `.woff2 .webp`, `/vendor/`, `/_next/static/` | `coaxo-app-...` e depois internet, guardando. Em `_next/static/` o nome muda com o conteúdo |
| O resto, inclusive a página | internet (`no-cache`, 5 s) e depois o guardado, sem olhar o que vem após `?`; se não há, erro |

- Só guarda resposta 200. Falha ao guardar não estraga a resposta.
- Resposta que veio de redirecionamento nunca é guardada nem devolvida a uma navegação.
- Resposta de erro do site (404, 500) volta como veio, como no atual.

### No app

- `src/offline/RegisterWorker.tsx`: registra `${APP_BASE}sw.js` uma vez, com o alcance padrão, só no app montado (`NODE_ENV === 'production'`). Entra em `src/app/page.tsx`, ao lado de `AppFrame`. Não escuta `controllerchange`.
- **Fotos guardadas:** chave `https://<site>/coaxo/fotos-guardadas/<id>`, com a lista de fotos em JSON, e a foto média pelo endereço dela. Os campos são os de `daRede` (`fotos.js` 11), na mesma ordem: o atual e o novo leem o que o outro guardou.
- **Cantos e modelo da foto:** baixados com `fetch`; quem os guarda é o service worker, como no atual.

**Mudança na spec geral:** ela deixava o modelo da foto deste botão para a E9. São dois pedidos (`guardarOlho`, `foto.js` 44), sem código da foto. Sem eles, o botão diria "Guardado" num caso em que o atual diz "Não consegui guardar agora". Entra aqui.

## Partes e contratos

**Ordem:** P1 e P2 ao mesmo tempo → P3. P1 e P2 não têm arquivo em comum nem esperam uma pela outra: para a P2, o service worker é só quem guarda o que passa por `fetch`.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | O service worker, a lista gerada e o registro | `service-worker/`, `scripts/assemble-site.ts`, `tests/assemble-site.test.ts`, `tests/service-worker/`, `src/offline/RegisterWorker.tsx`, `src/app/page.tsx`, `tsconfig.json`, `biome.json`, o comando `check` de `package.json`, `playwright.config.ts` | validação e E5 |
| P2 | O botão e o que ele guarda | `src/nearby/here/KeepRegion.tsx`, `src/offline/keep-region.ts`, `src/photos/`, `src/songs/save-songs.ts`; `tests/offline/`, `tests/photos/`, `tests/songs/save-songs.test.ts`; `e2e/keep-region.spec.ts` | validação e E5 |
| P3 | Juntar e provar | `e2e/offline.spec.ts`, `e2e/root-swap.spec.ts`, `e2e/fidelity/e6.fidelity.ts`, `apps/web/README.md`, a linha de `apps/web/` no `CLAUDE.md`, `revisao-final.md`; e consertos, em qualquer arquivo da E6 | P1 e P2 |

### P1: o service worker

**Ler:** `sw.js` inteiro; `app.js` 517; `ouvido.js` 44; `foto.js` 28 a 44; em `apps/web/`, `scripts/assemble-site.ts`, `src/lib/site-paths.ts`, `tsconfig.json`, `playwright.config.ts`, `e2e/new-app.spec.ts`.

- **Os testes no navegador que já existem:** com um service worker no ar, `page.route` deixa de ver parte dos pedidos, e um teste poderia ir à internet de verdade. `playwright.config.ts` passa a ter `serviceWorkers: 'block'` para todos; só `offline.spec.ts` e `root-swap.spec.ts` o liberam. O `fidelity` já bloqueia.
- **Sem `import` no arquivo:** os testes de unidade rodam o texto montado com `node:vm`, com `caches`, `fetch` e `self` de mentira.

**Pronto quando:**

- a parte compartilhada de `required` é igual à de `BASICO`, lida de `apps/legacy/sw.js`, e a de fotos é a da linha 21;
- todo endereço das três listas existe em `_site/`; duas montagens do mesmo commit dão o mesmo `sw.js`; mudar um byte de um canto muda o `sw.js`;
- a montagem falha se faltar `versao` em `especies.json` ou `olho.json`, ou se sobrar `import` ou `export` no programa;
- têm teste: cada linha da tabela "Responder"; falha em `required` (cancela), em `optional` e de espaço (seguem); arquivo herdado com conteúdo diferente (não entra); `coaxo-fotos` e um cache `outro-app` intactos depois de instalar e ativar.

### P2: "Guardar tudo daqui"

**Ler:** `perto.js` 29 a 36; `fotos.js` 1 a 41 e 78 a 91; `cantos.js` 50 a 54; `foto.js` 43 e 44; `app.js` 317 e 318; em `apps/web/`, `KeepRegion.tsx`, `src/photos/inat.ts` (`readSavedPhotos` está pronta para ser preenchida) e `species-photos.ts`, `src/preferences/preferences.ts`.

```ts
// src/offline/keep-region.ts. The state lives outside the button, which is made again with the list
export type KeepButton = { text: string; busy: boolean };
export function resetKeepButton(place: Place): void;        // each time the list is made
export function useKeepButton(): KeepButton;
export function keepRegion(species: AppSpecies[]): Promise<void>; // never rejects

// src/photos/saved-photos.ts
export function readSavedPhotos(id: number): Promise<SpeciesPhoto[] | null>;
export function savePhotos(species: AppSpecies[], onProgress: (part: number) => void): Promise<void>;
export function savePhotoModel(): Promise<void>;            // guardarOlho(); rejects when it fails

// src/songs/save-songs.ts
export function saveSongs(scis: string[], onProgress: (part: number) => void): Promise<void>;
```

- **A assinatura de `KeepRegion` não muda** (`place`, `here`): quem a monta é `NearbyScreen`, que nesta rodada é da E7.
- `savePhotos`: pede ao navegador para não apagar os dados (`navigator.storage.persist()`), como o atual; primeiro os créditos, 30 espécies por pedido e um pedido por segundo; depois as fotos, 4 por vez. Os cantos, 6 por vez.
- `coaxo-fotos` é o nome de um cache **e** de uma chave do `localStorage`. A chave é lida e gravada em `keep-region.ts`, no formato do atual (JSON); `preferences.ts` é da E7.

**Pronto quando:**

- cada linha da tabela do botão tem teste, e também: sair da tela no meio, lista refeita no meio, trocar de lugar no meio e tirar o lugar no meio;
- os pedidos ao iNaturalist e as chaves e os conteúdos de `coaxo-fotos` são iguais aos do atual, para Recife, com a internet de mentira;
- o atual, na mesma porta, usa as fotos guardadas pelo novo e diz "Guardado"; e o contrário.

### P3: juntar e provar

**`e2e/offline.spec.ts`,** com o service worker ligado:

1. Aparelho limpo: depois de abrir, só existem `coaxo-app-...` e `coaxo-heavy` e um registro com alcance `/coaxo/`. Nada sai da própria origem.
2. Abrir, recarregar, cortar a internet, recarregar: o app abre, com "Aqui" em Recife, a página dos grupos com o 3D, a página de uma espécie e "Todas". Nenhuma tela carregada sob demanda falha.
3. Guardar a região e cortar a internet: as fotos aparecem e o canto toca. É o trecho 136 a 139 do roteiro, sem a escuta.
4. Versão nova do app novo: `coaxo-heavy` continua sem baixar nada de novo; um canto mudado de propósito é trocado; `coaxo-app-` antigo some.
5. Uma aba aberta durante a atualização não recarrega.

**`e2e/root-swap.spec.ts`,** na mesma porta: abrir o atual com um registro, preferências, região guardada, os três modelos e um cache `outro-app`; trocar pelo novo:

1. a tabela "a troca na raiz" da spec geral, inteira;
2. nenhum `.onnx`, `.bin`, `.wasm` ou canto guardado é baixado outra vez, e a região continua guardada sem internet;
3. o banco e o `localStorage` ficam iguais, byte por byte;
4. com uma aba antiga aberta, a troca acontece e a aba continua respondendo;
5. sem espaço (`caches` que falha ao guardar o que é pesado): o app novo assume e os dados estão lá;
6. instalação interrompida: o antigo continua funcionando sem internet; na vez seguinte, o novo assume;
7. página antiga vinda do cache com o site novo no ar: recarregar abre o novo, com os dados;
8. a volta: o atual abre, com os dados e as fotos da região.

**`e6.fidelity.ts`:** o botão antes, durante (resposta segurada), no fim e no erro, em 390×844 e 1280×800, com foco e com mouse. O `fidelity` bloqueia o service worker: compara o botão e os pedidos, não os caches.

**Pronto quando:** o aceite abaixo passa inteiro.

## Onde a E6 e a E7 se encontram

As duas saem da E5 e correm juntas. **Nenhum arquivo de código tem dois donos.**

| Lugar | E6 | E7 |
| --- | --- | --- |
| Tela Por perto | só `KeepRegion.tsx` | `NearbyScreen.tsx`, `HereList`, `HereCount` e `HereCard` (marcas do álbum) |
| Fotos | `src/photos/` (as do iNaturalist e as guardadas da região) | as fotos da pessoa, por `src/storage/` |
| Início do app | `src/app/page.tsx` | `src/home/`, `src/frame/screens.ts` |
| Preferências | a chave `coaxo-fotos`, em `src/offline/` | `src/preferences/` |
| Testes | `playwright.config.ts`, `root-swap.spec.ts`, `offline.spec.ts` | `new-app.spec.ts`, `storage-swap.spec.ts` |
| Montagem, `tsconfig.json`, `biome.json`, `package.json` | sim | não mexe |
| `README.md`, `CLAUDE.md`, `revisao-final.md` | na última parte de cada uma; a segunda a juntar resolve | |

**Quem juntar por último** traz `por-ordem-na-casa` e confere o encontro: sem internet, o Álbum e um registro abrem; em Por perto, com três espécies no álbum e o filtro "Faltam no álbum", o botão guarda a região **inteira**, e as marcas continuam lá durante e depois. A lista de arquivos é gerada, então as telas da E7 entram no cache sem ninguém anotar.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` (E2 a E6) passam, com o resultado no PR. `testar_regras.mjs` e `testar_app.mjs` também.
2. O revisor de implementação percorreu `sw.js` linha por linha, e o de funcionalidade fez a troca e a volta à mão, no Chrome, olhando os caches.
3. `grep` em `src/` e `service-worker/` não acha `location.reload` nem `controllerchange`; `service-worker/` não tem `indexedDB`.
4. O service worker só apaga caches pelos dois nomes de "Ativar", e isso tem teste com nomes parecidos (`coaxo-fotos`, `coaxo-heavy`, `coaxo-outro`, `meu-coaxo-10`).
5. O PR não muda `apps/legacy/`, `testes/`, `.github/`, o lockfile nem os arquivos da E7.
6. `KeepRegion.tsx` não usa mais o aviso provisório.

**Não dá para provar aqui,** e fica para o teste final em Android e iPhone: canto guardado tocando sem internet no iPhone, atualização do ícone instalado e pouco espaço de verdade.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Perder o que a pessoa criou | Álbum, registros, fotos e lições ficam no banco, que o service worker não abre. Ele só mexe em caches, que são cópias do que está na internet |
| Apagar o cache errado | Dois padrões de nome, com teste. `coaxo-fotos` e caches de outros apps ficam |
| Aparelho preso ao app antigo | Mesmo endereço, mesmo alcance e programa clássico; a montagem recusa `import` |
| Aparelho preso a uma versão ruim do novo | O navegador confere o `sw.js` a cada visita; página e dados tentam a internet primeiro |
| Dobrar o espaço durante a troca (uns 60 MB) | Cópia um por vez; falta de espaço não impede; o antigo é apagado em seguida |
| Os testes antigos irem à internet de verdade | Service worker bloqueado por padrão |
| Aba antiga sem um arquivo que só se baixa na hora | É do atual. O que salva uma gravação nunca pode ser carregado sob demanda: regra para a E8, na spec da E7 |

## Dúvidas e respostas

Nada em aberto. O que o site atual resolveu está em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md), nas linhas da E6.
