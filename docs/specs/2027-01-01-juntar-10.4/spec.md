# Correção: levar a 10.4 para o monorepo

Situação: implementada nesta base, aguardando validação antes de juntar
Validada por: (pendente) Arthur pediu a correção e vai vê-la no PR.

## Objetivo

A `main` recebeu a 10.4 (PR #29, [spec](../2027-01-01-analise-parada/spec.md)): abrir um som não
fica mais parado em "Ouvindo o arquivo". O monorepo precisa do mesmo código antes da troca.

## Fora do escopo

A folha de arquivo no app novo. Quem a faz é a
[E8](../2026-12-31-site-novo-e8/spec.md), em paralelo.

## O que foi feito

- `git merge origin/main`: `apps/legacy/` ficou igual ao `app/` publicado.
- `testar_analise.mjs` passou a ler de `apps/legacy/`.
- `apps/web/` não mudou: ainda não analisa arquivos. O service worker novo reconhece o cache
  `coaxo-10-4` pela regra `coaxo-<número>`, e a versão "11.0, em construção" segue acima.

A spec da 10.4 cita `app/app.js`: aqui é `apps/legacy/app.js`.

## O que a E8 precisa respeitar

Em `analyzeFile` (`src/listening/sound-file.ts`), sobre a folha de `src/frame/sheet.tsx`:

| Situação | O que tem de acontecer |
| --- | --- |
| Um `close` atrasado, da folha anterior, chega com "Ouvindo o arquivo" aberta, ou já pedida e ainda não desenhada | a análise continua e guarda |
| "Cancelar", Esc, toque fora da folha ou "Voltar" | a análise para e **nada é guardado** |
| Cancelar (ou fechar) e abrir outra folha logo em seguida, antes de o `close` chegar | **nada é guardado**, mesmo com uma folha aberta |
| Um `close` atrasado e depois "Cancelar" | o Cancelar continua valendo |

- Olhar só "a folha está aberta?" não basta (terceira linha). A análise precisa saber que o
  conteúdo **dela** saiu, ou que foi fechada, e não só que existe alguma folha.
- O React desenha depois do pedido, e o conteúdo de uma folha fechada continua montado até outro
  entrar. Por isso "o componente foi desmontado" sozinho não cobre o fechar, e `dialog.open` logo
  depois de `open()` ainda pode ser `false`. No modo de desenvolvimento, o React monta, desmonta
  e monta de novo: a limpeza de um efeito não pode, sozinha, cancelar para sempre.
- A desistência é conferida antes de cada janela **e depois da última**, antes de guardar (um som
  curto tem uma janela só). Vale também para o `finish` que a E11 e a E12 passam.
- Testes: os cinco casos de `testes/testar_analise.mjs`, no app novo.

## Testes e critérios de aceite

`apps/legacy/` igual a `origin/main:app`; `testar_analise.mjs` falha contra o código de antes da
junção e passa depois; `check`, unidade, `build`, `assemble`, `e2e` e os testes do legado passam.
