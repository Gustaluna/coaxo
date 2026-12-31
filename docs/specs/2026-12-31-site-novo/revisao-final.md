# Para Arthur rever no fim da migração

Lista do que foi resolvido sem perguntar, porque a regra é fazer igual ao site atual ([spec](spec.md), "Modo autônomo e fidelidade ao site atual"). Nada aqui espera resposta. O que para o trabalho vai direto a Arthur, não para esta lista.

**Como anotar:** uma linha por assunto, na seção da entrega, no mesmo PR. Em português simples: o que gerou a dúvida, o que o site atual faz (com o arquivo) e o que foi feito.

## Diferenças que não dá para evitar

| O quê | Por quê |
| --- | --- |
| Número e data da versão, em Ajustes e no arquivo exportado | O app novo precisa de um número próprio |
| "Importar um álbum", em Ajustes | Pedido na SN-5; o site atual não tem |
| Tempo exato de abertura e ordem em que fotos e listas terminam de carregar | O código é montado de outro jeito |
| A primeira abertura depois da troca | É uma atualização, uma vez por aparelho |

## Dúvidas resolvidas pelo site atual

| Entrega | Dúvida | O que o site atual faz | O que foi feito |
| --- | --- | --- | --- |
| Spec | O endereço muda ao abrir uma espécie? | Não muda; recarregar volta à primeira tela (`app.js`) | Igual: uma rota só |
| Spec | "Voltar" com uma folha aberta | Fecha a folha e volta a tela, na mesma vez (`app.js`) | Igual |
| Spec | Página de endereço não encontrado | Aparece a do GitHub | Igual: a E13 tira a do app novo |
| E2 | O que a primeira tela mostra enquanto não há modelo? | Olhos fechados, "Ouvir" apagado e "Preparando o ouvido do app…" (`index.html`, `app.js`) | Igual, até a E8 |
| E2 | O que "Mais" faz antes de o modelo abrir? | Avisa "Espere um instante: o app ainda está abrindo." (`app.js`) | Igual |
| E2 | A folha ganha rótulo para leitor de tela? | Não tem (`index.html`) | Igual: sem rótulo |
| E2 | O canto para ao trocar de aba dentro de "Sapo, rã ou perereca?"? | Não; só para ao sair da tela (`app.js`) | Igual |
| E2 | Em que ordem as fontes são numeradas? | Na ordem em que o texto é montado: a história vem antes das partes do modelo (`grupos.js`) | Igual, embora os números não apareçam em ordem na tela |
| E2 | E se a página dos grupos abrir antes de a lista de espécies chegar? | Conta tudo como rã, por um instante (`grupos.js`) | A página espera a lista. O resultado final é o mesmo |
| E2 | "Que tipos de canto existem?" fica na E2 ou na E4? | O botão está na página dos grupos (`grupos.js`) | A folha entra na E2 |
| ET | O servidor de teste entrega áudio em pedaços? | O GitHub Pages entrega (conferido em 31/12/2026) | Igual, para o canto tocar no iPhone |

## Defeitos do site atual, copiados

| Entrega | Defeito | Onde |
| --- | --- | --- |
| E2 | Em aparelho sem 3D (WebGL), "O maior" muda o texto, mas a imagem continua a do sapo. Confirmado no navegador | "O menor e o maior", `grupos.js` e `bicho3d.js` |
| E2 | Tocar duas vezes seguidas num canto que ainda está baixando mostra "Não consegui tocar este canto. Confira a internet.", mesmo com internet. Confirmado no navegador | `tocarReferencia`, `app.js` |
| E2 | Em aparelho sem 3D (WebGL), a moeda de "O menor" fica enorme (761 px de largura numa tela de 1280) | "O menor e o maior", `montar3d`, em `bicho3d.js` |

## Textos novos, sem modelo no site atual

| Entrega | Tela | Texto |
| --- | --- | --- |
