# Site novo em Next.js (`apps/web`), publicado em `/coaxo/novo/`

Situação: validada
Validada por: Arthur em 31/12/2026

Escrita em 31/12/2026, sobre o ramo `por-ordem-na-casa` (commit `24278a4`). Segue [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md) e continua o [item 1 do backlog](../../BACKLOG.md#1-migração-lado-a-lado-prioridade-máxima) e o [documento do monorepo](../../superpowers/specs/2026-12-30-monorepo-design.md).

**Spec irmã:** [Exportar o álbum (site atual)](https://github.com/Gustaluna/coaxo/blob/spec/exportar-album/docs/specs/2026-12-31-exportar-album/spec.md), no ramo `spec/exportar-album`, também aguardando validação. Ela cria a versão 10.2 do site atual e define o formato do arquivo que o app novo vai importar.

**Numeração das decisões:** as desta spec são **SN-1 a SN-4** ("site novo"); as da spec irmã aparecem aqui como **EA-D1 a EA-D5** ("exportar álbum"). "F1 a F20", aqui, são os itens do inventário; as etapas F1 a F4 do backlog vêm sempre com "do backlog".

**O que esta spec libera:** a entrega 1 (E1), detalhada aqui. As entregas E2 em diante têm aqui a ordem e as regras comuns; cada uma ganha a própria spec curta antes de ser feita.

## Objetivo

Criar a casa do app novo e publicá-la ao lado do atual, sem que nada mude para quem usa `/coaxo/`. Depois, passar as funcionalidades uma a uma, até o novo fazer tudo o que o atual faz e os dois trocarem de lugar.

Ao fim da E1:

- `https://gustaluna.github.io/coaxo/` entrega os mesmos arquivos de `apps/legacy` que já estavam no ar antes da E1, byte por byte;
- `https://gustaluna.github.io/coaxo/novo/` mostra uma página simples do app novo, com a cara do Coaxo e um botão para o app atual;
- os dois saem da mesma publicação, e nenhum modelo, foto ou canto foi copiado.

## Fora do escopo

- Qualquer mudança em `apps/legacy/` na E1 e nas outras entregas do app novo, inclusive um link para ele. Há uma exceção, a E1b, que corrige o `sw.js` do site atual num PR só dela. A versão 10.2 é da spec irmã.
- Criar o arquivo de exportação e mudar o formato dele: é da spec irmã. Aqui entra só a importação (E7b).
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
| A pessoa abre `/coaxo/novo` **sem a barra no fim** e já usou o app atual | O navegador mostra erro de conexão. É uma limitação do `sw.js` atual (medida abaixo) até a E1b, se SN-2 for "sim". Divulgar sempre o endereço com a barra |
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
| A correção proposta para o `sw.js` (E1b) funciona? | Sim. Num navegador que tinha a 10.1, depois de atualizar: `coaxo-novo-1`, `outro-app` e `coaxo-fotos` continuaram, `coaxo-10-1` saiu, o arquivo pesado foi reaproveitado, `/coaxo/novo` sem barra abriu, nada do app novo entrou no cache do legado e `/coaxo/` abriu sem internet |
| O modelo do legado roda num Web Worker do Next.js sem cópia? | Sim. `lugar.onnx` e `ort.wasm` vieram de `/coaxo/` e responderam |
| Importar `onnxruntime-web` do npm duplica algo? | **Sim:** o build copia 14,8 MB de `.wasm`. Carregar o `ort.mjs` que já está em `/coaxo/vendor/ort/` resolve (a saída cai de 15 MB para 0,7 MB) |
| O site no ar é o do repositório (versão 10.1)? | O `sw.js` no ar tem o mesmo sha256 do repositório. Os outros arquivos não foram comparados |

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
| F19 | Abrir sem internet, atualizar e reaproveitar o que é pesado | `sw.js` | caches `coaxo-<versão>` (hoje `coaxo-10-1`; `coaxo-10-2` com a spec irmã; `coaxo-10-3` com a E1b) e `coaxo-fotos` |
| F20 | Instalar no celular | `manifest.webmanifest`, `icones/`, `app.js` (`beforeinstallprompt`) | — |

A versão 10.2 acrescenta "Exportar meu álbum", em Ajustes e no fim do Álbum, sempre com tudo. O app novo também precisa exportar antes da troca (E10), no mesmo formato e nos dois lugares.

Provas que já existem: `testes/testar_app.mjs` (F1 a F19 no navegador) e `testes/testar_regras.mjs` (F10). A lista de `ok` do primeiro é o roteiro de comparação para a troca.

## Ordem das entregas

Vai do que só lê para o que grava, e do leve para o que depende de modelo. Cada linha é uma ou mais PRs pequenas, com spec curta.

| Entrega | O que passa | Itens | Precisa de | Mexe em dados da pessoa? |
| --- | --- | --- | --- | --- |
| **E1** | Base do app e publicação dos dois | — | `por-ordem-na-casa` na `main` para publicar (SN-1) | não |
| **E1b** | Correção do `sw.js` do site atual, versão 10.3 | R8 e, conforme SN-2, o endereço sem barra | E1 publicada | não; só os caches do legado |
| E2 | Moldura do app e "Sapo, rã ou perereca?" (SN-3) | F1, F15, e o visor 3D e o tocador de canto que E4 reaproveita | E1 | não |
| E3 | Lugar e Ajustes | F3, F4 | E2 | preferências |
| E4 | Lista e busca de todas as espécies; página da espécie | F13, F14, "Todas" de F11 | E2 | não |
| E5 | Por perto: lugar, época e país | resto de F11, menos o que depende do álbum | E3, E4 | não |
| E6 | Sem internet | F19, F12 | E5 (que já traz E3 e E4) e E1b publicada | caches |
| E7 | Álbum e Registros, só para ver | leitura de F16, F17 e F18; F10; marcas do álbum em F11 e F13 | E5 | só lê |
| **E7b** | Importar o arquivo do álbum | contrato da spec irmã | E7; versão 10.2 publicada; `backup-v1.zip` | **grava, só acrescenta** |
| E8 | Ouvir, abrir gravação e exemplo; guardar o registro e contar no álbum | F2, F5, F6, escrita de F18 | E6 e E7b (com SN-4 = a) | **grava** |
| E9 | Foto, foto junto com o canto e o modelo da foto em F12 | F9 | E8 | **grava** |
| E10 | Mexer no álbum e nos registros: colar, apagar, trocar foto, comparar; exportar | resto de F16 e F17 | E8, E9 | **grava e apaga** |
| E11 | Conferir um nome | F7 | E8 | não |
| E12 | Ensinar um canto; treinar de novo o que a importação deixou pendente | F8 | E7b, E8 | **grava** |
| E13 | Troca de lugar, com instalação e atualização de quem já usa | F20 | tudo acima, plano próprio | todos |

**O que anda ao mesmo tempo:**

- **E1b e E2** correm juntas depois da E1: os arquivos não se cruzam. A E1b muda `sw.js` e `app.js` do legado, cria `testes/testar_sw.mjs` e, em `apps/web/`, só toca em `e2e/legacy-coexistence.spec.ts`. A E2 trabalha no resto de `apps/web/`, põe os testes dela em arquivos próprios e não edita esse. Se a E2 fizer um teste de convivência falhar, o caso vai ao coordenador. A segunda a ser juntada atualiza o ramo com a `main` e roda de novo os testes das duas. A E1b vem cedo para a correção já estar nos aparelhos quando a E6 chegar.
- **Entre as entregas do app novo, a E2 vai sozinha:** cria a moldura, que todas as outras usam.
- **E3 e E4** correm juntas depois da E2, pelo contrato da moldura abaixo.
- **E6 e E7** correm juntas depois da E5. A E6 mexe em service worker, montagem e no botão de guardar a região; a E7, em leitura do banco e nas telas dela.
- **E9, E11 e E12** podem correr juntas depois da E8, se as specs delas separarem os arquivos.

**Por que E6 depende da E5:** "Guardar tudo daqui" (F12) usa a lista de espécies do lugar e da época. O lugar vem da E3, os cantos e fotos da E4 e a lista da E5. O modelo da foto, que o site atual também guarda, entra nesse botão só na E9; até lá, o texto diz que a foto ainda não funciona no app novo.

**Por que F10 vem na E7:** os registros guardam as notas, e a porcentagem é calculada ao mostrar (`juntarTudo`, em `registro.js:17`).

**O que a SN-4 muda na tabela.** Ela está escrita para a opção recomendada, a):

| Entrega | SN-4 = a) importar antes de gravar | SN-4 = b) basta exportar publicado |
| --- | --- | --- |
| E7b | Vem antes da E8. Precisa de E7, 10.2 e `backup-v1.zip` | Mesmas dependências, mas pode ser feita a qualquer hora depois da E7, até antes da E13. Pode correr junto com a E8 |
| E8 | Precisa de E6 **e E7b** | Precisa de E6 e E7, com a 10.2 publicada. **Não espera a E7b** |
| E9, E10 e E11 | Sem mudança | Sem mudança |
| E12 | Precisa de E7b e E8 | Precisa só da E8. O treino das lições importadas fica com a que vier por último, E7b ou E12 |
| E13 | Precisa de tudo | Precisa de tudo, inclusive da E7b |

