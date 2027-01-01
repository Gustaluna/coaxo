# Correção: conexão caída com o banco do aparelho

Situação: implementada, aguardando validação antes de juntar
Validada por: (pendente) Arthur pediu a correção e vai vê-la no PR, antes de publicar.

## Objetivo

O app guarda gravações, fotos e o álbum no banco do navegador (IndexedDB) e usava a mesma
conexão para sempre. Se o navegador a fechasse, tudo o que se gravasse depois falhava até
recarregar, e a gravação se perdia ao fechar o app. O mesmo valia para uma abertura que
falhasse: com `indexedDB.open` lançando erro (`SecurityError`) ou bloqueada por outra aba,
a falha ficava guardada.

Visto no código e reproduzido no Chromium, com a conexão fechada pelo teste. Não foi visto
num aparelho de verdade.

## Fora do escopo

Formato do banco e dos dados (continua `coaxo`, versão 3), textos e telas, aviso para
`VersionError` e juntar ficha e som numa transação só.

## Comportamento esperado

A pessoa não vê nada de novo: a gravação seguinte a uma queda é guardada. Se o banco não
abrir, aquela ação falha como antes, e a próxima tenta abrir de novo.

## Desenho técnico

Só `app/gravacoes.js`, como no item "Conexão caída" da spec da entrega 7 do site novo:

- `onclose`, `onversionchange` e abertura que falhou, lançou erro ou ficou bloqueada
  esquecem a conexão.
- A conexão de uma abertura bloqueada que chega atrasada é fechada.
- Se `transaction()` responde `InvalidStateError`, a transação não começou: abre outra
  conexão e tenta uma vez. Uma transação que começou nunca é repetida.

Versão 10.3, com o `CACHE` `coaxo-10-3`.

## Testes e critérios de aceite

`node testes/testar_conexao.mjs`, no navegador: conexão fechada sem aviso, evento `close`,
`indexedDB.open` lançando, abertura bloqueada e transação começada que não se repete. Os
quatro primeiros falhavam antes da correção. `testar_exportar_tela.mjs` passou a ler a
versão do próprio `app.js`.

## Riscos e cuidados

Enquanto outra aba segurar uma versão antiga do banco, a primeira ação falha com "feche as
outras abas" e as seguintes ficam esperando, sem erro, até a outra aba fechar. Só pode
acontecer com uma aba aberta numa versão antiga do banco.
