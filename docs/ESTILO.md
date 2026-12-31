# Regras de estilo de código do Coaxo

> **Regra aprovada por Arthur em 31/12/2026. Obrigatória para todo código novo.** Nada foi instalado, configurado ou reformatado ainda: até existir CI (checagens automáticas no PR, item F3 do [backlog](BACKLOG.md)), as regras são conferidas à mão.

"Estilo de código" é o jeito combinado de escrever: recuo, aspas, nomes, comentários. Não muda o que o app faz; muda a facilidade de ler e revisar.

Duas funções aparecem o tempo todo:

- **Formatador:** reescreve o arquivo no padrão (recuo, aspas, quebras de linha).
- **Linter:** aponta código suspeito ou fora da regra, sem rodar o programa.

## O que foi decidido

| Nº | Assunto | Regra |
| --- | --- | --- |
| D1 | Nomes e comentários | **Inglês** no código novo. Textos da interface continuam em português |
| D2 | Linguagem do app novo | **TypeScript** no modo rigoroso (`strict`): JavaScript com tipos, que apanham erro antes de rodar |
| D3 | Ferramenta de formatação e lint | **Biome**. Não usar ESLint, Prettier nem Stylelint |
| D4 | Largura da linha | 100 colunas |
| D5 | Aspas | Simples em JS/TS, duplas em Python |
| D6 | Código antigo | Não é reformatado nem traduzido |
| D7 | CSS no app novo | CSS Modules (um arquivo de estilo por componente), com as variáveis atuais |
| D8 | Testes no app novo | Vitest e Playwright |
| D9 | Commits | "Área: o que mudou", em português |
| D10 | Quando conferir | No PR, quando houver CI; à mão até lá |

### O que é código novo e o que é antigo

- **Código novo:** o app novo (`apps/web/`) e os arquivos criados daqui em diante, inclusive em Python.
- **Código antigo:** o que já existe em `apps/legacy/`, `apps/fabrica/` e `testes/`. Fica como está. Uma correção dentro de um arquivo antigo segue o jeito e o idioma desse arquivo, para não misturar.
- **Formatos de dados não mudam:** nomes de campos (como `sci`, o nome científico), de arquivos de dados e do que está guardado no aparelho continuam os mesmos, mesmo lidos por código em inglês.

As seções 3 a 9 guardam o retrato do código antigo ("como é hoje") e a regra para o código novo.

## 1. Como isto foi medido

Contagens por busca de texto em 31/12/2026, no código anterior às regras: os `.js` de `apps/legacy/` e `testes/` (32 arquivos, 3.267 linhas), `apps/legacy/estilo.css`, `apps/legacy/index.html` e os `.py` de `apps/fabrica/` (33 arquivos, 3.287 linhas). São aproximadas: servem para mostrar a tendência, não são a saída de um linter. Os números de linha citados são dessa mesma versão.

## 2. O que vale para todo código novo

**Como é hoje**

- Recuo com espaços, nunca com tabulação.
- Cada arquivo de JS e de Python começa dizendo para que serve.
- Textos que a pessoa lê estão em português; `lang="pt-BR"` e datas e números em `pt-BR`.
- Não há biblioteca carregada de CDN (endereço de terceiros na internet). Regra do `CLAUDE.md`.
- Não existe nenhum arquivo de configuração de estilo (`biome.json`, `.editorconfig`, `package.json`, `pyproject.toml`).
- Linhas muito longas: passam de 100 caracteres 43% das linhas de JS (a maior tem 1.547) e 31% das de Python (a maior, 1.631, em `apps/fabrica/treino/olho/montar.py`).
- Vários comandos na mesma linha, separados por `;`: 957 linhas em JS (ex.: `apps/legacy/album.js:35`) e 677 em Python (ex.: `apps/fabrica/dados/juntar_anuraset.py:54`).

**Regra**