### Contrato da moldura (E2)

Quem faz a E2 é dono de `src/frame/`. Depois dela, cada entrega só mexe no que está na última coluna. Mudar o contrato passa pelo coordenador.

| Peça | Contrato | Quem mexe depois |
| --- | --- | --- |
| `AppFrame` | `({ children })`. Faixa de cima, área da tela e abas. Fica no `layout.tsx` | ninguém |
| `NAV_ITEMS` (`nav-items.ts`) | lista de `{ href, label, icon }`. Só mostra o que já existe no app novo; o resto fica num link para o app atual | E4, E7 e E8: uma linha cada |
| `HeaderActions` (`header-actions.tsx`) | `() => ReactNode`; vazio na E2 | só a E3: botões de lugar e Ajustes |
| `Screen` | `({ title, backHref?, children })`. A tela rola por dentro e volta para onde estava | ninguém |
| `useSheet()` | `{ open(content: ReactNode, label: string): void; close(): void }`. O "voltar" fecha a folha antes de sair da tela | ninguém |
| `useToast()` | `(message: string) => void` | ninguém |
| `useNearViewport` | `(ref, onNear, margin = 700)`; usa a `Screen` como raiz, como `vigia.js` | ninguém |
| `Viewer3d` (`src/viewer3d/`) | `({ items, label })`; mostra a imagem parada sem WebGL | ninguém |
| `SongPlayer` (`src/songs/`) | `play(url)`, `stop()`; toca um canto por vez | E4 acrescenta tipos de canto e sonograma |

