# E2: moldura, primeira tela, "Sapo, rã ou perereca?" e o comando `fidelity`

**Situação:** validada, em desenvolvimento a partir da E1c juntada
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa`, já com a E1c. Esta spec leu a E1c em `83e88de`, ainda em revisão: se algo citado aqui mudou lá, vale o que foi juntado
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Vale também "Modo autônomo e fidelidade ao site atual", da spec geral

## Objetivo

Dar ao app novo a moldura do site atual (faixa de cima, abas, voltar, folha e avisos), o desenho da primeira tela e a página "Sapo, rã ou perereca?" inteira. E criar o comando que prova, nesta entrega e nas próximas, que o novo está igual ao atual.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`. A dúvida vira uma linha em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md). Única exceção: a espera da lista de espécies, na P7, que só muda um instante do carregamento.

## Fora do escopo

- Ouvir, abrir o modelo do canto, "Mais" com as cinco opções e a câmera (E8 e E9).
- Lugar, Ajustes e guardar ou ler preferências, inclusive a de "Luz vermelha" (E3). Aqui entram só o CSS e o filtro dela.
- Ler ou gravar o banco, o `localStorage` ou caches. A E2 não guarda nada. Os olhos das espécies do álbum na mata são da E7: aqui a quantidade é sempre 0.
- Service worker (E6).
- A lista "Sapos em (lugar)" da página dos grupos: depende do lugar e da época, e entra na E5.
- Botões de canto por tipo e o desenho do som na página da espécie (E4).
- `scripts/serve-site.ts`, `scripts/assemble-site.ts` e os testes deles: são da ET, que pode correr junto.
- Corrigir defeito do site atual. O defeito é copiado e anotado.

## Comportamento esperado

1. **Ao abrir:** a mata, a perereca de olhos fechados, "Quem está cantando?", "Preparando o ouvido do app…", o botão "Ouvir" apagado, "Sapo, rã ou perereca?", "Foto", "Mais" e as quatro abas. É o estado do site atual enquanto o modelo carrega. Fica assim até a E8, porque ainda não há modelo.
2. **"Mais":** o aviso "Espere um instante: o app ainda está abrindo.", o mesmo do site atual nesse estado.
3. **Abas, "Foto", lugar e Ajustes:** no lugar do que falta aparece "Esta parte ainda está sendo feita." É provisório, some até a E13 e não conta como texto novo.
4. **"Sapo, rã ou perereca?":** a página inteira, com as quatro partes, os modelos em 3D, os desenhos, as fontes numeradas, o canto de exemplo e "Que tipos de canto existem?".
5. **Voltar, abas, rolagem, folha e avisos:** as regras de `abrir`, `voltar`, `mostrar`, `recado` e `folha`, em `app.js`.
6. O endereço é sempre `/coaxo/`. Recarregar volta à primeira tela.

## Desenho técnico

### Três armadilhas já testadas

Num protótipo com o Next.js 16.5.3 exportado, no Chrome, em 31/12/2026:

1. **O "voltar" pode recarregar a página inteira.** O Next.js escuta o `popstate` e recarrega quando o estado do histórico não tem os campos dele (`__NA` e a árvore de rotas). O primeiro `history.replaceState({ tela, n })` apagava esses campos, e todo "voltar" virava recarga. **Regra:** o primeiro `replaceState` conserva as chaves que começam com `__` do estado que já está lá, e só elas. As chamadas seguintes o próprio Next.js completa. Com isso, voltar, avançar, `history.go(-n)` e voltar com a folha aberta funcionaram sem recarregar e sem nenhum pedido à rede.
2. **O Next.js põe um elemento a mais na página**, `<next-route-announcer>`, que aparece como `alert` na leitura para leitor de tela. Por isso o `fidelity` lê a tela por partes (`header`, `main`, `nav`, `#folha`, `#recado`), e não o `body` inteiro. Confere também que, fora elas, nada visível existe.
3. **`not-found.tsx` usa o mesmo `layout.tsx`.** Se a moldura ficar no layout, a página de erro ganha abas. **Regra:** `AppFrame` fica em `page.tsx`.

