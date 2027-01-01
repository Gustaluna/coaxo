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

Há um segundo defeito, mais antigo: o álbum lia os encontros só na abertura. Se essa leitura
falhasse e o banco voltasse depois, o álbum ficava vazio na memória. Apagar um registro apagava
a foto que um encontro usa, colar de novo duplicava o encontro, e gravar o canto de um registro
só de foto podia deixar o encontro apontando para um registro apagado. Arthur decidiu publicar
as duas correções juntas, na 10.3.

## Fora do escopo

Formato do banco e dos dados (continua `coaxo`, versão 3), textos e telas, aviso para
`VersionError` e juntar ficha e som numa transação só.

## Comportamento esperado

A pessoa não vê nada de novo: a gravação seguinte a uma queda é guardada. Se o banco não
abrir, aquela ação falha como antes, e a próxima tenta abrir de novo.

O álbum volta a aparecer quando o banco volta. Se ele não puder ser lido na hora de colar,
mover ou apagar, nada é apagado nem gravado, e o app avisa.

## Desenho técnico

Em `app/gravacoes.js`, como no item "Conexão caída" da spec da entrega 7 do site novo:

- `onclose`, `onversionchange` e abertura que falhou, lançou erro ou ficou bloqueada
  esquecem a conexão.
- A conexão de uma abertura bloqueada que chega atrasada é fechada.
- Se `transaction()` responde `InvalidStateError`, a transação não começou: abre outra
  conexão e tenta uma vez. Uma transação que começou nunca é repetida.

No álbum (`app/album.js`, `registro.js` e `app.js`):

- Os encontros são relidos do banco antes de colar, contar, mover e tirar um encontro, e ao
  abrir o álbum, uma figurinha ou um registro.
- Apagar um registro relê os encontros e os registros. A foto só é apagada se nenhum encontro e
  nenhum outro registro a usa. Se a leitura falhar, nada é apagado.
- O registro só de foto que ganhou o canto só é apagado depois que todos os encontros passaram
  para o novo.

Versão 10.3, com o `CACHE` `coaxo-10-3`.

## Testes e critérios de aceite

`node testes/testar_conexao.mjs`, no navegador: conexão fechada sem aviso, evento `close`,
`indexedDB.open` lançando, abertura bloqueada e transação começada que não se repete. Os
quatro primeiros falhavam antes da correção. `testar_exportar_tela.mjs` passou a ler a
versão do próprio `app.js`.

`node testes/testar_album.mjs`, no app inteiro, com a primeira leitura do álbum falhando: apagar
um registro mantém a foto em uso, colar de novo não duplica, os encontros acompanham o registro
e, com o álbum ilegível, nada é apagado nem gravado. Os seis casos falhavam antes. O passo de
`app.js` que apaga o registro só de foto não tem teste pela tela.

## Riscos e cuidados

Com outra aba segurando um banco anterior à versão 3, o app **não termina de abrir** até essa
aba fechar: a primeira leitura falha com "feche as outras abas" e as seguintes ficam esperando,
sem erro. Antes desta correção o app abria, mas não guardava nada. Visto no Chromium. Só pode
acontecer com uma aba aberta numa versão do app de antes do álbum.