- Um comando por linha e linha de até 100 colunas.
- UTF-8, fim de linha `LF`, uma linha em branco no fim do arquivo, sem espaço sobrando no fim das linhas.
- Onde o Biome alcança, o formatador decide recuo, aspas e quebras. Ninguém discute isso na revisão.

## 3. JavaScript (site atual) e TypeScript (app novo)

**Como é hoje**

- Recuo de 2 espaços e `;` no fim dos comandos.
- Aspas simples no código; crase quando há texto montado com variáveis. As aspas duplas aparecem sobretudo dentro de trechos de HTML.
- `const` por padrão (1.153), `let` quando o valor muda (267), `var` nunca.
- Só `===`, nunca `==`.
- `async`/`await` para esperas (766 usos de `await`, contra 32 de `.then(`).
- Módulos do próprio navegador (`import`/`export`), com exportação pelo nome; não há `export default`.
- Funções curtas em forma de seta (`=>`); quase nenhuma classe (4).

**Inconsistências de hoje**

- Várias declarações e funções inteiras na mesma linha (`apps/legacy/album.js:35`).
- A função que protege texto antes de pô-lo na tela (`limpo`) está copiada, igual, em 9 arquivos: `album.js`, `app.js`, `cantos.js`, `ensino.js`, `foto.js`, `grupos.js`, `pagina.js`, `perto.js`, `registro.js`. A tela é montada com `innerHTML` (56 usos), então esquecer essa proteção abre brecha para um texto virar código.
- 8 blocos `catch {}` vazios, que engolem o erro (ex.: `apps/legacy/app.js:33` e `:201`). Parte é de propósito (recurso que o aparelho pode não ter), mas o código não diz qual.

**Regra**

- No site atual (`apps/legacy/`): manter como está; correções seguem o jeito do arquivo vizinho.
- No app novo (`apps/web/`, Next.js):
  - TypeScript no modo rigoroso, `strict`.
  - Aspas simples, `;` no fim, recuo de 2 espaços.
  - Componentes em `PascalCase` (`CartaoEspecie.tsx`), outros arquivos em minúsculas com hífen, um componente principal por arquivo.
  - `export` pelo nome, menos onde o Next.js exige `export default` (páginas e layouts).
  - Sem `any` (o "tipo nenhum") sem um comentário dizendo por quê.
  - Sem `innerHTML` nem `dangerouslySetInnerHTML`; o React já protege o texto. Se for inevitável, com comentário.
  - `catch` vazio só com um comentário: por que pode falhar.
  - Função repetida vai para um arquivo comum.
  - O que roda no navegador (microfone, modelo, IndexedDB) fica separado dos componentes de tela, para dar para testar sozinho.

## 4. CSS

**Como é hoje**

- Um só arquivo, dividido em blocos com títulos `/* ---- ... */`, e um comentário no topo com a ideia do desenho.
- Cores e medidas repetidas em variáveis com nome em português (`--mata`, `--iris`, `--luar`).
- Classes em português (`.suave`, `.topo`, `.lugar`); medidas em `px`.
- As regras de desenho do `CLAUDE.md` ("A cara do app"): uma cor acende, nada em maiúsculas, nome científico em `<i>`, sem `content-visibility`.

**Inconsistências de hoje**

- 236 linhas têm a regra inteira numa linha só, algumas com duas ou três regras (a maior tem 940 caracteres).
- Há 158 cores escritas em código (`#0a1a12`), contando as que definem as variáveis: parte repete a paleta sem usar a variável.
- Mistura seletores por `#id` e por classe; 9 usos de `!important` (força uma regra sobre as outras).

**Regra (app novo)**

- CSS Modules, com as variáveis atuais (`--mata`, `--iris`, `--luar`...), que mantêm o nome, e as mesmas regras de desenho do `CLAUDE.md`.
- Cor só por variável; uma declaração por linha; classes, não `#id`; `!important` só com comentário.

## 5. HTML

**Como é hoje**

