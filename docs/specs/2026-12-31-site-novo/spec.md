# Site novo em Next.js (`apps/web`), publicado em `/coaxo/novo/`

Situação: aguardando validação
Validada por: —

Escrita em 31/12/2026, sobre o ramo `por-ordem-na-casa` (commit `24278a4`). Segue [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md) e continua o [item 1 do backlog](../../BACKLOG.md#1-migração-lado-a-lado-prioridade-máxima) e o [documento do monorepo](../../superpowers/specs/2026-12-30-monorepo-design.md).

**O que esta spec libera:** a entrega 1 (E1), detalhada aqui. As entregas E2 em diante têm aqui a ordem e as regras comuns; cada uma ganha a própria spec curta antes de ser feita.

## Objetivo

Criar a casa do app novo e publicá-la ao lado do atual, sem que nada mude para quem usa `/coaxo/`. Depois, passar as funcionalidades uma a uma, até o novo fazer tudo o que o atual faz e os dois trocarem de lugar.

Ao fim da E1:

- `https://gustaluna.github.io/coaxo/` entrega os mesmos arquivos de hoje, byte por byte;
- `https://gustaluna.github.io/coaxo/novo/` mostra uma página simples do app novo, com a cara do Coaxo e um botão para o app atual;
- os dois saem da mesma publicação, e nenhum modelo, foto ou canto foi copiado.

## Fora do escopo

- Qualquer mudança em `apps/legacy/`, inclusive um link para o app novo. A correção do `sw.js` (R8) é um PR à parte, sujeito à decisão D2.
- Exportar e importar o álbum: **adiado por Arthur** (registrado em R1, no backlog).
- A troca de lugar entre os dois apps: terá spec própria (E13).
- Mudar de hospedagem, de endereço ou de domínio.
- CI completo (F3 do backlog): checagens no PR, proteção do ramo e ambiente de teste.
- Retreinar ou converter modelos; mudar textos sobre os bichos.
- Instalar o app novo no celular como app separado (veja "Service worker, caches e instalação").

## Comportamento esperado

### O que aparece em `/coaxo/novo/` na E1

Uma página só, em português, com a cara descrita no `CLAUDE.md`:

| Elemento | Conteúdo |
| --- | --- |
| Marca | "Coaxo" |
| Título | "O novo Coaxo está em construção" |
| Texto | "Aqui vai entrar, aos poucos, tudo o que o Coaxo já faz. Por enquanto, continue usando o app atual." |
| Botão cheio | "Abrir o Coaxo", que leva a `/coaxo/` |
| Aviso | "Seu álbum e seus registros continuam no app atual. Esta página não mexe neles." |
| Rodapé | "Versão de construção: `<7 primeiros caracteres do commit>`" |

- Funciona em celular (390 px) e computador (1280 px), só com o teclado e sem animação.
- Não pede microfone, câmera nem lugar. Não grava em IndexedDB nem em `localStorage`, não cria cache e não registra service worker.
- Não aparece em buscadores (`noindex`) e nenhum lugar do site atual aponta para ela. É pública para quem tiver o endereço.

### Casos de erro

| Caso | O que acontece |
| --- | --- |
| A montagem do app novo falha | Nada é publicado. O site atual continua no ar como estava |
| A pessoa abre `/coaxo/novo` **sem a barra no fim** e já usou o app atual | O navegador mostra erro de conexão. É uma limitação do `sw.js` atual (medida abaixo) até a correção D2. Divulgar sempre o endereço com a barra |
| Endereço que não existe em `/coaxo/novo/...` | Página 404 padrão do GitHub. O Pages só usa o `404.html` da raiz, e criá-lo mudaria `/coaxo/` |
| Fonte Alegreya não carrega | Vale a letra de reserva (Georgia ou a do sistema) |
| JavaScript desligado | O texto e o botão aparecem: estão no HTML exportado |

## O que foi conferido antes de escrever

Teste em um protótipo descartável, fora do repositório, com Next.js 16.5.3 exportado, o `apps/legacy` real e o Chrome, num servidor local que imita os endereços do GitHub Pages.

| Pergunta | Resultado |
| --- | --- |
| O export funciona em `/coaxo/novo/`? | Sim. Links e arquivos saem com o prefixo certo |
| TypeScript 7.1.2 funciona com o Next.js 16.5.3? | Sim. O `next build` usa o `tsc` instalado no projeto |
| O service worker do legado controla `/coaxo/novo/`? | Sim, enquanto o app novo não tiver o dele. Ele guardou 13 arquivos do novo dentro do cache `coaxo-10-1` |
| E `/coaxo/novo` sem barra? | **Falha** (`ERR_FAILED`) com o service worker do legado instalado, mesmo se o novo já tiver o dele. Sem service worker, abre |
| Com um service worker próprio em `/coaxo/novo/`, quem controla? | Cada um a sua parte: o do novo em `/coaxo/novo/`, o do legado em `/coaxo/` |
| O legado apaga caches do app novo? | **Sim** (R8 confirmado): `coaxo-novo-1` e `outro-app` sumiram quando ele ativou; ficaram `coaxo-10-1` e `coaxo-fotos`. Ocorre também com quem abre o novo antes de abrir o atual pela primeira vez |
| O que acontece se o novo abrir o banco `coaxo` sem dizer a versão, num aparelho limpo? | **O legado quebra:** o banco nasce vazio na versão 1 e faltam as tabelas de registros |
| E se o novo subir o banco para a versão 4? | **O legado quebra** (`VersionError`) |
| O modelo do legado roda num Web Worker do Next.js sem cópia? | Sim. `lugar.onnx` e `ort.wasm` vieram de `/coaxo/` e responderam |
| Importar `onnxruntime-web` do npm duplica algo? | **Sim:** o build copia 14,8 MB de `.wasm`. Carregar o `ort.mjs` que já está em `/coaxo/vendor/ort/` resolve (a saída cai de 15 MB para 0,7 MB) |
| O site no ar é o do repositório? | O `sw.js` no ar tem o mesmo sha256 do repositório. Os outros arquivos não foram comparados |

## Inventário do site atual

O que o app novo precisa fazer antes da troca. Caminhos em `apps/legacy/`; os números são linhas.

| Nº | Funcionalidade | Arquivos | Usa |
| --- | --- | --- | --- |
| F1 | Moldura: abas, histórico e botão "voltar", rolagem por tela, folha (`dialog`), recados | `index.html`, `estilo.css`, `app.js:95-132`, `vigia.js` | — |
| F2 | Primeira tela: a mata, a perereca, os olhos que acendem com o álbum | `mata.js`, `olhos.js`, `app.js:164` | álbum |
| F3 | Lugar: GPS, busca de cidade, usar sem lugar | `lugar.js`, `app.js:386-401`, `catalogo.js` (`ondeFica`), `dados/cidades.json`, `mapa.json`, `mundo.json` | `localStorage` |
| F4 | Ajustes: sensibilidade, espécies em teste, luz vermelha, explicações, contagem, créditos, versão | `app.js:402-440`, `modelo/CREDITOS-cantos.txt` | `localStorage` |
| F5 | Ouvir pelo microfone: espectrograma, relógio, tela acesa, achados ao vivo, avisos de barulho | `som.js`, `captura.worklet.js`, `espectrograma.js`, `ouvido.js`, `decisao.js`, `app.js:182-258` | modelos do canto, banco |
| F6 | Abrir uma gravação e ouvir o exemplo | `app.js:259`, `som.js`, `modelo/exemplo.mp3` | modelos do canto, banco |
| F7 | Conferir um nome | `app.js:281-309`, `decisao.js` (`conferirNome`) | modelos do canto |
| F8 | Ensinar um canto, "O que eu ensinei", passar o arquivo adiante | `ensino.js`, `licoes.js`, `aprender.js`, `ouvido.js`, `modelo/contraste.*` | modelos do canto, banco |
| F9 | Foto: câmera, galeria, enquadrar, identificar; foto durante a escuta | `foto.js`, `olho.js`, `app.js:233-242`, `modelo/olho.*` | modelo da foto, banco |
| F10 | Certeza: porcentagem, frase, raridade, cruzar foto e canto | `juntar.js`, `decisao.js`, `dados/regua.json` | — |
| F11 | Por perto: lugar e época, por país, todas, busca e filtros | `perto.js`, `catalogo.js`, `app.js:317-352` | `lugar.onnx`, álbum |
| F12 | Guardar fotos e cantos da região para usar sem internet | `perto.js:32-35`, `cantos.js`, `fotos.js`, `foto.js:44` | caches |
| F13 | Página da espécie: fotos, cantos, mapa, tamanho em 3D, macho e fêmea, fontes | `pagina.js`, `mapa.js`, `fotos.js`, `cantos.js`, `catalogo.js`, `bicho3d.js` | iNaturalist e GBIF pela internet |
| F14 | Cantos por tipo, sonograma e explicação dos tipos | `cantos.js`, `dados/cantos.json`, `tipos.json`, `cantos/` | — |
| F15 | "Sapo, rã ou perereca?" | `grupos.js`, `figuras.js`, `bicho3d.js`, `bichos3d/`, `dados/grupos.json` | WebGL |
| F16 | Álbum: figurinhas, fases, família, figurinha com horas, meses, mapa e troca de foto | `album.js`, `olhos.js`, `mapa.js` | banco, `localStorage` |
| F17 | Registros: lista, detalhe, tocar, comparar cantos, juntar foto, apagar, baixar | `registro.js`, `gravacoes.js` | banco |
| F18 | Guardar tudo no aparelho | `gravacoes.js` | IndexedDB `coaxo`, versão 3 |
| F19 | Abrir sem internet, atualizar e reaproveitar o que é pesado | `sw.js` | caches `coaxo-10-1` e `coaxo-fotos` |
| F20 | Instalar no celular | `manifest.webmanifest`, `icones/`, `app.js` (`beforeinstallprompt`) | — |

Provas que já existem: `testes/testar_app.mjs` (F1 a F19 no navegador) e `testes/testar_regras.mjs` (F10). A lista de `ok` do primeiro é o roteiro de comparação para a troca.

## Ordem das entregas

Vai do que só lê para o que grava, e do leve para o que depende de modelo. Cada linha é uma ou mais PRs pequenas, com spec curta.

| Entrega | O que passa | Itens | Precisa de | Mexe em dados da pessoa? |
| --- | --- | --- | --- | --- |
| **E1** | Base do app e publicação dos dois | — | `por-ordem-na-casa` na `main` (D1) | não |
| E2 | "Sapo, rã ou perereca?" (D3) | F15, parte de F1 | E1 | não |
| E3 | Lugar e Ajustes | F3, F4, resto de F1 | E1 | preferências |
| E4 | Lista e busca de todas as espécies; página da espécie | F13, F14, parte de F11 | E1 | não |
| E5 | Por perto: lugar, época e país | resto de F11 | E3, E4 | não |
| E6 | Sem internet | F12, F19 | E4 e a correção do R8 (D2) | caches |
| E7 | Álbum e Registros, só para ver | leitura de F16, F17 e F18 | E4 | só lê |
| E8 | Ouvir, abrir gravação e exemplo; guardar o registro e contar no álbum | F2, F5, F6, F10, escrita de F18 | E5, E6, E7 e D4 | **grava** |
| E9 | Foto, e foto junto com o canto | F9 | E8 | **grava** |
| E10 | Mexer no álbum e nos registros: colar, apagar, trocar foto, comparar | resto de F16 e F17 | E8, E9 | **grava e apaga** |
| E11 | Conferir um nome | F7 | E8 | não |
| E12 | Ensinar um canto | F8 | E8 | **grava** |
| E13 | Troca de lugar, com instalação e atualização de quem já usa | F20 | tudo acima, plano próprio | todos |

E2, E3 e E4 podem andar ao mesmo tempo depois da E1, porque não dependem uma da outra. E11 e E12 também, depois da E8.

**Uma funcionalidade só conta como passada** quando faz o mesmo que a atual em celular e computador, tem testes e foi conferida lado a lado. Enquanto falta algo, o app novo diz isso e oferece o app atual.

## Desenho técnico

### Versões

Conferidas em 31/12/2026 no registro do npm, nas publicações oficiais e na documentação. Fixar o número exato no `package.json` (sem `^`) e conferir de novo ao instalar.

| Peça | Versão | Observação |
| --- | --- | --- |
| Node.js | 24 LTS, mínimo 24.15 | Suporte até abril de 2028. Next.js pede 20.9 ou mais; o protótipo rodou no 24.6, mas fixamos a linha mais nova |
| Next.js | 16.5.3 | App Router, `output: 'export'` |
| React e React DOM | 19.3.1 | |
| TypeScript | 7.1.2 | [Compatível pelo `tsc` do projeto](https://nextjs.org/docs/app/api-reference/config/typescript) |
| `@types/react`, `@types/react-dom` | linha 19 | Exato no lockfile |
| Biome | 2.6.12 | Usar `"preset": "recommended"`: o campo `recommended` está obsoleto |
| Vitest | 5.1.2 | Pede Node 22.12+, 24 ou 26+ |
| Playwright (`@playwright/test`) | 1.66.1 | |
| Gerenciador | npm, com `package-lock.json` | Um projeto só; não há ganho em pnpm ou workspaces agora |
| Ações do GitHub | `checkout@v7`, `setup-node@v7`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5` | Quatro delas já são usadas |

Não entram biblioteca de componentes, de estado nem de CSS. Se uma entrega precisar, a spec dela justifica.

### Arquivos novos

```
apps/web/
  .nvmrc                     24
  package.json, package-lock.json
  next.config.ts, tsconfig.json, biome.json
  vitest.config.ts, playwright.config.ts
  README.md
  scripts/
    assemble-site.ts         junta legado e novo em _site/
    serve-site.ts            serve _site/ em /coaxo/, como o GitHub Pages
    check-live-site.ts       compara o site no ar com _site/
  src/
    app/layout.tsx, page.tsx, page.module.css
    styles/tokens.css        variáveis de cor e fontes, com os nomes atuais
    styles/base.css          regras gerais mínimas
    lib/site-paths.ts        os dois endereços: do app e do que é compartilhado
  tests/                     Vitest
  e2e/                       Playwright
_site/                       gerado, ignorado pelo git
```

Os programas de `scripts/` são TypeScript executado direto pelo Node 24 (`node scripts/x.ts`), sem dependências. Não há `package.json` na raiz.

### Configuração do Next.js

```ts
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

const base: NextConfig = {
  basePath: '/coaxo/novo',
  trailingSlash: true,
  agentRules: false,
  turbopack: { root: import.meta.dirname },
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) {
    return { ...base, output: 'export' };
  }
  // The dev server borrows the legacy files from `bash iniciar.sh` (port 8000).
  return {
    ...base,
    rewrites: async () => [
      { source: '/coaxo/:path*', destination: 'http://127.0.0.1:8000/:path*', basePath: false },
    ],
  };
}
```

Por quê:

- **`trailingSlash: true` é obrigatório.** Sem ele, o link para o início vira `/coaxo/novo`, fora do alcance do futuro service worker e no caso que falha com o do legado.
- **`turbopack.root` fixo:** `npm i playwright` na raiz, como o `CLAUDE.md` ensina, cria lá outro `package-lock.json`, que confundiria o Next.js.
- **`agentRules: false`:** sem isso, `next dev` cria um `AGENTS.md`.
- **`rewrites` só no desenvolvimento:** o export não aceita. Como o modo de desenvolvimento não aponta tudo o que o export proíbe, vale o `npm run build`.
- Não usar `static_site_generator: next` na ação `configure-pages`: ela mexeria no `basePath`.

Regras para as entregas seguintes:

- Páginas por espécie usam um endereço com parâmetro (`/coaxo/novo/especie/?sci=Boana%20boans`), numa página só. São 7.897 espécies em `dados/mundo.json`: gerar uma página para cada multiplicaria os arquivos da publicação.
- Para sair do app novo rumo a `/coaxo/`, usar `<a>`, não `<Link>`: o `<Link>` soma `/coaxo/novo`.
- Sem `next/image` com otimização, rotas de servidor, cookies ou cabeçalhos: [o export não aceita](https://nextjs.org/docs/app/guides/static-exports).

### TypeScript e Biome

`tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `noEmit`, `isolatedModules`, `moduleResolution: "bundler"`, `erasableSyntaxOnly` (por causa dos programas rodados pelo Node), atalho `@/*` para `src/*`. O `next build` completa o arquivo na primeira vez (`allowJs`, `esModuleInterop`, `include`); o resultado vai para o git, e uma segunda execução não pode mudar nada.

`biome.json`: espaços (2), 100 colunas, `LF`, aspas simples, `;` sempre, e ligadas como erro as regras da seção 10 do `ESTILO.md`. Nomes conferidos na 2.6.12:

- `correctness/noUnusedVariables`
- `style/noDefaultExport`, `style/useSingleVarDeclarator`, `style/noHexColors`
- `suspicious/noEmptyBlockStatements`, `suspicious/noExplicitAny`, `suspicious/noVar`, `suspicious/noDoubleEquals`
- `complexity/noImportantStyles`
- `security/noDangerouslySetInnerHtml`

Exceções: `noDefaultExport` desligada em `page.tsx`, `layout.tsx` e `*.config.ts`; `noHexColors` desligada só em `src/styles/tokens.css`. O Biome só olha `apps/web`, sem `.next`, `out` e `next-env.d.ts`.

### Modelos e arquivos grandes, sem duplicar

`apps/legacy/` continua sendo o único dono de `modelo/`, `dados/`, `cantos/`, `fotos/`, `fontes/`, `icones/`, `bichos3d/` e `vendor/` (148 MB no total). O app novo usa os mesmos endereços:

```ts
// src/lib/site-paths.ts
export const APP_BASE = '/coaxo/novo/';
export const SHARED_BASE = '/coaxo/';
/** Receives a path inside apps/legacy (no leading slash) and returns its public URL. */
export function sharedUrl(path: string): string;
```

- **Nada de `apps/legacy` é importado pelo código do app novo** nem copiado para `public/`. Importar faria o build criar cópias com outro nome.
- **Mesmo endereço, mesma cópia:** modelos com `?v=<versao>`, como em `ouvido.js` e `olho.js` (`modelo/ouvido.onnx?v=...`). Assim o navegador não baixa de novo o que o app atual já guardou.
- **ONNX Runtime:** o Web Worker carrega `sharedUrl('vendor/ort/ort.mjs')` com `import(/* turbopackIgnore: true */ url)` e aponta `wasmPaths` para `vendor/ort/ort.wasm`. O pacote `onnxruntime-web` entra só para os tipos, na mesma versão do arquivo (hoje 1.31.1).
- **Trava:** a montagem recusa, na saída do app novo, qualquer `.onnx`, `.wasm`, `.bin`, `.pac` ou `.mp3`, qualquer arquivo acima de 1 MB e total acima de 10 MB.
- **O formato dos dados é um contrato.** Quem mudar `dados/` ou `modelo/` pela fábrica precisa rodar os testes dos dois apps.
- Na troca (E13), decide-se a nova casa desses arquivos. Até lá não se movem.

**Regras de decisão** (`decisao.js`, `juntar.js`, `licoes.js`, `aprender.js`): são reescritas em TypeScript, com nomes em inglês, quando a entrega precisar. Um teste passa as mesmas entradas pela versão antiga e pela nova e exige a mesma saída. Se alguém mudar um corte só no legado, o teste acusa. Os testes podem importar `apps/legacy`; o código do app, não.

### Publicação

Os dois saem num pacote só, porque o GitHub Pages troca o site inteiro a cada publicação.

```
apps/legacy/ ──────────────► _site/            → /coaxo/
apps/web/ ── next build ──► out/ ─► _site/novo/ → /coaxo/novo/
```

`.github/workflows/publicar.yml` passa a ter duas tarefas:

| Tarefa | Permissões | Passos |
| --- | --- | --- |
| `montar` | `contents: read` | checkout; Node pelo `.nvmrc`; em `apps/web`: `npm ci`, `npm run check`, `npm test`, `npm run build`, `npm run assemble`; `upload-pages-artifact` com `path: _site` |
| `publicar` (depois de `montar`) | `pages: write`, `id-token: write` | `configure-pages`; `deploy-pages` no ambiente `github-pages` |

- Dispara na `main` com `apps/legacy/**`, `apps/web/**` ou o próprio `publicar.yml`, e à mão, como hoje. Mantém `concurrency: pages`.
- Separar as tarefas evita que pacotes do npm rodem com permissão de publicar.
- `NEXT_TELEMETRY_DISABLED=1`; `NEXT_PUBLIC_BUILD_ID` recebe o `GITHUB_SHA` (local: `local`). No `setup-node`, `package-manager-cache: false`.
- **Falhou, não publica:** o site no ar fica como está. O custo é que um defeito no app novo segura também uma correção do atual. Saída: reverter o PR do app novo.
- As checagens dentro da publicação não substituem o F3: não rodam no PR. Os testes de navegador continuam manuais.
- Limites do Pages: site de até 1 GB, publicação de até 10 minutos e 100 GB de tráfego por mês. Hoje são 148 MB; a E1 soma menos de 1 MB.

### Service worker, caches e instalação

**Na E1 o app novo não registra service worker nem cria cache.** Quem já usa o atual terá o `/coaxo/novo/` servido pelo service worker do legado, internet primeiro. Consequências aceitas: cópias da página nova ficam no cache do legado até a próxima versão dele; em rede muito lenta (mais de 5 segundos), a primeira abertura pode falhar.

**Antes da E6, corrigir o `sw.js` do legado (R8 e D2),** num PR só dele:

1. Em `activate`, apagar só os caches antigos do próprio legado: nomes `coaxo-` seguidos de número, diferentes do atual. A expressão `/^coaxo-\d/` já é usada no arquivo.
2. Em `fetch`, não responder a nada de `/coaxo/novo` nem de `/coaxo/novo/...`. Isso resolve o endereço sem barra, os 5 segundos e as cópias misturadas.
3. Não mudar `CACHE` nem `VERSAO`: nenhum outro arquivo muda, e o navegador já percebe o `sw.js` diferente.

**Contrato do service worker do app novo (E6):**

| Tema | Regra |
| --- | --- |
| Endereço e alcance | `/coaxo/novo/sw.js`, alcance `/coaxo/novo/` |
| Nomes de cache | Sempre começam com `coaxo-novo-`. Só apaga os que começam assim |
| Lista de arquivos | Gerada na montagem a partir de `out/`, com o commit como versão. Nada escrito à mão (evita o R9) |
| Arquivos pesados compartilhados | Procurar no cache próprio, depois nos do legado (`coaxo-<número>`), depois na internet, guardando no próprio. Nunca gravar nem apagar em cache do legado |
| `coaxo-fotos` | Compartilhado, com as mesmas chaves de `fotos.js:32` e `:87`. Pode acrescentar; não pode apagar |
| Dados e modelo | `especies.json` e `cabeca.bin?v=` precisam ser da mesma versão; se não forem, não abrir o modelo |
| Navegação | Nunca devolver resposta com redirecionamento |

**Instalação:** o app novo não tem `manifest` até a E13. O alcance dele ficaria dentro do alcance do atual, arranjo que [o web.dev desaconselha](https://web.dev/articles/building-multiple-pwas-on-the-same-domain). Na troca, o app novo assume o `manifest` de `/coaxo/`, para o ícone já instalado continuar valendo.

### Dados guardados no navegador

Os dois apps têm a mesma origem (`https://gustaluna.github.io`), então enxergam os mesmos dados. **O app novo usa os mesmos, sem cópia nem conversão.** Na E1 não toca em nenhum.

IndexedDB `coaxo`, versão 3 (`gravacoes.js`):

| Tabela | Chave | O que guarda |
| --- | --- | --- |
| `fichas` | `id`, automático | registros |
| `sons` | número da ficha | áudio WAV |
| `fotos` | automática, fora do objeto | fotos da pessoa |
| `encontros` | `id`, automático | encontros do álbum |
| `licoes` | `id`, automático | lições, só em números |
| `ensinadas` | `sci` | espécies ensinadas |

`localStorage`, valores em JSON: `coaxo-lugar`, `coaxo-sensibilidade`, `coaxo-vermelha`, `coaxo-teste`, `coaxo-pais`, `coaxo-fotos`, `coaxo-escopo`, `coaxo-capas`.

Regras até a troca:

1. Abrir sempre com `indexedDB.open('coaxo', 3)` e com os mesmos passos de criação do legado. **Nunca abrir sem a versão e nunca usar outra.**
2. Não criar, renomear nem apagar tabela, índice ou campo. Ao regravar um objeto, manter os campos que o app novo não conhece.
3. Fechar a conexão em `versionchange`, como o legado. Em `VersionError`, avisar e não tentar consertar.
4. Dado próprio do app novo, se um dia precisar: banco `coaxo-novo` e chaves `coaxo-novo-...`.
5. Se o legado precisar da versão 4, os dois mudam na mesma publicação.
6. Antes da primeira entrega que grava (E8), há teste nos dois sentidos: o legado grava e o novo lê; o novo grava e o legado lê e mostra.

### Como verificar que `/coaxo/` não mudou

| Quando | Verificação | Passa se |
| --- | --- | --- |
| No PR da E1 | `git diff --quiet origin/main -- apps/legacy` (com `por-ordem-na-casa` já na `main`) | nenhuma diferença |
| Na montagem, sempre | `assemble-site` compara a lista e o sha256 de cada arquivo de `_site/`, sem `novo/`, com `apps/legacy/` | listas e somas iguais |
| Antes do PR | `testes/testar_regras.mjs` e `testes/testar_app.mjs` (com `CANAL=chromium`; veja V2 no backlog) | os dois passam |
| Depois de publicar | `check-live-site.ts` compara o site no ar com `_site/` | tudo igual |
| Depois de publicar | Abrir `/coaxo/`, conferir "Versão 10.1" nos Ajustes e ouvir o exemplo | funciona |

Hoje `origin/main:app` e `HEAD:apps/legacy` têm o mesmo código de árvore no git (`c9860fca7304e733e269825611d0908bfeb24d31`), com 1.796 arquivos. O sha256 do `sw.js` no ar começa com `3d37c839` e é igual ao do repositório.

O que a igualdade de arquivos não cobre é o navegador de quem abre os dois apps. Por isso há testes de convivência na E1.

### O que falta para `por-ordem-na-casa` ir para a `main`

Situação em 31/12/2026: a `main` (`afcbce9`) é ancestral do ramo, então não há conflito; a árvore do site é idêntica; o ramo `main` não tem proteção; só a `main` pode publicar no ambiente `github-pages`.

1. Arthur decide o momento (D1). A recomendação é ir antes da E1 e sozinho: se algo falhar, a causa é só a mudança de pastas.
2. Refazer as conferências no último commit: ancestral, árvore igual, `testar_regras`, `testar_app` e `testar_conferencia`. Nesta data, `testar_regras` e `testar_app` (com `CANAL=chrome`) passaram no ramo; `testar_conferencia` não foi rodado, por falta do `onnxruntime` do Python na máquina.
3. Conferir se há trabalho não enviado em `app/`, `dados/` ou `treino/` em outros computadores, sobretudo no da pesquisadora. Depois do `git pull`, os arquivos locais ignorados pelo git ficam no lugar antigo; `apps/fabrica/treino/lugar_antigo.py` avisa e mostra como mover.
4. Abrir o PR de `por-ordem-na-casa` para a `main`. Juntar **dispara a publicação**, porque muda `apps/legacy/**` e `publicar.yml`: o mesmo conteúdo sai de outra pasta.
5. Esperar uns 10 minutos (tempo de cache do Pages) e conferir o site no ar.
6. Se der errado: reverter o PR na `main`, o que publica de novo a partir de `app/`. Como o conteúdo é o mesmo, os aparelhos não precisam de versão nova.

A E1 sai de um ramo novo, criado a partir da `main` já atualizada.

## Partes e contratos

Partes da E1. A primeira cria a base; as outras correm em paralelo a partir dela.

| Parte | O que entrega | Contrato (o que recebe e o que devolve) | Depende de |
| --- | --- | --- | --- |
| P1. Base | `package.json`, lockfile, configurações, `.nvmrc`, `site-paths.ts`, página mínima, `.gitignore` (`apps/web/.next/`, `apps/web/out/`, `apps/web/next-env.d.ts`, `_site/`) | Comandos abaixo. `npm run build` cria `apps/web/out/index.html` com tudo em `/coaxo/novo/` | D1 |
| P2. Página | `layout.tsx`, `page.tsx`, estilos | Recebe `sharedUrl()` e `NEXT_PUBLIC_BUILD_ID`. Devolve a página de "Comportamento esperado". Fontes por `@font-face` com `/coaxo/fontes/...`, ícone `/coaxo/icones/icone.svg` | P1 |
| P3. Montagem e servidor local | `assemble-site.ts`, `serve-site.ts` e testes | Ver "Programas". Os testes usam pastas de mentira, sem esperar P2 | P1 |
| P4. Conferência do site no ar | `check-live-site.ts` e testes | Ver "Programas". Testado contra um servidor local | P1 |
| P5. Publicação | `publicar.yml` | Usa só os comandos do `package.json`; entrega `_site` | P1, nomes dos comandos de P3 |
| P6. Testes de navegador | `playwright.config.ts`, `e2e/` | Recebe `_site/` servido em `http://127.0.0.1:4173/coaxo/` | P2, P3 |
| P7. Textos | `apps/README.md`, `apps/web/README.md`, mapa do `CLAUDE.md`, backlog | Descreve o que foi feito | P2 a P6 |

Comandos do `package.json`:

| Comando | Faz |
| --- | --- |
| `npm run dev` | desenvolvimento em `/coaxo/novo/`; precisa de `bash iniciar.sh` na porta 8000 |
| `npm run check` | `biome check .` e `tsc --noEmit` |
| `npm test` | `vitest run` |
| `npm run build` | `next build` |
| `npm run assemble` | `node scripts/assemble-site.ts` |
| `npm run serve` | `node scripts/serve-site.ts` |
| `npm run e2e` | `playwright test`; liga o `serve` e supõe `_site/` montado |

`tsc --noEmit` precisa de `next-env.d.ts`, que o git ignora: `check` roda `next typegen` antes.

### Programas

**`assemble-site.ts`**, sem argumentos na linha de comando; exporta `assembleSite({ legacyDir, webDir, destDir })` para os testes.

- Recria `_site/` na raiz: legado na raiz, `out/` em `novo/`. Ignora arquivos que começam com ponto, como a ação do GitHub faz.
- Falha, com mensagem clara, se: faltar `out/index.html`; existir `apps/legacy/novo`; a trava de arquivos grandes acusar; ou a comparação com o legado der diferença.
- Imprime quantidade, bytes e um sha256 do conjunto do legado. Sai com 0 ou 1.

**`serve-site.ts`** `[--port 4173]`

- Serve `_site/` em `/coaxo/`, com os tipos corretos (`.mjs`, `.wasm`, `.webmanifest`). Pasta sem barra responde 301 para a versão com barra; o que não existe, 404. Só escuta em `127.0.0.1`.

**`check-live-site.ts`** `[--base https://gustaluna.github.io/coaxo/] [--full]`

- Sem `--full`: baixa e compara o sha256 de `.html`, `.js`, `.mjs`, `.css`, `.json`, `.webmanifest` e `.txt`; dos outros, compara só o tamanho (`HEAD`). Com `--full`, compara tudo e gasta uns 150 MB do tráfego do mês.
- Até 8 pedidos ao mesmo tempo, com nome de cliente genérico. Lista as diferenças e sai com 0 ou 1.
- Confere também `/coaxo/novo/`.

## Testes e critérios de aceite

### Vitest

- `sharedUrl` monta o endereço e recusa caminho que começa com `/` ou contém `..`.
- A montagem copia tudo; falha em cada um dos casos listados; percebe um byte trocado e um arquivo a mais.
- A conferência percebe conteúdo diferente, tamanho diferente e arquivo ausente.

### Playwright, sobre `_site/` em `/coaxo/`

1. `/coaxo/novo/` abre em 390 px e 1280 px, sem rolagem lateral, sem erro no console e sem resposta 4xx.
2. O botão leva ao app atual, e o "voltar" retorna.
3. Tem `noindex` e `lang="pt-BR"`; o botão recebe foco e abre pelo teclado; com JavaScript desligado, texto e botão aparecem.
4. Nenhum pedido sai da própria origem.
5. Num aparelho limpo, abrir só `/coaxo/novo/` não cria banco, `localStorage`, cache nem service worker.
6. Convivência: com o app atual aberto antes e o service worker ativo, `/coaxo/novo/` abre, e depois `/coaxo/` abre e carrega o modelo.
7. Convivência ao contrário: novo primeiro, atual depois; o atual guarda e lista um registro.
8. `/coaxo/novo` sem barra, com o service worker do legado: marcado com `test.fail`, para avisar quando a correção D2 chegar.

### Pronto quando

- [ ] `npm ci`, `check`, `test`, `build`, `assemble` e `e2e` passam num clone limpo com Node 24.
- [ ] `git diff --quiet origin/main -- apps/legacy` passa.
- [ ] `testar_regras.mjs` e `testar_app.mjs` passam.
- [ ] `out/` tem menos de 2 MB e nenhum modelo, som ou foto.
- [ ] Dois OKs da revisão, como pede o processo.
- [ ] Depois de publicar: `check-live-site.ts` passa e as duas páginas foram abertas num celular. O PR é junto por uma pessoa.

**Para voltar atrás:** reverter o PR da E1. A publicação seguinte tira `/coaxo/novo/`. Não há dado nem cache do app novo para limpar.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| O app novo estragar o banco da pessoa, sem cópia de segurança (R1 adiado) | A E1 não toca nele; regras de "Dados"; testes nos dois sentidos; D4 antes da E8 |
| O legado apagar os caches do app novo (R8) | Nenhum cache antes da correção D2 |
| Alguém abrir `/coaxo/novo` sem barra | Divulgar com a barra; corrigir em D2 |
| Copiar arquivos grandes sem perceber | Trava na montagem |
| O app novo travar uma correção do atual | Reverter o PR do app novo; manter as entregas pequenas |
| Regras duplicadas se separarem | Teste que compara as duas versões |
| Dobrar o tráfego (R4) | Mesmos endereços para os dois apps; conferir em cada entrega que nada pesado é baixado duas vezes |
| Textos sobre bichos perderem a fonte | Ler os mesmos `dados/*.json`, com fonte e crédito ao lado; na biologia, a pesquisadora decide |
| Versões mudarem até a implementação | Conferir de novo ao instalar; anotar a diferença aqui |

## Dúvidas e respostas

### Já decidido por Arthur

- Next.js estático em `apps/web`, publicado em `/coaxo/novo/`; o atual fica em `/coaxo/` e não muda.
- TypeScript estrito, Biome, CSS Modules.
- Exportar e importar o álbum: adiado (31/12/2026).

### Só Arthur pode decidir

| Nº | Pergunta | Opções | Recomendação |
| --- | --- | --- | --- |
| D1 | Quando `por-ordem-na-casa` vai para a `main`? | **a)** agora, sozinho, antes da E1; **b)** junto com a E1 | **a**: se algo falhar, a causa é clara |
| D2 | Pode haver uma correção pequena no `sw.js` do app atual (R8 e o endereço sem barra)? | **a)** sim, num PR próprio, depois da E1 e antes da E6; **b)** não mexer, e o app novo fica sem uso garantido offline até a troca | **a**: a tela não muda, e sem isso o legado apaga o que o novo guardar |
| D3 | Qual a primeira funcionalidade depois da base? | **a)** "Sapo, rã ou perereca?"; **b)** lista e página das espécies; **c)** ouvir pelo microfone | **a**: não usa modelo nem dados da pessoa |
| D4 | O app novo pode gravar no álbum e nos registros sem existir cópia de segurança? | **a)** não: exportar o álbum volta à fila antes da E8; **b)** sim, só com os testes de convivência | **a**: esses dados só existem no aparelho da pessoa. Não trava E1 a E7 |

Para validar e começar a E1, só a D1 é necessária.

### Escolhas feitas aqui, que o validador pode mudar

- A página da E1 é pública, mas sem link e fora dos buscadores.
- Os textos da página da E1.
- O app novo não se instala no celular até a troca.
- A falha na montagem do app novo segura a publicação inteira.

### Registro

| Data | Pergunta | Resposta | Quem decidiu |
| --- | --- | --- | --- |
| — | — | — | — |