### Regras de porte

- **CSS:** cada regra de `estilo.css` entra com os mesmos valores, inclusive nos `@media`. Classes de estilo em CSS Modules, com nome em inglês. Os `id`, `data-*` e classes que `testes/testar_app.mjs` usa ficam ao lado, sem estilo, como marcas (`className={`${styles.back} voltar`}`).
- **Peso das regras:** no atual, `#tela-grupos{gap:18px}` ganha de `main>section` por ser `id`. Em classe, o empate se resolve pela ordem dos arquivos, que o Next.js não garante. Quando uma regra precisa ganhar de outra, use um seletor mais específico (`.screen.groups`), nunca a ordem nem `!important`.
- **Cor só por variável.** As cores escritas em código no atual ganham nome em inglês. Cada parte tem o próprio arquivo `*.tokens.css`, para ninguém disputar `tokens.css`. No SVG, `fill="var(--nome)"` funciona. Em WebGL e canvas, a cor fica numa constante, com comentário.
- **`!important`:** só dois, os do atual que valem para tudo: `[hidden]` e o de "menos movimento". Com comentário e a exceção do Biome na linha.
- **`style`:** só para passar variável. `left`, `top` e `width` dos olhos da mata viram variáveis.
- **Textos:** copiados letra por letra, com `<i>`, `<b>` e `{chave}`, em arquivos de texto do código, e mostrados por `RichText`. Não reescrever nem "melhorar": o que se afirma sobre os bichos é decisão da pesquisadora do projeto. Um teste compara cada texto com o arquivo do atual.
- **Sem pacote novo.** Os testes de componente usam `renderToStaticMarkup`, como os da E1, ou o Playwright.

### Classes que várias telas usam

`src/styles/controls.module.css`, da P1. As próximas entregas importam daqui e não criam outra versão.

| No atual | No novo | No atual | No novo |
| --- | --- | --- | --- |
| `.cheio` | `solid` | `.bola` | `round` |
| `.quieto` | `quiet` | `.pilula` | `pill` |
| `.ligado` | `textLink` | `.troca` | `tabs` |
| `.link` | `linkButton` | `.fichas` | `chips` |
| `.voltar` | `back` | `.bloco` | `block` |
| `.fonte` | `source` | `.refs` | `references` |
| `.suave` | `soft` | `.lista` | `list` |
| `.cartao` | `card` | `.nome`, `.sub` | `name`, `subtitle` |
| `.acoes` | `actions` | `.vazio` | `empty` |

Entra também o resto do bloco "botões e campos" de `estilo.css` (campos de texto, `select`, `summary`, `progress`, `.opcao`), que a E3 e a E4 usam.

## Partes e contratos

**Ordem:** P1 sozinha → P2 a P8 ao mesmo tempo → P9 sozinha. Cada parte se prova com os miolos simples da P1. O que precisa de duas partes prontas está na P9.

**Como não há choque:** a P1 cria todos os arquivos de fronteira com a assinatura final e um miolo simples que funciona. Depois dela, cada pasta tem um dono só, e ninguém edita arquivo de outra parte. Se um contrato precisar mudar, a parte para e pede ao coordenador.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | Base e contratos | `src/styles/`, `src/lib/`, `src/app/`, `package.json`, lockfile, `biome.json`, `tests/lib/`, `tests/home-page.test.ts`, `tests/not-found.test.ts`, `e2e/new-app.spec.ts`, `e2e/root-swap.spec.ts`; e a primeira versão das pastas das outras partes | E1c juntada |
| P2 | Moldura | `src/frame/`, `tests/frame/`, `e2e/frame.spec.ts` | P1 |
| P3 | Primeira tela | `src/home/`, `tests/home/`, `e2e/home.spec.ts` | P1 |
| P4 | Visor 3D | `src/viewer3d/`, `tests/viewer3d/`, `e2e/viewer3d.spec.ts` | P1 |
| P5 | Cantos | `src/songs/`, `tests/songs/`, `e2e/songs.spec.ts` | P1 |
| P6 | Desenhos da página dos grupos | `src/groups/figures/`, `tests/groups/figures/` | P1 |
| P7 | Página dos grupos | `src/groups/`, menos `figures/`; `tests/groups/`, menos `figures/`; `e2e/groups.spec.ts` | P1 |
| P8 | Comando `fidelity` | `e2e/fidelity/`, menos `e2.fidelity.ts`; `playwright.fidelity.config.ts` | P1 |
| P9 | Juntar e provar | `e2e/fidelity/e2.fidelity.ts`, `apps/web/README.md`, a linha de `apps/web/` no `CLAUDE.md`, `revisao-final.md`; e consertos, em qualquer pasta da E2, do que a comparação apontar | P2 a P8 |

