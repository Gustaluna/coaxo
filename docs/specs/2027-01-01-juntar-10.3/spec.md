# Correção: levar a 10.3 para o site novo

Situação: implementada nesta base, aguardando validação antes de juntar
Validada por: (pendente) Arthur pediu a correção e vai vê-la no PR.

## Objetivo

A `main` recebeu a 10.3 (PR #25, [spec](../2027-01-01-conexao-banco/spec.md)): o app volta a
gravar quando o navegador fecha o banco, e o álbum que não pôde ser lido não apaga nem duplica
nada. O site novo precisa do mesmo comportamento antes da troca.

## Fora do escopo

Mexer na E7 (ainda em revisão), na E7b e na E8, ou mudar o formato do banco.

## O que foi feito nesta base

- `git merge origin/main`: `apps/legacy/` ficou igual ao `app/` publicado, e
  `testar_conexao.mjs` e `testar_album.mjs` passaram a ler de `apps/legacy/`.
- `apps/web/` ainda não abre o banco nem tem álbum ou registros: **não há comportamento para
  portar aqui**, e por isso não há teste novo. A versão do site novo continua
  "11.0, em construção", já acima da 10.3; só o comentário de `app-version.ts` mudou.
- O service worker novo reconhece o cache `coaxo-10-3` pela mesma regra do `coaxo-10-2`.

## O que portar depois que a E7 entrar

Visto em `feat/site-novo-e7`, commit `f6f2eaf`. Conferir os nomes de novo ao começar. Cada item
de defeito entra com um teste que falha antes. Caminhos de `apps/web/`.

| Arquivo | Como está na E7 | O que falta |
| --- | --- | --- |
| `src/storage/db.ts` | Já esquece a conexão fechada, bloqueada ou que falhou, e tenta uma vez em `InvalidStateError` | Nada |
| `e2e/storage.spec.ts` | Prova a conexão fechada, a bloqueada e a abertura que lança | Opcional: "transação começada não se repete", como em `testar_conexao.mjs`. Falta o teste da foto de outro registro (abaixo) |
| `src/storage/write.ts`, `deleteRecord` | Poupa a foto de um encontro e a de `keep` | **Poupar também a foto que outro registro usa**, lendo `fichas` na mesma transação |
| `src/storage/write.ts`, `replaceRecord` | Registro novo, encontros e exclusão do antigo numa transação | Nada |
| `src/storage/read.ts`, `import.ts`, `types.ts` | — | Nada |
| `src/album/album-store.ts` | Lê uma vez; se falhar, publica um álbum vazio e **não pergunta de novo** | **Função que relê o banco** e publica, que falhe quando a leitura falhar sem apagar o que está na memória; leitura que falhou não fica guardada |
| `tests/album/album-store.test.ts` | Espera "is empty when the database fails, and does not ask again" | Trocar essa expectativa |
| `src/album/album-store.ts`, `changeAlbum` | Junta o que recebe ao que está na memória, mesmo que a leitura já tenha trazido | **Ficar um só encontro de cada `id`** (o último), como `guardar()` de `album.js` (`E.filter(e => e.id !== id)`). Achado na revisão |
| `src/album/load-sources.ts` | `loadAlbum()` | Reler ao abrir o álbum (tela `AlbumScreen`) |
| `src/album/StickerScreen.tsx` | `loadAlbum()` | Reler ao abrir a figurinha |
| `src/records/RecordScreen.tsx` | `loadAlbum()` | Reler ao abrir o registro |
| `src/album/StickerCard.tsx`, `src/species/page-extras.ts`, `src/frame/screens.ts` | `loadAlbum()` | Nada além de continuar vendo o que a releitura publicar (o atual também não relê ali) |

Se a releitura falhar ao abrir uma dessas telas, o atual segue com o que tem na memória.

### Portado (depois da E7)

A tabela acima está feita, menos o teste opcional de "transação começada não se repete". A
releitura que falha é `reloadAlbum()`, e a das telas, que segue com a memória, `refreshAlbum()`,
as duas em `src/album/album-store.ts`. Testes: `tests/album/album-store.test.ts`,
`e2e/album-reread.spec.ts` e o da foto de outro registro em `e2e/storage.spec.ts`. O álbum de
mentira de `tests/records/records.test.ts` ganhou `reler`, que o `registro.js` da 10.3 chama: sem
isso, 18 testes de unidade falhavam já na `por-ordem-na-casa`.

## O que as próximas entregas precisam fazer

| Entrega | Onde | Regra da 10.3 |
| --- | --- | --- |
| E7b | `src/album/` e importação | Depois de importar, `reloadAlbum()` (ou `changeAlbum`, que não duplica); não decidir nada pela memória de uma leitura que falhou |
| E8 | `src/album/count-encounters.ts` | `reloadAlbum()` antes de contar (não `loadAlbum` nem `refreshAlbum`); se falhar, não contar. Não repetir o mesmo par espécie e gravação |
| E8 | `src/listening/save-recording.ts` | "Gravar o canto dele" com `replaceRecord`: se falhar, o registro antigo fica |
| E10 | Colar, "Eu já encontrei esta", "Anotar outro encontro" | Reler antes; se falhar, não gravar e avisar "Não consegui ler o álbum agora. Tente de novo." |
| E10 | Tirar um encontro | Reler antes; se apagar falhar, "Não consegui apagar agora. Tente de novo." |
| E10 | Apagar um registro | `deleteRecord` já numa transação; se falhar, "Não consegui ler o álbum agora. Nada foi apagado." |

## Testes e critérios de aceite

`apps/legacy/` igual a `origin/main:app`; `testar_conexao.mjs` e `testar_album.mjs` falham contra
o código de antes da junção e passam depois; `check`, unidade, `build`, `assemble`, `e2e` e os
testes do legado passam.

## Riscos e cuidados

A E7 foi escrita sobre a 10.2. Quem a juntar por último leva a tabela acima.