A E3 é dona de `src/preferences/`, e a E4, de `src/species/`. Uma não importa a outra: na E4, a página da espécie sai sem o que depende do lugar, e a E5 liga as duas. Se SN-3 escolher outra primeira funcionalidade, a moldura vai junto com ela.

**Uma funcionalidade só conta como passada** quando faz o mesmo que a atual em celular e computador, tem testes e foi conferida lado a lado. Enquanto falta algo, o app novo diz isso e oferece o app atual.

## Importar o álbum (E7b)

O app novo lê o arquivo criado por "Exportar meu álbum" no site atual. **O contrato é a seção "Formato do arquivo, versão 1" da spec irmã**, inclusive "Obrigações de quem importa"; se houver diferença, vale ela. Esta seção diz como a importação entra no plano; a E7b ainda terá spec curta própria.

**O que a pessoa vê:** em Ajustes, "Importar um álbum". Ela escolhe um ou mais arquivos, vê o que há neles e o que é novo, e confirma. No fim, o app conta o que entrou, o que já existia e o que faltou. Importar só acrescenta: nada é apagado nem substituído.

Quem usa o mesmo navegador não precisa importar: o app novo já enxerga o mesmo banco. O arquivo serve para trocar de aparelho, juntar o app instalado com o navegador ou recuperar dados perdidos. A tela explica isso.

**Partes e contratos:**

| Parte | Contrato |
| --- | --- |
| `src/backup/zip-reader.ts` | `readZip(file: Blob): Promise<Map<string, Blob>>`. Só ZIP sem compressão; as entradas são fatias (`slice`) do arquivo, sem carregar tudo na memória |
| `src/backup/validate.ts` | `validateBackup(files): Promise<ValidBackup>`. Confere `format`, `version`, tipos, limites, caminhos, `bytes` e `crc32`, lendo em pedaços |
| `src/backup/merge-plan.ts` | `planMerge(backup, current): MergePlan`. Função pura: decide o que é novo pela tabela de igualdade da spec irmã |
| `src/backup/apply.ts` | `applyMerge(plan): Promise<ImportSummary>`. Dá números novos e refaz as cinco ligações |

