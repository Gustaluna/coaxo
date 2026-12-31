# Regras de estilo de código do Coaxo (PROPOSTA)

> **Proposta, ainda não vale.** Depende das decisões da seção 10. Nada foi instalado, configurado ou reformatado. Item F4 do [backlog](BACKLOG.md).

"Estilo de código" é o jeito combinado de escrever: recuo, aspas, nomes, comentários. Não muda o que o app faz; muda a facilidade de ler e revisar.

Duas ferramentas aparecem o tempo todo:

- **Formatador:** reescreve o arquivo no padrão (recuo, aspas, quebras de linha).
- **Linter:** aponta código suspeito ou fora da regra, sem rodar o programa.

## 1. Como isto foi medido

Contagens por busca de texto em 31/12/2026, na base desta proposta: os `.js` de `apps/legacy/` e `testes/` (32 arquivos, 3.267 linhas), `apps/legacy/estilo.css`, `apps/legacy/index.html` e os `.py` de `apps/fabrica/` (33 arquivos, 3.287 linhas). São aproximadas: servem para mostrar a tendência, não são a saída de um linter. Os números de linha citados são dessa mesma versão.

## 2. O que vale para todos os arquivos

**Já é padrão**

- Recuo com espaços, nunca com tabulação.
- Cada arquivo de JS e de Python começa dizendo, em português, para que serve.
- Textos que a pessoa lê estão em português; `lang="pt-BR"` e datas e números em `pt-BR`.
- Não há biblioteca carregada de CDN (endereço de terceiros na internet). Regra do `CLAUDE.md`.

**É inconsistente**

- Não existe nenhum arquivo de configuração de estilo (`.editorconfig`, `package.json`, `pyproject.toml`). O padrão está só no hábito.
- Linhas muito longas: passam de 100 caracteres 43% das linhas de JS (a maior tem 1.547) e 31% das de Python (a maior, 1.631, em `apps/fabrica/treino/olho/montar.py`).
- Vários comandos na mesma linha, separados por `;`: 957 linhas em JS (ex.: `apps/legacy/album.js:35`) e 677 em Python (ex.: `apps/fabrica/dados/juntar_anuraset.py:54`).

**Recomendação (código novo)**

- Um comando por linha e linha de até 100 caracteres (decisão D4).
- UTF-8, fim de linha `LF`, uma linha em branco no fim do arquivo, sem espaço sobrando no fim das linhas.
- O formatador decide recuo, aspas e quebras. Ninguém discute isso na revisão.

## 3. JavaScript (site atual) e TypeScript (app novo)

**Já é padrão**

- Recuo de 2 espaços e `;` no fim dos comandos.
- Aspas simples no código; crase quando há texto montado com variáveis. As aspas duplas aparecem sobretudo dentro de trechos de HTML.
- `const` por padrão (1.153), `let` quando o valor muda (267), `var` nunca.
- Só `===`, nunca `==`.
- `async`/`await` para esperas (766 usos de `await`, contra 32 de `.then(`).
- Módulos do próprio navegador (`import`/`export`), com exportação pelo nome; não há `export default`.
- Funções curtas em forma de seta (`=>`); quase nenhuma classe (4).

**É inconsistente**

- Várias declarações e funções inteiras na mesma linha (`apps/legacy/album.js:35`).
- A função que protege texto antes de pô-lo na tela (`limpo`) está copiada, igual, em 9 arquivos: `album.js`, `app.js`, `cantos.js`, `ensino.js`, `foto.js`, `grupos.js`, `pagina.js`, `perto.js`, `registro.js`. A tela é montada com `innerHTML` (56 usos), então esquecer essa proteção abre brecha para um texto virar código.
- 8 blocos `catch {}` vazios, que engolem o erro (ex.: `apps/legacy/app.js:33` e `:201`). Parte é de propósito (recurso que o aparelho pode não ter), mas o código não diz qual.

**Recomendação**

- No site atual (`apps/legacy/`): manter como está; correções seguem o jeito do arquivo vizinho.
- No app novo (`apps/web/`, Next.js):
  - TypeScript (JavaScript com tipos, que apanham erro antes de rodar) no modo rigoroso, `strict` (decisão D2).
  - Componentes em `PascalCase` (`CartaoEspecie.tsx`), outros arquivos em minúsculas com hífen, um componente principal por arquivo.
  - `export` pelo nome, menos onde o Next.js exige `export default` (páginas e layouts).
  - Sem `any` (o "tipo nenhum") sem um comentário dizendo por quê.
  - Sem `innerHTML` nem `dangerouslySetInnerHTML`; o React já protege o texto. Se for inevitável, com comentário.
  - `catch` vazio só com um comentário: por que pode falhar.
  - Função repetida vai para um arquivo comum.
  - O que roda no navegador (microfone, modelo, IndexedDB) fica separado dos componentes de tela, para dar para testar sozinho.

## 4. CSS

**Já é padrão**