Caminhos sem raiz são de `apps/web/`. "Linhas" são de `apps/legacy/`, na versão 10.2. Todas as partes leem esta spec, a seção "Modo autônomo e fidelidade" da spec geral e o `ESTILO.md`.

### P1: base e contratos

**Ler:** `estilo.css` 1 a 25, 105 a 125, 127 a 141 (só `.bloco`, `.fonte`, `.refs`) e 248 a 277; `index.html` inteiro; `catalogo.js` 1 a 6; `app.js` 51 a 62 e `montarEspecies`; em `apps/web/`, `src/`, `tests/home-page.test.ts` e `e2e/`.

**Contrato:**

```ts
// src/lib/app-data.ts: same as dados() in catalogo.js; one download per file, retried after a failure
export function loadData<T>(name: string): Promise<T>; // name without folder or ".json"

// src/lib/app-species.ts: modelo/especies.json, then the species that only exist in extra.json.
// A failure in extra.json counts as an empty list, as in iniciar() (app.js)
export type AppSpecies = { sci: string; pop?: string; ap?: string; en?: string; fam: string;
  grupo: string; am: number };
export function loadAppSpecies(): Promise<AppSpecies[]>;

// src/lib/seeded-random.ts: same numbers as sorteio() in mata.js and figuras.js
export function seededRandom(seed: number): () => number;

// src/lib/reduced-motion.ts
export function prefersReducedMotion(): boolean;

// src/lib/screen-change.ts: how the frame tells songs and 3D scenes to stop
export function onScreenChange(listener: () => void): () => void; // returns the unsubscribe
export function announceScreenChange(): void;

// src/lib/RichText.tsx: understands only <i>, <b> and {key}; anything else is shown as text
export function RichText(props: { text: string; renderKey?: (key: string) => ReactNode }): ReactNode;
```

`RichText` repete o `cita` de `grupos.js` (linha 58): a palavra, os números e a pontuação seguinte ficam num `<span>` que não quebra (`.junto`).

**Também:**

- `tokens.css` ganha `--alto` e `--baixo`, com os valores de 900 px. `base.css` fica igual às regras gerais do atual: `html` e `body` com a altura da tela e sem rolagem, `[hidden]`, títulos, botões, `svg`, `summary`, seleção, barra de rolagem, "menos movimento" e `@supports`.
- `layout.tsx`: todas as etiquetas do `<head>` de `index.html`, com o mesmo conteúdo: `claude:search`, descrição, `theme-color`, manifesto, ícones e `interactive-widget=resizes-content`. O `body` já sai com `data-tela="ouvir"`.
- `page.tsx` mostra só `<AppFrame />`. `not-found.tsx` ganha um CSS próprio com o que usava de `page.module.css`, que sai; o visual dela não muda.
- `biome.json`: a exceção de cor vale também para `src/**/*.tokens.css`.
- `package.json`: `"fidelity": "playwright test --config playwright.fidelity.config.ts"`. É a única mexida nele em toda a E2.
- Primeira versão das outras pastas: tudo compila, a primeira tela mostra os textos e botões de `index.html` sem a mata, e a página dos grupos mostra o título, um `Viewer3d` com `mark="trio"` e o botão `[data-tipos-de-canto]`. Assim P4 e P5 têm onde testar.

