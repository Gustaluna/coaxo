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

## Defeitos do site atual, copiados

| Entrega | Defeito | Onde |
| --- | --- | --- |

## Textos novos, sem modelo no site atual

| Entrega | Tela | Texto |
| --- | --- | --- |