- Um só arquivo, dividido em blocos com títulos `/* ---- ... */`, e um comentário no topo com a ideia do desenho.
- Cores e medidas repetidas em variáveis com nome em português (`--mata`, `--iris`, `--luar`).
- Classes em português (`.suave`, `.topo`, `.lugar`); medidas em `px`.
- As regras de desenho do `CLAUDE.md` ("A cara do app"): uma cor acende, nada em maiúsculas, nome científico em `<i>`, sem `content-visibility`.

**É inconsistente**

- 236 linhas têm a regra inteira numa linha só, algumas com duas ou três regras (a maior tem 940 caracteres).
- Há 158 cores escritas em código (`#0a1a12`), contando as que definem as variáveis: parte repete a paleta sem usar a variável.
- Mistura seletores por `#id` e por classe; 9 usos de `!important` (força uma regra sobre as outras).

**Recomendação (app novo)**

- Levar as mesmas variáveis e as mesmas regras de desenho; estilo por componente (decisão D7).
- Cor só por variável; uma declaração por linha; classes, não `#id`; `!important` só com comentário.

## 5. HTML

**Já é padrão**

- Recuo de 2 espaços, `lang="pt-BR"`, `id` e classes em português, com hífen (`abrir-lugar`, `tela-ouvir`).
- Cuidado com acessibilidade: 21 atributos `aria-` (rótulos para leitor de tela).
- Ícones desenhados no próprio arquivo (SVG).

**É inconsistente**

- Algumas linhas juntam botão e desenho inteiro (a maior tem 958 caracteres).
- 4 usos de `style=` direto no elemento. Alguns passam um valor à folha de estilo (`style="--f:.25"`), o que é aceitável.

**Recomendação (app novo)**

- No Next.js o HTML é escrito dentro dos componentes (JSX): valem as regras da seção 3. Manter `lang="pt-BR"`, elementos com o sentido certo (`button`, `nav`, `header`), rótulo em todo botão só de ícone e texto em toda imagem.
- `style` direto só para passar variável de CSS.

## 6. Python (a fábrica)

**Já é padrão**

- Recuo de 4 espaços.
- Funções e variáveis em `snake_case` (palavras unidas por `_`), com nomes em português; constantes em `MAIUSCULAS`.
- Todo arquivo começa com uma explicação; vários dizem o comando para rodar.
- Textos montados com `f"..."`.

**É inconsistente**

- Há dois jeitos de escrever. `apps/fabrica/dados/montar_base_anuros.py` separa os `import` um por linha e explica o uso; vários programas de `apps/fabrica/treino/olho/` juntam tudo em poucas linhas enormes (`equilibrar.py`, `montar.py`).
- 11 linhas importam várias coisas juntas (`import os,sys,json`).
- Aspas misturadas: 3.149 pares de duplas e 1.238 de simples.
- Nenhuma anotação de tipo.
- Nomes de uma ou duas letras para dados importantes (`C`, `D`, `NS`, `M`).

**Recomendação (código novo ou reescrito)**

- PEP 8 (o guia oficial de estilo do Python), com linha de 100.
- Um `import` por linha, em três grupos: o que vem com o Python, pacotes instalados, arquivos do projeto.
- Aspas duplas (decisão D5).
- Nomes que se entendem sem o resto do arquivo.
- Anotação de tipo: opcional, não exigir agora.

## 7. Nomes

**Já é padrão:** português sem acento em funções, variáveis, arquivos, classes de CSS e `id` (`criarAlbum`, `guardar`, `montar_fichas.py`). JS usa `camelCase` (`criarAlbum`), Python usa `snake_case`, constantes em `MAIUSCULAS`. Nomes de ferramentas e da plataforma ficam em inglês.

**É inconsistente:** abreviações de uma letra em lugares importantes (`E`, `C`, `M`), e `$` como atalho próprio.

**Recomendação:** continuar em português sem acento (decisão D1). Uma letra só em contas curtas e laços (`i`, `k`). Espécie é sempre identificada pelo nome científico, no campo `sci`, como hoje.

## 8. Comentários

**Já é padrão:** em português, explicando o motivo e muitas vezes o número medido que levou à escolha (`apps/fabrica/treino/olho/equilibrar.py`, `apps/fabrica/treino/cerebro.py`). Isso é uma força do projeto.

**É inconsistente:** quase não há comentário no formato de documentação (4 blocos `/**` no JS); muitos vão no fim de linhas já longas e ficam escondidos.

**Recomendação:** manter o costume de explicar o porquê, não o quê. Comentário na linha de cima quando não couber nas 100. Função usada por outros arquivos ganha uma frase dizendo o que recebe e devolve. Número escolhido sem medição diz que foi escolhido. O que o app afirma sobre um bicho continua exigindo fonte (`CLAUDE.md`).

## 9. Testes e commits

**Testes hoje**