**Pronto quando:**

- `check`, `test`, `build`, `assemble` e `e2e` passam.
- `seededRandom` dá os mesmos 1.000 números que `sorteio`, com as sementes 4, 5 e 12.
- `loadAppSpecies` devolve a mesma lista, na mesma ordem, que `montarEspecies` sem nada ensinado no aparelho.
- `RichText` tem teste para `<i>`, `<b>`, duas chaves seguidas, pontuação depois da chave e uma etiqueta estranha, que aparece como texto.
- Um teste compara as etiquetas do `<head>` exportado com as de `index.html`.
- `e2e/root-swap.spec.ts` continua provando a troca, agora procurando "Quem está cantando?". A prova de que nada fica guardado no aparelho continua.

### P2: moldura

**Ler:** `app.js` 93 a 133, o `onclick` de `#conteudo-folha`, 474 e 495 a 515; `index.html`, corpo; `estilo.css` 26 a 41, 237 a 258 e 270 a 274; `vigia.js`.

**Contrato:**

```ts
// screen-names.ts. The values are data that already exists (history state, ids): not translated
export type ScreenName = 'ouvir' | 'foto' | 'perto' | 'album' | 'figurinha' | 'gravacoes'
  | 'gravacao' | 'especie' | 'grupos';
export type ScreenState = { tela: ScreenName; n: number; aba?: ScreenName; rolagem?: number;
  [param: string]: unknown };

// navigation-rules.ts: pure, the decisions of abrir() and mostrar()
// navigation.tsx
export function useNavigation(): {
  current: ScreenState;
  visit: number;          // grows each time a screen is shown, even the same one
  returned: boolean;      // came back from a deeper screen (`voltou`)
  open(screen: ScreenName, params?: Record<string, unknown>, replace?: boolean): void;
  updateParams(params: Record<string, unknown>): void; // guardarEstado(): does not show again
  back(): void;
  setLeaveGuard(guard: (() => string | null) | null): void; // E8: message that blocks a tab
};
export function AppFrame(): ReactNode;
export function Screen(props: { name: ScreenName; children: ReactNode; className?: string }
  & HTMLAttributes<HTMLElement>): ReactNode; // forwards data-* to <section id="tela-...">
export function useSheet(): { open(content: ReactNode): void; close(): void };
export function useToast(): (message: string) => void;
export function useNearViewport(ref: RefObject<Element | null>, onNear: () => void,
  margin?: number): void; // default 700
```

- `SCREENS` (`screens.ts`): `Record<ScreenName, ComponentType>`. A primeira tela entra direto; as outras, com `import()`, e ficam montadas depois de abertas. O que falta usa `NotMigrated`, que nas telas de dentro tem o "‹ Voltar".
- `NAV_ITEMS` (`nav-items.tsx`) e `HeaderActions` (`HeaderActions.tsx`), com os desenhos e textos de `index.html`. O aviso provisório dos dois botões do alto usa `NOT_MIGRATED_MESSAGE`, exportado por `NotMigrated.tsx`: assim a busca por "migrated" da E13 acha as duas sobras.
- **A folha não recebe rótulo:** a do atual não tem `aria-label`, e um rótulo mudaria a leitura para leitor de tela. Um toque em `[data-fechar]` ou fora da folha fecha. O conteúdo novo começa do alto.
- **Cada troca de tela, nesta ordem, como em `mostrar`:** fecha a folha (se veio do `popstate`), muda `data-tela` no `body`, tira `data-rolou`, guarda a rolagem da tela que sai, chama `announceScreenChange()`, mostra a nova e acerta `aria-current`.
- `data-rolou`, os 6 px de rolagem e as variáveis `--tx` e `--ty` do toque são da moldura.
- O filtro `#so-vermelho` e as regras de `[data-vermelha]` entram; quem liga é a E3.
- Se `import()` ou os dados de uma tela falharem: "Não consegui abrir esta página agora."

**Pronto quando:**

