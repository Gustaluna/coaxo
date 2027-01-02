# Correção: análise de um arquivo parada em "Ouvindo o arquivo"

Situação: implementada, aguardando validação antes de juntar
Validada por: (pendente) Arthur pediu a correção e vai vê-la no PR, antes de publicar.

## Objetivo

Ao abrir um som, a folha "Ouvindo o arquivo" às vezes ficava parada e nada era guardado
(cerca de 7,5% das tentativas em quem relatou o defeito).

## Causa

O evento `close` de um `<dialog>` não é entregue na hora do `close()`: vem depois. Se a folha
anterior tinha acabado de fechar (por exemplo, "Mais", "Abrir uma gravação"), o evento dela
podia chegar ao ouvinte que a análise registra para o botão Cancelar, e a análise se cancelava
sozinha, com a folha aberta.

Confirmado no Chromium: um ouvinte registrado depois de `close()` e `showModal()` recebe o
evento antigo. Forçando o evento no app, a folha para sempre. Em 30 tentativas naturais, sem
forçar, não parou: depende de o navegador atrasar o evento.

## Fora do escopo

Textos, telas, desenho e comportamento do Cancelar, do Esc e do botão voltar.

## Desenho técnico

Em `analisarArquivo` (`app/app.js`), o ouvinte de `close` ignora o evento quando a folha está
aberta. Por isso deixa de ser de uma vez só (`once`) e é retirado quando a análise termina,
também quando é cancelada.

Se a pessoa cancela e outra folha abre antes de o `close` chegar, o evento é ignorado (há uma
folha aberta). Por isso a análise também desiste quando a barra de andamento dela já não está na
página.

Versão 10.4, com o `CACHE` `coaxo-10-4`.

## Testes e critérios de aceite

`node testes/testar_analise.mjs`, no app inteiro, com o som de exemplo. O primeiro caso
(evento atrasado) falhava antes da correção. Os outros garantem que Cancelar e fechar a folha
continuam parando a análise, inclusive quando outra folha abre antes de o `close` chegar (esse
caso falhava na primeira versão da correção).