**Regras:**

1. Validar tudo primeiro e gravar depois, numa só transação do IndexedDB por arquivo. Se faltar espaço ou algo falhar, nada daquele arquivo entra. `capas` e preferências ficam no `localStorage`, fora da transação: são gravadas em seguida, e repetir a importação completa o que faltou.
2. Aceitar as partes em qualquer ordem e em momentos diferentes. Faltando uma parte, dizer qual.
3. `version` maior que 1: "Este arquivo é de uma versão mais nova do Coaxo".
4. O banco continua `coaxo`, versão 3, com os campos de hoje. O app atual, quando aberto de novo, precisa mostrar o que entrou.
5. **Espécies ensinadas:** se a espécie não existe no aparelho, entram as lições e o que foi aprendido. Se já existe e o arquivo traz lições novas dela, o certo é treinar de novo, e isso só chega na E12. Até lá, essas lições **não entram**, e o resumo diz quais espécies ficaram de fora e que o arquivo deve ser guardado para importar outra vez. Repetir não duplica nada.

**Aceite:**

- `testes/exemplos/backup-v1.zip`, da spec irmã (T4), entra num navegador limpo com as contagens certas, a ligação quebrada, o item de `missing` e textos com `<b>` mostrados como texto.
- Exportar e importar no mesmo navegador dá **zero itens novos**. Importar duas vezes num navegador limpo, também na segunda.
- Partes fora de ordem dão o mesmo resultado.
- Arquivo cortado, comprimido, com CRC errado, caminho estranho ou outro `format` é recusado sem mudar o banco.
- Interromper no meio não deixa dados pela metade.
- Depois de importar, o app atual abre, lista os registros e mostra o álbum.
- Arquivo incompleto recebe uma mensagem que manda exportar de novo.

**Arquivos salvos em iPhone e Android de verdade** não são condição de aceite. A exportação será publicada sem teste nesses aparelhos (EA-D5), e ninguém foi indicado para fornecer os arquivos: é o ponto em aberto PA-1. Se eles existirem, são importados como prova a mais. Se ninguém fornecer, a E7b sai com as provas acima, a entrega registra "não testado com arquivo de iPhone nem de Android" e o risco continua aberto.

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
| `@types/node` | 24.19.5 | Tipos do Node, para as configurações e os programas de `scripts/`; acrescentado na P1 |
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
    app/layout.tsx, page.tsx, not-found.tsx, page.module.css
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
  generateBuildId: () => process.env.NEXT_PUBLIC_BUILD_ID || 'local',
  agentRules: false,
  experimental: { agentUpgrade: false },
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
- **`generateBuildId` é obrigatório.** Sem ele, o Next.js sorteia um identificador a cada build, que vira nome de pasta e entra no HTML: dois builds do mesmo commit saem diferentes, e `check-live-site` nunca passa (achado na revisão da E1).
- **`src/app/not-found.tsx` é obrigatório,** com o título em `metadata` e sem `<title>` no JSX. Na 404 padrão do Next.js 16.5.3, o `<title>` sai ora antes, ora depois das outras tags, e `check-live-site` acusa diferenças falsas (achado na revisão da E1). Como o GitHub Pages só usa o `404.html` da raiz, essa página só aparece em `/coaxo/novo/404.html`.
- **`turbopack.root` fixo:** `npm i playwright` na raiz, como o `CLAUDE.md` ensina, cria lá outro `package-lock.json`, que confundiria o Next.js.
- **`agentRules: false` e `experimental.agentUpgrade: false`:** sem os dois, `next dev` cria um `AGENTS.md` (visto na implementação da P1, com a 16.5.3).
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

Exceções: `noDefaultExport` desligada em `page.tsx`, `layout.tsx`, `not-found.tsx` e `*.config.ts`; `noHexColors` desligada só em `src/styles/tokens.css`. O Biome só olha `apps/web`, sem `.next`, `out` e `next-env.d.ts`.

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
- As checagens dentro da publicação não substituem o F3 do backlog: não rodam no PR. Os testes de navegador continuam manuais.
- Limites do Pages: site de até 1 GB, publicação de até 10 minutos e 100 GB de tráfego por mês. Hoje são 148 MB; a E1 soma menos de 1 MB.

### Service worker, caches e instalação