- Testes de unidade cobrem, com `navigation-rules`: aba tocada de novo; ida a "ouvir" de qualquer profundidade; aba para aba trocando o registro em vez de somar; tela de dentro com a aba de origem acesa, inclusive a foto, que acende "Descobrir"; aviso ao sair com escuta; histórico que falha (`semHistorico`).
- No navegador: voltar e avançar **sem recarregar** (uma marca posta em `window` continua lá) e sem pedido à rede; voltar com a folha aberta fecha e troca de uma vez; recarregar em "grupos" volta à primeira tela, e o "voltar" seguinte funciona; o aviso some em 4,2 s, e um segundo aviso recomeça a contagem.
- Aba, folha e botões do alto funcionam só com o teclado.

### P3: primeira tela

**Ler:** `mata.js` inteiro; `olhos.js`; `app.js` 161 a 170 e 482 a 483; `index.html`, `#tela-ouvir`; `estilo.css` 43 a 77, 171 a 178, 253 a 259 e 270 a 274.

**Contrato:** `HomeScreen()`; `Forest({ albumCount, children })`; `TreeFrog()`; `Eyes({ sci?, group? })`, que é `olhos()`, para E4, E5 e E7; `useFrogGaze(ref, isPaused)`, que é `acordar()`. As contas do desenho ficam em `forest-shapes.ts`, sem React.

- A ordem dos sorteios é parte do desenho: uma chamada a mais ou fora de ordem muda a mata toda. Porte `plantar` na mesma sequência.
- A mata é refeita quando muda o tamanho (140 ms depois da última mudança) ou a quantidade do álbum, e só com a primeira tela aberta.
- O botão tem `--ar: -1` e `data-estado="carregando"`: olhos fechados. O olhar e a piscada só valem com `body[data-pronto]`, que chega na E8.
- O visor, `#achados`, `#fotos-da-sessao` e `#arquivo` existem, vazios ou escondidos, como em `index.html`.

**Pronto quando:** em 390×844, 1280×800, 320×568, 700×900 e 844×390, os elementos de `#mata` são os mesmos do atual, na mesma ordem e com os mesmos `d`, posições e tamanhos; `Eyes` dá o mesmo desenho que `olhos()` para as espécies de `especies.json`; aumentar e diminuir a janela redesenha uma vez só; "Mais" mostra o aviso.

### P4: visor 3D

**Ler:** `bicho3d.js` inteiro; `grupos.js`, `EXTREMOS`, `ligarGeral` e `ligarGrupo`; `pagina.js`, só as chamadas de `palco` e `montar3d`; `estilo.css` 144, 164 e 165.

**Contrato:**

```ts
export type ViewerItem = { name: 'sapo' | 'ra' | 'perereca'; mm: number; sings?: boolean };
export type CameraView = { az: number; el: number; middle: [number, number, number]; radius: number };
export type Viewer3dHandle = { highlight(part: number, view?: CameraView): void }; // -1 clears
export function Viewer3d(props: {
  mark: string; label: string; items: ViewerItem[]; // mark goes into data-palco
  scale?: boolean; turn?: number; tilt?: number;     // escala, giro, altura; defaults .62 and .30
  size?: 'regular' | 'wide' | 'scale' | 'pair';      // '', largo, escala, escala dois
  whenNear?: number;                                // builds the scene only when this close, in px
  ref?: Ref<Viewer3dHandle>;
}): ReactNode;
```

- Sombreadores, contas e leitura do `.bin` são copiados sem mudar número. Divida em `shaders.ts`, `camera.ts`, `model.ts`, `scene.ts` e `Viewer3d.tsx`. A função `retrato` da cena não é usada pelo app e não entra.
- Trocar `items` põe um canvas novo. Sair da tela (`onScreenChange`) ou desmontar encerra a cena.
- Sem WebGL, ou se o aparelho tirar a placa de vídeo do app, fica a imagem parada. **Defeito a copiar:** depois disso, trocar de "O menor" para "O maior" muda o texto, mas a imagem continua a do sapo.