- Padrão: programas simples, sem biblioteca de testes. `testes/testar_regras.mjs` (regras, com `node:assert`), `testes/testar_app.mjs` (o app inteiro num navegador, com Playwright) e `apps/fabrica/testes/testar_conferencia.py`. Nomes `testar_*` e mensagens em português dizendo o comportamento esperado.
- Inconsistente: tudo corre em sequência num arquivo; a primeira falha esconde o resto; não há um comando único para rodar todos; muitos programas da fábrica não têm teste.
- Recomendação: manter os atuais. No app novo, testes de unidade (um pedaço isolado) com Vitest e de ponta a ponta com Playwright (decisão D8). Toda correção de defeito entra com um teste que falhava antes. Nome do teste em português.

**Commits hoje** (commit é cada ponto salvo no histórico)

- Padrão: em português, no formato "Assunto: o que mudou" (ex.: "Base de cantos: aceita gravação sem a duração anotada").
- Inconsistente: o assunto varia (às vezes é a versão, às vezes a área).
- Recomendação: "Área: o que mudou", até uns 72 caracteres, um assunto por commit (decisão D9). Áreas sugeridas: App, Fábrica, Modelo, Dados, Testes, Docs, Processo.

## 10. Decisões em aberto (são do Arthur)

| Nº | Pergunta | Opções | Recomendada e por quê |
| --- | --- | --- | --- |
| D1 | Idioma dos nomes e comentários | A) português; B) inglês no app novo | **A.** O código, os dados e as conversas já são em português; a migração não precisa traduzir nada |
| D2 | Linguagem do app novo | A) TypeScript `strict`; B) JavaScript | **A.** Os tipos ajudam a migrar sem quebrar os formatos de dados |
| D3 | Ferramenta para JS/TS/CSS | A) ESLint + Prettier (+ Stylelint); B) Biome (uma ferramenta só) | **A.** É a mais usada e tem as regras próprias do Next.js. B é mais simples e rápida |
| D4 | Largura máxima da linha | A) 80; B) 100; C) 120 | **B.** Os nomes em português são compridos; 100 ainda cabe lado a lado na tela |
| D5 | Aspas | A) simples em JS/TS, duplas em Python; B) simples em tudo | **A.** É o que já predomina em cada linguagem, e o padrão do formatador em Python |
| D6 | O que fazer com o código antigo | A) não reformatar; B) reformatar só a fábrica, num commit separado; C) reformatar tudo | **A.** Reformatar o site mexe em tudo que está no ar e atrapalha ver o histórico, para um código que será substituído. A fábrica não foi testada de ponta a ponta |
| D7 | CSS no app novo | A) CSS Modules (um arquivo por componente) com as variáveis atuais; B) Tailwind; C) um arquivo global | **A.** Aproveita o desenho atual quase direto |
| D8 | Testes no app novo | A) Vitest + Playwright; B) `node:test` + Playwright | **A.** Vitest entende TypeScript e componentes sem ajuste extra |
| D9 | Formato do commit | A) "Área: o que mudou" em português; B) Conventional Commits (`feat:`, `fix:`) | **A.** É o que já se faz. B só compensa se houver versão e notas geradas por máquina |
| D10 | Quando as regras são conferidas | A) só à mão; B) no PR, automaticamente; C) no PR e antes de cada commit | **B**, quando o CI (item F3) existir; até lá, A. PR é o pedido de revisão; CI são as checagens automáticas |

## 11. O que uma ferramenta consegue checar

Nada disto está instalado. Adotar é outra tarefa, pelo [processo](PROCESSO.md).

| Regra | Ferramenta |
| --- | --- |
| Codificação, fim de linha, espaços no fim, recuo básico | EditorConfig (o editor aplica) |
| Recuo, aspas, `;`, um comando por linha, largura | Prettier (JS/TS/CSS/HTML) e `ruff format` (Python). A largura é alvo: textos longos podem passar |
| `===`, `var`, variável sem uso, `catch` vazio, `any`, `innerHTML`, `export default` | ESLint (com o plugin de TypeScript; `innerHTML` e `export default` precisam de regra configurada) |
| Erro de tipo | TypeScript (`tsc`) |
| Acessibilidade no JSX (parte) | ESLint com `jsx-a11y` |
| Maiúsculas e `content-visibility` proibidos, `!important`, `#id`, cor fora de variável | Stylelint (as proibições do projeto precisam ser configuradas; cor fora de variável pode exigir plugin) |
| HTML do site atual | `html-validate` |
| `import` juntos ou fora de ordem, `;` em Python, nomes fora do padrão, linha longa, docstring ausente | `ruff check` (com as regras ligadas) |
| Formato do commit | commitlint, ou uma checagem simples no CI |
| Nada de CDN | busca simples no CI |

**Só a revisão humana (ou de agentes) checa:** se o nome é bom e está em português, se o comentário explica o porquê, se a afirmação sobre o bicho tem fonte, se a tela segue "A cara do app".

## 12. Ordem sugerida depois das decisões

1. Ajustar este documento e marcar como adotado.
2. Configurar as ferramentas quando `apps/web/` for criado, valendo desde o primeiro arquivo.
3. Ligar as checagens no CI (F3).