**Na E1 o app novo não registra service worker nem cria cache.** Quem já usa o atual terá o `/coaxo/novo/` servido pelo service worker do legado, internet primeiro. Consequências aceitas: cópias da página nova ficam no cache do legado até a próxima versão dele; em rede muito lenta (mais de 5 segundos), a primeira abertura pode falhar.

**O R8 é corrigido aqui, na E1b,** e não na versão de exportar: decisão de Arthur em EA-D4 (31/12/2026).

#### E1b: correção do `sw.js` do site atual

Um PR só, logo depois da E1 publicada, com spec curta própria. A lista completa do que ele toca (em `apps/legacy/`, no jeito e no idioma dos arquivos):

| Arquivo | Mudança |
| --- | --- |
| `apps/legacy/sw.js`, `activate` | Apagar só os caches antigos do próprio legado: o filtro passa a ser `/^coaxo-\d/.test(n) && n !== CACHE` |
| `apps/legacy/sw.js`, `fetch` (se SN-2 = a) | Não responder a `/coaxo/novo` nem ao que está abaixo. O caminho é calculado de `registration.scope`, para valer também no teste local: `new URL('novo', registration.scope).pathname`, igual ou seguido de `/` |
| `apps/legacy/sw.js`, `CACHE` | `coaxo-10-2` → `coaxo-10-3` |
| `apps/legacy/app.js`, `VERSAO` | `10.3, de <data da publicação>` |
| `testes/testar_sw.mjs` | **Novo**: o teste da tabela abaixo. Usa o Playwright como `testar_app.mjs`, sem mudar o `package.json` de `apps/web` |
| `apps/web/e2e/legacy-coexistence.spec.ts` (se SN-2 = a) | Tira o `test.fail` do teste 8, criado na E1 |

- 10.3 supõe que a 10.2 foi a última. Se algum número já tiver sido usado (a spec irmã reserva `coaxo-10-3` para desfazer a 10.2), usar o próximo livre, igual nos dois lugares.
- O nome novo casa com `/^coaxo-\d/`: `reaproveitar` traz os modelos já baixados, e o aparelho só baixa de novo os arquivos leves.
- A tela não muda, fora o número da versão. Nenhum dado da pessoa é tocado.
- **A correção vale para cada aparelho quando ele abre o app com internet e recebe a 10.3.** Quem ativa é o código novo, então a atualização da 10.2 para a 10.3 já não apaga caches alheios.

**Como verificar a E1b:**

| Quando | Verificação | Passa se |
| --- | --- | --- |
| No PR | `git diff --name-only origin/main -- apps/legacy` | só `sw.js` e `app.js`; fora de `apps/legacy`, só os arquivos de teste da lista acima |
| No PR | `CACHE` e `VERSAO` | mesmo número, nunca usado antes |
| Teste novo, `testes/testar_sw.mjs` | Instalar a versão da `main`, criar `coaxo-novo-teste`, `outro-app` e `coaxo-fotos`, trocar pela nova e esperar ativar | os três continuam; só fica um cache `coaxo-<número>`, o novo; os modelos vieram do aparelho |
| Mesmo teste | Abrir `/coaxo/novo/` antes e `/coaxo/` depois, num navegador limpo | o cache do app novo continua |
| Mesmo teste, se SN-2 = a | Abrir `/coaxo/novo` sem barra | abre, e nada do app novo entra no cache do legado |
| Mesmo teste | Banco e `localStorage` antes e depois; abrir `/coaxo/` sem internet | iguais; abre |
| No PR | `testar_regras.mjs` e `testar_app.mjs` | passam |
| Depois de publicar | `check-live-site.ts`; abrir num aparelho que tinha a 10.2 | tudo igual; Ajustes mostra 10.3 e o álbum está lá |

O teste precisa falhar com o `sw.js` de antes, como pede o `ESTILO.md`.

**Para desfazer a E1b:** voltar o código com um `CACHE` novo, nunca com um nome antigo. Depois da E6, qualquer volta precisa **manter o filtro do `activate`**; sem ele, o legado apaga de novo o que o app novo guardou.

**Bloqueado até a E1b estar publicada:**

- a **E6**, e por ela a E8 e tudo o que vem depois (E9 a E13);
- em qualquer entrega: registrar service worker do app novo, criar cache `coaxo-novo-...` ou prometer uso sem internet.