**Pronto quando:** com o desenho por programa (SwiftShader), as três figuras, a moeda e a régua saem iguais às do atual; arrastar, setas do teclado, "menos movimento" e tirar o WebGL têm teste; abrir e sair da página 20 vezes não deixa mais de uma cena viva.

### P5: cantos

**Ler:** `cantos.js` 1 a 22 e 42 a 49; `app.js` 361 a 369; `grupos.js`, fim de `ligarGrupo`; `fotos.js` 5; `estilo.css` 124, 125, 147 a 149 e `.tipo`; `dados/cantos.json` e `dados/tipos.json`.

**Contrato:**

```ts
export type Song = { file: string; type: string; typeName: string; seconds: number; author: string;
  license: string; link: string; place?: string; note?: string; url: string };
export function loadSongs(sci: string): Promise<Song[]>;          // cantosDoApp()
export function loadMainSong(sci: string): Promise<Song | null>;  // cantoPrincipal()
export function useSongPlayer(): { play(url: string, button: HTMLElement): void; stop(): void;
  playing: HTMLElement | null };
export function SongButton(props: { url: string; shape: 'pill' | 'round'; label?: string;
  children?: ReactNode }): ReactNode; // carries the mark "tocando" while it plays
export function SongCredit(props: { song: Song }): ReactNode;
export function useSongTypesSheet(): () => void; // "Que tipos de canto existem?", explicarTipos()
```

- Um canto por vez. Tocar de novo no mesmo botão para. O canto pertence ao botão, não ao endereço do som: trocar de aba dentro da página dos grupos não para o som, e o botão novo não aparece tocando. Trocar de tela para.
- **Defeito a copiar:** um segundo toque enquanto o som ainda baixa para o canto e mostra "Não consegui tocar este canto. Confira a internet.", mesmo com internet.
- A E2 já traz a folha dos tipos de canto, porque a página dos grupos tem o botão dela. A E4 acrescenta os botões por tipo e o desenho do som na página da espécie.

**Pronto quando:** `loadSongs` dá a mesma lista, na mesma ordem, que `cantosDoApp` para todas as espécies de `cantos.json`; tocar, parar, trocar de botão, fim do som, falha e sair da tela têm teste no navegador; a folha tem os 8 tipos, na ordem de `tipos.json`, com exemplo nos 7 que têm.

### P6: desenhos da página dos grupos

**Ler:** `figuras.js` inteiro; `estilo.css` 153 a 162.

**Contrato:** `Fingertip({ group })`, `Jump({ group })`, `Skin({ group })`, `ToeDisc()`, `PoisonGland()`, `FoamNest()`, `FamilyTree()`, com `group: 'sapo' | 'ra' | 'perereca'`. São `dedo`, `pulo`, `pele`, `disco`, `glandula`, `espuma` e `arvore`. Rótulos e textos dentro do desenho, iguais.

**Pronto quando:** um teste compara cada desenho com o texto que `FIGURAS` devolve: mesmas etiquetas, na mesma ordem, com os mesmos números, textos e rótulos (fora os nomes de classe e de `id`). São 13 desenhos: 3 por grupo e 4 grandes.

### P7: página dos grupos

**Ler:** `grupos.js` inteiro; `dados/grupos.json`; `estilo.css` 153 a 178; `app.js`, `mostrar` (trecho de `grupos`), `nomeCurto` e 373 a 378; `testes/testar_app.mjs` 84 a 87 e 142.

**Contrato:** `GroupsScreen()`; `groupOf(name): 'sapo' | 'ra' | 'perereca'` (`grupoDe`), que a E4 e a E5 usam; textos em `group-texts.ts`; `numberReferences(texts: string[]): Map<string, number>`.