- Recuo de 2 espaços, `lang="pt-BR"`, `id` e classes em português, com hífen (`abrir-lugar`, `tela-ouvir`).
- Cuidado com acessibilidade: 21 atributos `aria-` (rótulos para leitor de tela).
- Ícones desenhados no próprio arquivo (SVG).

**Inconsistências de hoje**

- Algumas linhas juntam botão e desenho inteiro (a maior tem 958 caracteres).
- 4 usos de `style=` direto no elemento. Alguns passam um valor à folha de estilo (`style="--f:.25"`), o que é aceitável.

**Regra (app novo)**

- No Next.js o HTML é escrito dentro dos componentes (JSX): valem as regras da seção 3. Manter `lang="pt-BR"`, elementos com o sentido certo (`button`, `nav`, `header`), rótulo em todo botão só de ícone e texto em toda imagem.
- `style` direto só para passar variável de CSS.

## 6. Python (a fábrica)

**Como é hoje**

- Recuo de 4 espaços.
- Funções e variáveis em `snake_case` (palavras unidas por `_`), com nomes em português; constantes em `MAIUSCULAS`.
- Todo arquivo começa com uma explicação; vários dizem o comando para rodar.
- Textos montados com `f"..."`.

**Inconsistências de hoje**

- Há dois jeitos de escrever. `apps/fabrica/dados/montar_base_anuros.py` separa os `import` um por linha e explica o uso; vários programas de `apps/fabrica/treino/olho/` juntam tudo em poucas linhas enormes (`equilibrar.py`, `montar.py`).
- 11 linhas importam várias coisas juntas (`import os,sys,json`).
- Aspas misturadas: 3.149 pares de duplas e 1.238 de simples.
- Nenhuma anotação de tipo.
- Nomes de uma ou duas letras para dados importantes (`C`, `D`, `NS`, `M`).

**Regra (código novo)**

- PEP 8 (o guia oficial de estilo do Python), com linha de 100.
- Um `import` por linha, em três grupos: o que vem com o Python, pacotes instalados, arquivos do projeto.
- Aspas duplas; recuo de 4 espaços.
- Nomes e comentários em inglês.
- Nomes que se entendem sem o resto do arquivo.
- Anotação de tipo: opcional, não exigir agora.

## 7. Nomes

**Como é hoje:** português sem acento em funções, variáveis, arquivos, classes de CSS e `id` (`criarAlbum`, `guardar`, `montar_fichas.py`). JS usa `camelCase` (`criarAlbum`), Python usa `snake_case`, constantes em `MAIUSCULAS`.

**Inconsistências de hoje:** abreviações de uma letra em lugares importantes (`E`, `C`, `M`), e `$` como atalho próprio.

**Regra (código novo):** nomes em **inglês**, inclusive de arquivos, classes de CSS e testes. Textos da interface em português. Uma letra só em contas curtas e laços (`i`, `k`). Nome científico e nome popular são dados, não se traduzem. Variáveis de CSS e formatos de dados que já existem mantêm o nome.

## 8. Comentários

**Como é hoje:** em português, explicando o motivo e muitas vezes o número medido que levou à escolha (`apps/fabrica/treino/olho/equilibrar.py`, `apps/fabrica/treino/cerebro.py`). Isso é uma força do projeto.

**Inconsistências de hoje:** quase não há comentário no formato de documentação (4 blocos `/**` no JS); muitos vão no fim de linhas já longas e ficam escondidos.

**Regra (código novo):** comentários em **inglês**, explicando o porquê, não o quê. Comentário na linha de cima quando não couber nas 100 colunas. Função usada por outros arquivos ganha uma frase dizendo o que recebe e devolve. Número escolhido sem medição diz que foi escolhido. O que o app afirma sobre um bicho continua exigindo fonte (`CLAUDE.md`).

Documentos (`docs/`) e a conversa com as pessoas continuam em português.

## 9. Testes e commits

**Testes hoje**