**Não fica bloqueado:** E2, E3, E4, E5, E7 e E7b, que não criam cache.

**Contrato do service worker do app novo (E6):**

| Tema | Regra |
| --- | --- |
| Endereço e alcance | `/coaxo/novo/sw.js`, alcance `/coaxo/novo/` |
| Nomes de cache | Sempre começam com `coaxo-novo-`. Só apaga os que começam assim |
| Lista de arquivos | Gerada na montagem a partir de `out/`, com o commit como versão. Nada escrito à mão (evita o R9 do backlog) |
| Arquivos pesados compartilhados | Procurar no cache próprio, depois nos do legado (qualquer `coaxo-<número>`, sem fixar a versão), depois na internet, guardando no próprio. Nunca gravar nem apagar em cache do legado |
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

`localStorage`, valores em JSON: `coaxo-lugar`, `coaxo-sensibilidade`, `coaxo-vermelha`, `coaxo-teste`, `coaxo-pais`, `coaxo-fotos` (o lugar guardado para usar sem internet; não vai no arquivo exportado), `coaxo-escopo`, `coaxo-capas`.

Regras até a troca:

1. Abrir sempre com `indexedDB.open('coaxo', 3)` e com os mesmos passos de criação do legado (a 10.2 não muda o banco). **Nunca abrir sem a versão e nunca usar outra.**
2. Não criar, renomear nem apagar tabela, índice ou campo. Ao regravar um objeto, manter os campos que o app novo não conhece.
3. Fechar a conexão em `versionchange`, como o legado. Em `VersionError`, avisar e não tentar consertar.
4. Dado próprio do app novo, se um dia precisar: banco `coaxo-novo` e chaves `coaxo-novo-...`.
5. Se o legado precisar da versão 4, os dois mudam na mesma publicação.
6. Antes da primeira entrega que grava (E7b), há teste nos dois sentidos: o legado grava e o novo lê; o novo grava e o legado lê e mostra.

### Como verificar que `/coaxo/` não mudou

| Quando | Verificação | Passa se |
| --- | --- | --- |
| No PR de qualquer entrega do app novo, menos a E1b | `git diff --quiet origin/main -- apps/legacy` (com `por-ordem-na-casa` já na `main`) | nenhuma diferença |
| Na montagem, sempre | `assemble-site` compara a lista e o sha256 de cada arquivo de `_site/`, sem `novo/`, com `apps/legacy/` | listas e somas iguais |
| Antes do PR | `testes/testar_regras.mjs` e `testes/testar_app.mjs` (com `CANAL=chromium`; veja V2 no backlog) | os dois passam |
| Depois de publicar | `check-live-site.ts` compara o site no ar com `_site/` | tudo igual |
| Depois de publicar | Abrir `/coaxo/`, conferir nos Ajustes a mesma versão que está em `VERSAO` (`apps/legacy/app.js`) e ouvir o exemplo | versão igual à de antes da E1: 10.2, na ordem recomendada; 10.1, se a 10.2 ainda não saiu |

Em 31/12/2026, na versão 10.1, `origin/main:app` e `HEAD:apps/legacy` têm o mesmo código de árvore no git (`c9860fca7304e733e269825611d0908bfeb24d31`), com 1.796 arquivos. O sha256 do `sw.js` no ar começa com `3d37c839` e é igual ao do repositório. **Esses números valem só para a 10.1:** a 10.2 e a 10.3 mudam os arquivos. As verificações comparam sempre com a `main` do momento, nunca com um valor escrito aqui.

O que a igualdade de arquivos não cobre é o navegador de quem abre os dois apps. Por isso há testes de convivência na E1.

### O que falta para `por-ordem-na-casa` ir para a `main`

Situação em 31/12/2026: a `main` (`afcbce9`) é ancestral do ramo, então não há conflito; a árvore do site é idêntica; o ramo `main` não tem proteção; só a `main` pode publicar no ambiente `github-pages`.

1. Arthur decide a ordem (SN-1). A recomendada combina com a spec irmã, que parte da `main` com o site ainda em `app/`:
   1. publicar a 10.2 na `main`;
   2. levar a `main` para `por-ordem-na-casa` com `git merge`, como descreve a spec irmã em "Publicar e levar para `por-ordem-na-casa`";
   3. juntar `por-ordem-na-casa` na `main`, sozinho;
   4. juntar a E1;
   5. juntar a E1b (versão 10.3).

   Na ordem inversa, o ramo da 10.2 precisa ser criado, ou atualizado, sobre a `main` com `apps/legacy/`, e os caminhos da spec irmã mudam.