- **A numeração das fontes segue a ordem em que o atual monta o texto, não a da tela.** Na parte de cada grupo, a ordem é: abertura, os blocos de história ("Por dentro da glândula"...), e só depois as três partes do modelo. Na geral, os textos de "O menor" e "O maior" contam os dois, mesmo com um escondido. Numere antes de desenhar.
- A página é refeita a cada visita (`visit`). Trocar de parte usa `updateParams({ grupo })` e volta ao alto, sem criar entrada no histórico.
- As contas (mundo, Brasil, famílias) saem de `mundo.json` e `loadAppSpecies()`, com a regra de `grupoPorFamilia`. O atual, se a pessoa abrir a página antes de `especies.json` chegar, conta tudo como rã; aqui a página espera o arquivo. Se ele falhar, vale a lista vazia, como no atual.
- "Sapos em (lugar)" não aparece, como no atual sem lugar escolhido. A E5 põe a lista entre a história e "As famílias". Espécies ensinadas no aparelho entram nessas contas na E12.

**Pronto quando:**

- Um teste confere que cada texto de `group-texts.ts` existe, letra por letra, em `grupos.js`.
- Nas quatro partes, a sequência de números, a lista de referências e os endereços são os do atual.
- `e2e/groups.spec.ts` já traz os trechos do roteiro do atual que cabem à E2 (`testar_app.mjs` 84 a 87 e, da 142, a parte sem WebGL). O que espera o 3D pronto ou o canto tocando só precisa passar na P9.

### P8: o comando `fidelity`

**Ler:** "Como os revisores conferem", na spec geral; `testes/testar_app.mjs` 1 a 50; `playwright.config.ts`; `scripts/serve-site.ts`, só para usar.

**Contrato:**

```ts
// e2e/fidelity/harness.ts
export type Scene = {
  name: string;                         // kebab-case, names the images
  steps(page: Page): Promise<void>;     // same actions on both apps, by the marks of the current one
  sizes?: Size[];                       // default: 390x844 and 1280x800
  model?: 'loading' | 'ready';          // 'loading' never answers the three model files
  motion?: boolean;                     // true: compares the animations instead of the image
  redLight?: boolean; webgl?: boolean; offline?: boolean;
  wholeScreen?: boolean;                // scrolls and captures until the end of the screen
};
export function compareScenes(group: string, scenes: Scene[]): void; // one test per scene and size
```

- **Dois servidores:** novo na 4173 e atual na 4174, com portas trocáveis por `FIDELITY_NEW_PORT` e `FIDELITY_LEGACY_PORT`. As cenas ficam em arquivos `*.fidelity.ts`, que o `npm run e2e` não pega. Cada entrega cria o seu arquivo e não mexe no `harness.ts`.
- **Condições fixas:** as da spec geral, com `serviceWorkers: 'block'`, relógio com `page.clock.setFixedTime` (os temporizadores seguem) e WebGL por programa, com as opções que `testar_app.mjs` já usa.
- **Modelo carregando:** segurar os pedidos de `modelo/ouvido.onnx`, `lugar.onnx` e `cabeca.bin`. Até a E8, as cenas da primeira tela usam só esse estado. `'ready'` espera `body[data-pronto]`.
- **Luz vermelha:** põe `data-vermelha` em `<html>` nos dois, sem preferência guardada.
- **Imagem:** decodificar e comparar numa página em branco, com `createImageBitmap` e canvas, sem pacote novo. Passa se nenhuma cor de nenhum pixel diferir mais que 8.
- **Também compara:** `innerText` e `ariaSnapshot` por parte da tela, animações, `localStorage`, bancos, endereço e rolagem. O nome da animação não conta, porque o CSS Modules o muda.
- **Banco vazio vale como banco que não existe.** O atual cria o banco `coaxo`, versão 3, sem nenhuma linha, assim que abre (conferido em 31/12/2026); o novo só abre o banco a partir da E7. Banco com alguma linha é comparado por inteiro.
- **Saída:** em `test-results/fidelity/<grupo>/`, para cada cena, o atual, o novo e a diferença pintada, lado a lado, **também quando passa**.
- Cenas e tamanhos correm em paralelo. A meta para as cenas da E2 é um a dois minutos (escolhida).

**Pronto quando:**