- Programas simples, sem biblioteca de testes: `testes/testar_regras.mjs` (regras, com `node:assert`), `testes/testar_app.mjs` (o app inteiro num navegador, com Playwright) e `apps/fabrica/testes/testar_conferencia.py`.
- Tudo corre em sequência num arquivo; a primeira falha esconde o resto; não há um comando único para rodar todos; muitos programas da fábrica não têm teste.

**Regra:** manter os atuais. No app novo, testes de unidade (um pedaço isolado) com Vitest e de ponta a ponta com Playwright. Toda correção de defeito entra com um teste que falhava antes. Nomes dos testes em inglês.

**Commits** (commit é cada ponto salvo no histórico)

**Regra:** "Área: o que mudou", em português, até uns 72 caracteres, um assunto por commit (ex.: "Base de cantos: aceita gravação sem a duração anotada"). Áreas sugeridas: App, Fábrica, Modelo, Dados, Testes, Docs, Processo.

## 10. O que o Biome checa e o que fica de fora

Conferido em 31/12/2026 na [tabela de linguagens](https://biomejs.dev/internals/language-support/) e no [esquema de configuração](https://biomejs.dev/schemas/latest/schema.json) da documentação do Biome. Conferir de novo ao instalar, porque muda a cada versão. Nada está instalado; configurar é outra tarefa, pelo [processo](PROCESSO.md).

### O Biome cobre (no código novo)

| Regra | No Biome |
| --- | --- |
| Recuo, aspas, `;`, quebras, fim de linha em JS, TS, JSX, TSX, CSS e JSON | formatador (é preciso configurar 100 colunas, aspas simples e espaços: o padrão dele é outro) |
| `===`, `var`, variável sem uso, `any`, bloco vazio (inclui `catch {}`) | `noDoubleEquals`, `noVar`, `noUnusedVariables`, `noExplicitAny`, `noEmptyBlockStatements` |
| Uma declaração por vez | `useSingleVarDeclarator` |
| `export default` | `noDefaultExport` (com exceção para as páginas e layouts do Next.js) |
| `dangerouslySetInnerHTML` | `noDangerouslySetInnerHtml` |
| `!important` e cor escrita em `#hex` | `noImportantStyles`, `noHexColors` (o arquivo que define as variáveis fica de exceção) |
| Acessibilidade em JSX e HTML (parte) | regras do grupo `a11y` |

Nem todas vêm ligadas; a configuração precisa ligar as que faltam.

### Fica sem checagem automática

- **Python:** o Biome não cobre. Formato, aspas, `import`, nomes e largura da fábrica são conferidos à mão. Adotar uma ferramenta para Python é outra decisão, ainda não tomada.
- **HTML:** o Biome tem linter de HTML, mas o **formatador de HTML é experimental** e vem desligado. O HTML do site antigo não é reformatado de qualquer modo; no app novo o HTML é JSX, que o Biome formata.
- **`innerHTML`** atribuído direto em JS/TS: não há regra pronta.
- **CSS do projeto:** não há regra pronta para proibir `content-visibility`, texto em maiúsculas (`text-transform`) ou seletor `#id`, nem para exigir variável em cores que não sejam `#hex` (`rgb()`, nomes de cor).
- **Largura de linha:** o formatador quebra o que consegue, mas não há regra que reprove linha longa (textos e endereços passam).
- **Erros de tipo:** o Biome não substitui o compilador do TypeScript, que vem junto com a decisão D2 e é quem os aponta.
- **Carregar de CDN** e **formato do commit:** não são checados pelo Biome.
- **Só a revisão humana (ou de agentes):** se o nome é bom e está em inglês, se o comentário explica o porquê, se o texto da tela está em português, se a afirmação sobre o bicho tem fonte, se a tela segue "A cara do app".

O Biome aceita regras próprias por plugins (GritQL), que poderiam cobrir parte desta lista. Usá-los não foi decidido.