2. Refazer as conferências no último commit: `main` ancestral do ramo, `origin/main:app` igual a `HEAD:apps/legacy` (já com a 10.2), `testar_regras`, `testar_app` e `testar_conferencia`. Nesta data, `testar_regras` e `testar_app` (com `CANAL=chrome`) passaram no ramo; `testar_conferencia` não foi rodado, por falta do `onnxruntime` do Python na máquina.
3. Conferir se há trabalho não enviado em `app/`, `dados/` ou `treino/` em outros computadores, sobretudo no da pesquisadora. Depois do `git pull`, os arquivos locais ignorados pelo git ficam no lugar antigo; `apps/fabrica/treino/lugar_antigo.py` avisa e mostra como mover.
4. Abrir o PR de `por-ordem-na-casa` para a `main`. Juntar **dispara a publicação**, porque muda `apps/legacy/**` e `publicar.yml`: o mesmo conteúdo sai de outra pasta.
5. Esperar uns 10 minutos (tempo de cache do Pages) e conferir o site no ar.
6. Se der errado: reverter o PR na `main`, o que publica de novo a partir de `app/`. Como o conteúdo é o mesmo, os aparelhos não precisam de versão nova.

A E1 pode ser escrita antes, num ramo criado de `por-ordem-na-casa`, depois da validação. Nesse período, compare `apps/legacy` com `origin/por-ordem-na-casa`. O PR para a `main` só abre depois do passo 3 da ordem, com o ramo atualizado. Assim a espera pela 10.2 segura a publicação, não o trabalho.

## Partes e contratos

Partes da E1. A primeira cria a base; as outras correm em paralelo a partir dela.

| Parte | O que entrega | Contrato (o que recebe e o que devolve) | Depende de |
| --- | --- | --- | --- |
| P1. Base | `package.json`, lockfile, configurações, `.nvmrc`, `site-paths.ts`, página mínima, `.gitignore` (`apps/web/.next/`, `apps/web/out/`, `apps/web/next-env.d.ts`, `apps/web/tsconfig.tsbuildinfo`, `apps/web/test-results/`, `apps/web/playwright-report/`, `_site/`) | Comandos abaixo. `npm run build` cria `apps/web/out/index.html` com tudo em `/coaxo/novo/` | validação da spec |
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
- Falha de rede, 429 e 5xx são tentados mais duas vezes; cada endereço do servidor tem 5 s para conectar (o padrão do Node é 250 ms). Os dois números foram escolhidos, não medidos.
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
8. `/coaxo/novo` sem barra, com o service worker do legado: marcado com `test.fail`. Os testes 6 a 8 ficam juntos em `e2e/legacy-coexistence.spec.ts`, separados dos outros. A E1b, se SN-2 = a, tira a marca; se SN-2 = b, ele fica.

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
| O app novo estragar o banco da pessoa | Exportar (10.2) e importar (E7b) existem antes da E8; regras de "Dados"; testes nos dois sentidos; SN-4 |
| Importar um arquivo ruim ou malicioso | Validar tudo antes de gravar; uma transação; só acrescentar |
| O formato mudar depois da E7b | A versão 1 é fixa; `backup-v1.zip` fica nos testes dos dois apps |
| `por-ordem-na-casa` e a 10.2 se cruzarem | Seguir a ordem de SN-1 |
| O legado apagar os caches do app novo (R8) | E1b antes da E6; nenhum cache do app novo até lá; ao desfazer, manter o filtro |
| O arquivo exportado sair incompleto num iPhone ou Android (publicado sem teste neles, EA-D5) | A E7b confere tamanho e CRC e explica o erro. Sem arquivos reais, o risco continua (PA-1) |
| Alguém abrir `/coaxo/novo` sem barra | Divulgar com a barra; corrigir na E1b (SN-2) |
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
- Exportar o álbum foi retomado (31/12/2026) e tem spec própria. A importação entra aqui, na E7b.
- Respostas às decisões da spec irmã (31/12/2026): exporta sempre tudo (EA-D1); botão em Ajustes e no fim do Álbum (EA-D2); **R8 fora da versão de exportar, na entrega do app novo** (EA-D4); publicar sem teste em iPhone e Android (EA-D5).