- Com o atual dos dois lados (`FIDELITY_NEW_SITE=legacy`), tudo passa com diferença zero.
- **O comando apanha erro:** `e2e/fidelity/harness.fidelity.ts`, que roda junto no `npm run fidelity`, muda, no segundo lado, uma cor em 9 níveis, um texto, um `aria-label`, a duração de uma animação e a rolagem, e cada mudança reprova. Uma cor mudada em 8 níveis passa. As mudanças são feitas na página aberta, sem tocar em arquivo.

### P9: juntar e provar

**Ler:** esta spec inteira, os relatos das outras partes e o `README.md` de `apps/web/`.

**Cenas de `e2.fidelity.ts`**, em 390×844 e 1280×800:

- primeira tela; aviso de "Mais"; foco e mouse em cada botão dela; as mesmas com luz vermelha;
- página dos grupos, geral, até o fim, com "O menor" e "O maior"; as três partes de grupo, até o fim, com cada pedaço do modelo aceso;
- folha de uma fonte; folha dos tipos de canto; canto tocando; página sem WebGL; falha ao baixar `grupos.json`;
- primeira tela e página geral também em 320×568, 700×900 e 844×390;
- animações da primeira tela, da troca de tela e da folha.

**Também:** atualizar o README (o que há na E2, o comando `fidelity`, tirar "versão de construção") sem tocar na seção que a ET cria; a linha do `CLAUDE.md`; e `revisao-final.md`. Se a ET ainda não foi juntada, a seção não existe, e tudo bem.

**Pronto quando:** o aceite abaixo passa inteiro, inclusive os trechos de `testar_app.mjs` da P7, agora com o 3D e o canto de verdade.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` passam, com o resultado no PR.
2. Nenhuma cena com tolerância maior ou pedaço escondido. Os revisores abriram todos os pares de imagens.
3. O revisor de funcionalidade percorreu `mata.js`, `olhos.js`, `grupos.js`, `figuras.js`, `bicho3d.js`, `vigia.js` e os trechos citados de `app.js` e `cantos.js`, procurando estado sem teste.
4. Nada fica guardado no aparelho, e nenhum pedido sai para outro endereço.
5. A troca entre o atual e o novo, no mesmo endereço e com dados guardados, continua passando nos dois sentidos.
6. O PR da E2 não muda nenhum arquivo de `apps/legacy/`, `testes/`, `.github/` ou `apps/web/scripts/`.
7. `NotMigrated` só aparece em `screens.ts` e no arquivo dele, e `NOT_MIGRATED_MESSAGE`, só nele e em `HeaderActions.tsx`.

**O que já foi medido** em 31/12/2026, no site atual contra ele mesmo, no Chrome de um Mac, com o modelo carregando: 10 estados (primeira tela, aviso de "Mais", página geral, os três grupos inteiros, os três com uma parte acesa e a folha de uma fonte) em 3 tamanhos (390×844, 1280×800 e 844×390). Nas 30 comparações, **nenhum pixel mudou**, e textos e leitura foram iguais. Diferença acima de zero, então, já merece explicação, mesmo dentro dos 8. O resto de cada página, abaixo da dobra, não foi medido.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| O Next.js recarregar no "voltar" | Regra do primeiro `replaceState` e teste com a marca em `window`. Reconferir ao mudar a versão do Next.js |
| Depois da troca (E13), uma aba aberta no site atual tem entradas antigas no histórico, sem os campos do Next.js | "Voltar" para elas recarrega e abre a primeira tela. Nada se perde. A spec da E13 confere |
| Um número copiado errado no 3D ou na mata | Comparação de imagem e dos elementos do desenho |
| Ordem do CSS mudar entre desenvolvimento e exportação | `fidelity` roda sempre sobre `_site/` |
| Texto sobre bicho alterado sem querer | Teste letra por letra |
| Partes em paralelo com versões diferentes do contrato | Contratos e arquivos nascem na P1; só o coordenador muda |

## Dúvidas e respostas

Nada em aberto. O que o site atual resolveu está em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md), nas linhas da E2 e da ET.