### Só Arthur pode decidir

As quatro foram respondidas em 31/12/2026, todas com a opção recomendada (veja o "Registro").

| Nº | Pergunta | Opções | Recomendação |
| --- | --- | --- | --- |
| SN-1 | Em que ordem a mudança de pastas (`por-ordem-na-casa`) chega à `main`? | **a)** depois da 10.2 e antes da E1, sozinha; **b)** já, antes da 10.2, ajustando a spec irmã para `apps/legacy/`; **c)** junto com a E1 | **a**: segue a spec irmã e, se algo falhar, a causa é clara. A espera ficou menor, porque a 10.2 sai sem o R8 e sem teste em aparelhos |
| SN-2 | A E1b vai mexer no `sw.js` do site atual por causa do R8. Ela também corrige o endereço `/coaxo/novo` sem barra, que hoje não abre para quem já usou o app atual? | **a)** sim, junto; **b)** não, só o R8, e divulgar sempre com a barra | **a**: é uma condição a mais no mesmo arquivo e na mesma publicação, já testada no protótipo |
| SN-3 | Qual a primeira funcionalidade depois da base? | **a)** "Sapo, rã ou perereca?"; **b)** lista e página das espécies; **c)** ouvir pelo microfone | **a**: não usa modelo nem dados da pessoa |
| SN-4 | O que precisa existir antes de o app novo criar registros e mexer no álbum (E8 em diante)? | **a)** exportar publicado e importar funcionando (E7b); **b)** só exportar publicado, com a importação depois | **a**: uma cópia que não dá para restaurar não protege |

SN-1 é necessária para publicar a E1; SN-3, para começar a E2; SN-4, antes da E8. SN-2, antes da E1b; se faltar resposta, a E1b sai só com o R8. O efeito de cada opção da SN-4 está em "Ordem das entregas".

Mesmo com "exporta sempre tudo" (EA-D1), a importação precisa aceitar registro sem som: ele pode estar em outra parte ou em `missing`.

### Ponto em aberto para Arthur

**PA-1. Alguém vai fornecer um arquivo exportado num iPhone e outro num Android, para testar a importação (E7b)?** Ninguém foi indicado, e esta spec não supõe quem seria.

- **Se sim:** Arthur diz quem. Os arquivos têm lugares, fotos e talvez vozes, então não vão para o repositório, que é público.
- **Se ninguém fornecer:** nada trava. A E7b e a E8 seguem, com o registro de que isso não foi testado. Um defeito só desses aparelhos pode aparecer primeiro para quem for restaurar o álbum. A pergunta volta no plano da E13.

### Escolhas feitas aqui, que o validador pode mudar

- A página da E1 é pública, mas sem link e fora dos buscadores.
- Os textos da página da E1.
- O app novo não se instala no celular até a troca.
- A falha na montagem do app novo segura a publicação inteira.

### Registro

| Data | Pergunta | Resposta | Quem decidiu |
| --- | --- | --- | --- |
| 31/12/2026 | SN-1: em que ordem `por-ordem-na-casa` chega à `main`? | a) Depois da 10.2 e antes da E1, sozinha | Arthur |
| 31/12/2026 | SN-2: a E1b também corrige `/coaxo/novo` sem barra? | a) Sim, junto | Arthur |
| 31/12/2026 | SN-3: qual a primeira funcionalidade depois da base? | a) "Sapo, rã ou perereca?" | Arthur |
| 31/12/2026 | SN-4: o que precisa existir antes da E8? | a) Exportar publicado e importar funcionando (E7b) | Arthur |
| 31/12/2026 | Exportar o álbum continua adiado? | Não: foi retomado, com spec própria | Arthur |
| 31/12/2026 | O R8 é corrigido na versão de exportar (EA-D4)? | Não: fica para a entrega do app novo. Virou a E1b | Arthur |
| 31/12/2026 | Com SN-4 = b, a E8 ainda depende da E7b? | Não. A tabela em "Ordem das entregas" mostra o que muda | Agente da spec |

As decisões foram renumeradas em 31/12/2026: D1 a D4 da primeira versão são agora SN-1 a SN-4, com SN-1, SN-2 e SN-4 reescritas.
