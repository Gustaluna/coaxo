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

## E7b e E8

Seção à parte porque as duas entregas correm juntas. Escrita com as specs; cada entrega confere e completa as suas linhas.

### Dúvidas resolvidas

| Entrega | Dúvida | O que o site atual faz | O que foi decidido |
| --- | --- | --- | --- |
| E7b | O campo `versao` do olhar da foto é texto ou número? | Grava texto (`'2026-12-29'`, de `olho.json`) e nunca o lê (`foto.js`). O arquivo de exemplo traz um número | Não importa: aceita os dois e guarda como veio. O exemplo não muda |
| E7b | Dois registros podem ter a mesma identidade? | Sim: abrir o mesmo arquivo de som duas vezes (`app.js`) | Casam na ordem, e os que sobram entram |
| E7b | Onde aparecem os registros importados? | A lista segue o número, não a data (`registro.js`) | No alto, na ordem que tinham, mesmo os antigos |
| E7b | Partes importadas em dias diferentes | Não se aplica: o atual não importa | A segunda completa os sons e as fotos que faltavam. Só preenche vazio |
| E7b | Um dado estragado recusa o arquivo todo? | Não se aplica | Não: fica de fora só o item ou o campo, e a tela conta. Arquivo cortado ou mudado é recusado inteiro |
| E7b | Registro apagado aqui, mas presente no arquivo | Não se aplica | Volta, como novo |
| E7b | Uma foto, ou o que o app aprendeu de uma espécie, pode vir dividido entre duas partes | Não se aplica: o atual não importa | Só entra quando essas partes são escolhidas juntas, e a tela avisa. Entrar pela metade pediria trocar depois o que já foi gravado |
| E7b | Foto com autor de número inválido, quadro estragado, resposta do modelo sem nenhuma espécie, ou arquivo guardado num campo desconhecido | Só o app os escreve, sempre certos | A foto com autor inválido fica de fora (o número entra num link e o crédito é obrigatório); o quadro vira o do meio; a resposta vazia sai e o modelo olha de novo; o arquivo desconhecido é aceito ou retirado |
| E7b | Como a tela aberta mostra o que acabou de entrar? | Não se aplica | Em "Registros" e no "Álbum", a tela é reaberta no mesmo lugar, sem mexer em arquivo da E8 |
| E7b | "Pare a escuta antes de importar." | O atual, ao exportar, só avisa e segue ouvindo (`album-export-ui.js`) | Ligado na junção com a E8: a folha fecha, o aviso aparece e a escuta continua |
| E7b | **Para Arthur:** um registro daqui aponta para uma foto que não existe mais no aparelho, e o arquivo tem essa foto | Não se aplica: o atual não importa | A foto **não volta**, e a folha diz "Tudo o que está neste arquivo já está aqui.". Só se completa um lugar de foto vazio; este não está vazio, guarda o número de uma foto que sumiu. Consertar seria trocar o que está gravado |
| E7b | Nome de espécie do arquivo que não começa com maiúscula, como "constructor" | O atual só escreve nomes científicos; um destes o impede de abrir (`app.js`, `album.js`) | O item ou o campo fica de fora e é contado |
| E8 | O que fazem "Conferir um nome", "Ensinar um canto" e a foto durante a escuta? | Funcionam (`app.js`) | Aparecem iguais e dão o aviso provisório, até a E11, a E12 e a E9 |
| E8 | A lista de Por perto espera o modelo do canto? | Sim: os três arquivos abrem juntos (`ouvido.js`) | Igual. Da E5 à E7 esperava só o de lugar |
| E8 | Um som aberto de arquivo conta no álbum sozinho? | Não, nem o exemplo (`app.js`) | Igual |
| E8 | E se a conta dos achados falhar ao parar? | A gravação se perde (`guardar`, `app.js`). Lido no código | O som é guardado, sem nomes: copiar isso seria copiar a perda de uma gravação |
| E8 | O recado "Mais um encontro..." quando o encontro não coube no aparelho | Aparece mesmo assim (`contar`, `album.js`). Lido no código | Só anuncia o que foi gravado |
| E8 | "Gravar o canto dele" falha no meio | São vários passos; pode sobrar encontro ligado ao registro antigo (`app.js`). Lido no código | Um passo só: ou troca tudo, ou nada muda |
| E8 | E se nem a troca couber no aparelho? | Guarda o novo à parte; só então fica na memória (`guardar`, `app.js`) | Igual: o antigo fica como estava e o novo é guardado à parte |
| E8 | "Conferir um nome" e "Ensinar um canto": a folha de "Mais" fica aberta? | O conteúdo dela é trocado pelo da função (`app.js`) | A folha fecha e vem o aviso provisório, que ficaria escondido atrás dela |
| E8 | "Ensinar este canto", na página da espécie, durante a escuta | Pede para parar a escuta (`ensino.js`) | Igual. Mexeu em `src/species/`, fora das pastas da E8 |
| E8 | Em que arquivo fica o programa que capta o som? | `captura.worklet.js` | Igual, em JavaScript puro: é publicado como está, sem os pacotes da página |

### Defeitos do site atual

| Entrega | Defeito | O que foi feito |
| --- | --- | --- |
| E7b | O texto da certeza de um encontro e os momentos de um achado vão para a tela sem proteção (`album.js`, `registro.js`). Hoje só o próprio app os escreve, e não há como explorar | A importação só aceita os valores que o app usa |
| E7b | Um item estragado em "o que o app aprendeu" impede o app de abrir (`montarEspecies`, `app.js`) | A importação não deixa um item assim entrar |
| E8 | Durante a escuta, o som está só na memória. Fechar ou recarregar perde até 15 minutos, sem aviso (`app.js`) | Igual. Arthur decide antes da E13 se o app novo guarda um rascunho |
| E8 | Sem espaço, só os 3 últimos registros ficam na memória; o mais velho some sem aviso (`app.js`) | Igual |
| E8 | Na folha "Ouvindo o arquivo", o fechamento atrasado da folha anterior pode cancelar a análise e deixar a folha parada (`analisarArquivo`, `app.js`). Lido no código | Não copiado: um fechamento que chega com a folha aberta é ignorado (`watchCancel`, com teste). O atual passou a fazer o mesmo na 10.4 |

### Textos novos

| Entrega | Tela | Texto |
| --- | --- | --- |
| E7b | Ajustes e as folhas de importar | Todos os de "As folhas", "Avisos do que não entrou" e "Erros", da [spec da E7b](../2026-12-31-site-novo-e7b/spec.md) |
| E7b | Resumo antes de importar | "nenhum novo" e "nenhuma nova"; "Entram também as fotos de figurinha e os ajustes que faltam aqui."; "Não há nada novo para importar agora." (quando algo do arquivo ficou de fora) |
| E7b | Fim da importação e cabeçalho | "Entrou:", "Já estava aqui:" e "Cópia feita em <data>." |
| E7b | Partes que faltam | "Uma foto está dividida entre duas partes e ainda não entrou. Escolha todas as partes juntas.", o mesmo para o que foi aprendido, e as formas no plural |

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
| Base E3 e E4 | O que as duas entregas usam em comum (países, lista de espécies, licenças) | Está em vários arquivos (`catalogo.js`, `app.js`, `foto.js`, `fotos.js`) | Uma parte pequena antes das duas, sem mudar nenhuma tela |
| Base E3 e E4 | Com "menos movimento" no aparelho, o modelo 3D para de girar quando o dedo solta? | Não: depois de um arrasto rápido ele continua girando por um instante, porque a inércia não olha essa preferência (`bicho3d.js`) | Igual. O teste arrasta e para antes de soltar, e confere que o modelo fica parado |
| E3 | Que aviso aparece ao escolher o lugar? | Antes de o modelo abrir, "Lugar escolhido: ..."; depois, "Pronto: N anuros esperados em ..." (`app.js`) | O primeiro, até a E5 e a E8 |
| E3 | "Quantas espécies o app reconhece" fica vazia? | Sim, até o modelo abrir (`app.js`) | Igual: vazia até a E8. A conta já está feita e provada |
| E3 | O botão "Instalar no celular" é da E3 ou da E13? | Está em Ajustes, quando o navegador oferece (`app.js`) | O botão entra na E3; o ícone e o manifesto continuam na E13 |
| E3 | E se a pessoa fechar a folha enquanto o GPS procura? | A resposta ainda vale; se falhar, a folha abre de novo (`app.js`) | Igual |
| E3 | Trocar a sensibilidade fecha as dobras abertas? | Sim: a folha é escrita de novo, do alto (`app.js`) | Igual |
| E4 | O que "Aqui" mostra sem a lista da região? | Sem lugar escolhido, pede para escolher um (`app.js`) | Isso, até a E5, mesmo com um lugar já escolhido |
| E4 | E se "Todas" abrir antes de a lista de espécies chegar? | Mostra zero, por um instante (`app.js`) | A lista espera o arquivo. O resultado final é o mesmo |
| E4 | O que diz o botão do álbum, se o app novo ainda não lê o álbum? | Com o álbum vazio, "Ainda falta no seu álbum" (`pagina.js`) | Isso, até a E7 |
| E4 | "Ensinar este canto" aparece antes da E12? | Aparece em quem está em teste ou não é reconhecida (`ensino.js`) | Aparece nas mesmas, com o aviso provisório |
| E4 | As fotos da região guardadas no aparelho já são usadas? | Sim, do cache `coaxo-fotos` (`fotos.js`) | Só na E6, que cuida dos caches |
| E4 | Em que ordem saem as "Referências completas"? | Na ordem em que a página usa cada fonte (`pagina.js`) | Igual |
| E5 | Quando o app novo baixa o modelo de lugar? | Ao abrir, com ou sem lugar escolhido, junto com os outros dois (`app.js`) | Ao abrir também. Os outros dois ficam para a E8 e a E9 |
| E5 | Que aviso aparece ao escolher o lugar, se só o modelo de lugar está aberto? | Com o modelo aberto, "Pronto: N anuros esperados em ..."; ao tirar o lugar, nenhum aviso (`app.js`) | Igual, contando a partir do modelo de lugar |
| E5 | E se a pessoa mudar o lugar bem no fim da abertura? | Por uma fração de segundo, a conta pode se perder, e a lista fica em "Preparando..." (`verLugar`, `app.js`) | A conta é refeita para o lugar de agora. É o resultado que o atual dá em todos os outros momentos |
| E5 | E se duas trocas de lugar se cruzarem? | A primeira ainda pode dar o aviso, com a conta antiga (`mudarLugar`, `app.js`) | Só a última avisa |
| E5 | O que faz "Guardar tudo daqui" antes da E6? | Guarda fotos e cantos da região (`perto.js`) | O botão aparece igual e dá o aviso provisório |
| E5 | "Faltam no álbum" aparece antes de o app novo ler o álbum? | Aparece sempre; com o álbum vazio, mostra todas (`perto.js`) | Isso, até a E7 |
| E5 | E se os contornos do mapa não abrirem em "Por país", com lugar e sem país guardado? | A lista fica vazia (`listarPais`, `app.js`) | Mostra o Brasil, que é o padrão do atual |
| E5 | O código do Web Worker aparece como arquivo solto no site? | Não se aplica: o atual publica `ouvido.js` como está | O build do app novo publica, além do worker montado, uma cópia crua de `worker.ts` em `_next/static/media/` (vem da pré-renderização). Não é usada. O `tsconfig.json` passou a excluir `out/`, senão a conferência de tipos depois do build falhava. Rever antes da E13 |
| ET | O servidor de teste entrega áudio em pedaços? | O GitHub Pages entrega (conferido em 31/12/2026) | Igual, para o canto tocar no iPhone |
| E6 | O botão diz "Guardado" mesmo se o navegador já apagou os arquivos? | Sim: ele só olha o nome do lugar anotado (`perto.js`) | Igual |
| E6 | Se a pessoa muda o lugar enquanto guarda, que nome fica anotado? | O do lugar do fim, não o do começo (`perto.js`) | Igual |
| E6 | O modelo da foto é baixado pelo botão antes de a E9 existir? | O botão o baixa primeiro; se falhar, diz "Não consegui guardar agora" (`perto.js`) | Baixa já na E6. A spec geral dizia E9 |
| E6 | Os cantos guardados passam de uma versão para outra? | Não: são jogados fora, e o botão continua dizendo "Guardado" (`sw.js`) | Passam, conferidos um a um, como a spec geral pede |
| E6 | Os três desenhos em 3D são obrigatórios na instalação e também pesados (`.bin`). São baixados de novo na troca? Sem espaço, a instalação é cancelada? | O atual os baixa de novo a cada versão, e uma falha cancela a instalação (`sw.js`) | Não são baixados de novo se o aparelho tem um igual, e a falta de espaço para eles não impede a troca, como o teste da troca pede. Uma falha de internet, mesmo no meio do arquivo, ou um arquivo que não é o desta versão ainda cancelam |
| E6 | O modelo de lugar, vindo do que está guardado, não abria: o programa dele recebe instruções no endereço, e a cópia guardada não as tinha | Não se aplica: o atual não monta endereços assim | O service worker entrega esse programa sem o endereço guardado |
| E7 | O que aparece se o banco não abrir? | O álbum vazio e "Suas gravações e fotos aparecem aqui...", sem dizer que falhou (`album.js`, `registro.js`) | Igual. Só ganha aviso o banco de uma versão mais nova (veja "Textos novos") |
| E7 | E uma foto que ainda não foi olhada pelo modelo? | O app a olha ao abrir o registro; se não consegue, avisa e a deixa guardada (`registro.js`) | O aviso da falha, sem gravar nada, até a E9 |
| E7 | E os botões que mudam o álbum ou o registro? | Funcionam (`album.js`, `registro.js`) | Aparecem iguais e dão o aviso provisório, até a E8, a E9, a E10 e a E12 |
| E7 | Espécies ensinadas no aparelho aparecem? | Entram na lista do app (`montarEspecies`, `app.js`) | Só na E12. Até lá, no álbum fica o nome científico, e o achado não aparece no registro. O dado continua guardado |
| E7 | A página da espécie diz "Você já deu 1 gravação..." quando ela foi ensinada no aparelho. O app novo mostra? | Sim (`pagina.js`, com `licoes.js`) | Não até a E12, como o resto do que foi ensinado |
| E7 | Sair do Álbum enquanto as famílias ainda entram | A montagem segue, escondida (`album.js`) | Pausa e continua na volta, como a spec da E7 pede |
| E7 | Um registro com 2 fotos em que a primeira ainda não foi olhada: qual imagem aparece em cada resultado? | A errada: usa a posição na lista filtrada como posição na lista de todas (`registro.js`). Lido no código, não reproduzido | A imagem certa: copiar seria mostrar a foto de um bicho ao lado do resultado de outro |
| E7 | Apagar um registro apaga a foto que está na figurinha? | Apaga, se nenhum encontro daquele registro a usa (`registro.js`) | Mantém a foto da figurinha. Decisão do Arthur em 01/01/2027 |
| E7 | Se o navegador fechar a ligação com o banco, o app abre outra? | Não, e nada mais é guardado até recarregar (`gravacoes.js`). Lido no código, ainda não visto num aparelho | Abre de novo: copiar isso seria copiar a perda de uma gravação |

## Como as cenas da E4 são medidas

O navegador dos testes não desenha sempre igual, mesmo com o app atual dos dois lados. Em vez de aumentar a tolerância (continua 8) ou esconder um pedaço da tela, `apps/web/e2e/fidelity/e4.fidelity.ts` muda as condições, igualmente nos dois apps:

| Medida | Por quê |
| --- | --- |
| Chrome com `--disable-partial-raster`, `--disable-checker-imaging` e `--num-raster-threads=1` | Miniaturas e a lupa do campo de busca saíam com outra suavização de uma vez para outra |
| A janela que junta os pedidos ao iNaturalist vale 1 s, e não 80 ms | Perto dos 80 ms, as mesmas linhas ora saíam num pedido, ora em dois. Os 80 ms são conferidos nos testes de unidade das fotos |
| `fotos.json` é carregado antes de abrir a espécie (por uma busca) | As fotos da página e as de "Cantos parecidos" disputavam esse arquivo, e a ordem dos números no pedido mudava |
| Espera fixa de 3 s (`GATHERED_MS`) depois de abrir "Todas", de buscar, de abrir uma espécie e de rolar a lista | Dá tempo de o pedido juntado (1 s nos testes) sair antes de a tela ser lida. É uma espera por relógio, não por um sinal da tela: num computador muito carregado pode não bastar |

## Como as cenas da E5 são medidas

`apps/web/e2e/fidelity/e5.fidelity.ts` usa as medidas da E4 (que passaram para `gathered.ts`, ao lado, sem mudar cena) e mais estas, iguais nos dois apps. A tolerância continua 8 e nada é escondido.

| Medida | Por quê |
| --- | --- |
| A cidade é tocada sem mover o mouse, e o mouse sai de cima dos cartões antes de rolar | Em tela larga, o cartão que passa por baixo do mouse parado ganha o zoom de `:hover` num momento que muda de uma vez para outra |
| Os cartões de "Aqui" são rolados em passos de 600 px, esperando 1,5 s em cada um | Rolando sem parar, os pedidos juntados ao iNaturalist se dividiam de um jeito a cada vez |
| Na cena de animações de "Aqui", a contagem começa em "Por perto" | Com o modelo pronto, o atual abre os olhos da perereca na primeira tela, que é da E8 |

## O que a troca e o sem internet ainda não provam

Provado no Chromium, com os dois service workers. Fica para o teste final em Android e iPhone: canto guardado tocando sem internet no iPhone, atualização do ícone instalado e pouco espaço de verdade (no teste, a falta de espaço é imitada).

## Como as cenas da E6 são medidas

`apps/web/e2e/fidelity/e6.fidelity.ts` usa as medidas da E4. Os estados do botão "durante" são obtidos segurando de propósito uma resposta (do modelo da foto, dos cantos depois do 12º, ou das fotos), igual nos dois apps. Os caches não são comparados ali (o service worker fica bloqueado): quem os confere são `offline.spec.ts`, `root-swap.spec.ts` e `keep-region.spec.ts`.

## Como as cenas da E7 são medidas

`apps/web/e2e/fidelity/e7.fidelity.ts` enche o banco dos dois apps com os mesmos dados (`e2e/stored-data.ts`: som inventado e fotos do próprio app) e usa as medidas da E4. A tolerância continua 8 e nada é escondido. Estas condições valem igualmente nos dois apps:

| Medida | Por quê |
| --- | --- |
| O modelo da foto (`olho.onnx`) não abre | Há um registro com foto ainda não olhada. O atual a olharia e gravaria; o novo só na E9. Sem o modelo, os dois mostram o mesmo aviso |
| O recado de um registro não some | Ele dura 4,2 s e a foto da tela podia sair antes num app e depois no outro |
| "Tocando" é uma gravação parada no segundo 2 que diz que está tocando | Tocando de verdade, a agulha sai num ponto diferente a cada vez |
| O relógio anda um minuto depois de rolar o Álbum, na cena de animações | Os testes param o relógio, e nenhum par de olhos piscaria depois de uma rolagem |
| Na mesma cena, a contagem começa no toque em "Álbum" | Com o modelo pronto, o atual abre os olhos da perereca na primeira tela, que é da E8 |
| A página da espécie é aberta sem lições guardadas | A frase sobre o que foi ensinado no aparelho é da E12 |

Os botões que só dão o aviso provisório não são comparados; `e2e/e7.spec.ts` toca em todos e confere que o banco fica igual, byte por byte.

## Como as cenas da E8 são medidas

- O microfone é o falso de `e2e/fake-microphone.ts`, e o que o modelo responde é escrito na cena, para os dois apps mostrarem o mesmo estado.
- Em "modelo não abriu", o arquivo que falha é o último a responder: no atual, um andamento que chega depois do erro escreve por cima da mensagem (`app.js`, lido no teste). O app novo mantém a mensagem.
- Nas animações da escuta, só se comparam as que rodam com a tela já parada (o anel de quem está cantando). As transições (a garganta e os olhos a cada bloco de som, o piscar sorteado da perereca e as do começo da escuta) dependem do quadro em que foram cortadas, nos dois apps, e **não são comparadas nestas cenas**.

## Defeitos do site atual, copiados

| Entrega | Defeito | Onde |
| --- | --- | --- |
| E2 | Em aparelho sem 3D (WebGL), "O maior" muda o texto, mas a imagem continua a do sapo. Confirmado no navegador | "O menor e o maior", `grupos.js` e `bicho3d.js` |
| E2 | Tocar duas vezes seguidas num canto que ainda está baixando mostra "Não consegui tocar este canto. Confira a internet.", mesmo com internet. Confirmado no navegador | `tocarReferencia`, `app.js` |
| E2 | Em aparelho sem 3D (WebGL), a moeda de "O menor" fica enorme (761 px de largura numa tela de 1280) | "O menor e o maior", `montar3d`, em `bicho3d.js` |
| E3 | Com a folha aberta, o recado "Não consegui sua localização..." fica por trás dela. Lido no código, ainda não visto no navegador | Folha do lugar, `app.js` e `estilo.css` |
| E4 | Ao mudar o tamanho da janela, o mapa estica em vez de ser desenhado de novo. Lido no código, ainda não visto no navegador | "Onde ocorre", `mapa.js` |
| E4 | Em tela larga, tocar num botão longe das fotos (como "Ver o mundo") deixa a foto cortada em parte de um círculo. Visto em 1280 × 800, com menos movimento, nos dois apps (cena `map-world-1280x800`) | Fotos da espécie, `.fotos` em `estilo.css` e o toque em `app.js` |
| E5 | Em Por perto, "Sapos" não mostra quem é "Sapinho", nem "Rãs" quem é "Rãzinha", nem "Pererecas" quem é "Perereca-de-vidro". Em São Paulo, 19 sapinhos ficam de fora. Contado nos dados, com as regras do atual | Filtros de "Aqui", `perto.js` |
| E5 | No meio do mar e na Antártida, o app diz que 13 espécies são esperadas: as ensinadas sem lugar anotado, quando o ponto não cai em nenhum país. Visto rodando as contas do atual | `situacoesEm`, `catalogo.js` |
| E5 | Mudar o lugar com uma espécie aberta não muda a página dela e, ao voltar, a lista ainda é a do lugar antigo. Lido no código, ainda não visto no navegador | `verLugar` e `mostrar`, `app.js` |
| E5 | Escolher o lugar em Por perto com o modelo ainda abrindo deixa na tela o convite para escolher o lugar, até o modelo abrir. Lido no código, ainda não visto no navegador | `mudarLugar`, `app.js` |
| E6 | Sem internet, com o modelo da foto já no aparelho, "Guardar tudo daqui" numa região nova diz "Guardado", mesmo sem ter conseguido baixar os cantos e as fotos dela. Lido no código, ainda não visto no navegador | `perto.js` |
| E6 | Na primeira visita, o modelo de lugar não fica guardado: só na segunda abertura com internet. Lido no código, ainda não visto no navegador | `sw.js` |
| E6 | Um canto guardado é entregue inteiro mesmo quando o navegador pede um pedaço; no iPhone, talvez não toque sem internet. Não conferido: fica para o teste final | `sw.js` |
| E6 | Com internet muito lenta, a página pode vir da cópia guardada depois de 5 s, mesmo com o site no ar. Lido no código | `sw.js` |
| E7 | O que outra aba guarda no álbum só aparece ao recarregar. Lido no código, ainda não visto no navegador | `album.js` |
| E7 | Um registro com foto e lugar fica em branco, sem "Voltar", enquanto o modelo de lugar abre; se o modelo não abrir, fica assim. Lido no código | `registro.js`, `foto.js` |
| E7 | Um encontro de gravação que não coube no aparelho tem o botão de abrir, mas diz "Este registro não está mais no aparelho." Lido no código | `album.js`, `registro.js` |
| E11 | Uma conferência que termina com a pessoa numa tela de dentro avisa "A escuta terminou. Está em Registros.", mas nada foi guardado. Lido no código | `guardar`, `app.js` |
| E11 | Só os 3 últimos registros ficam na memória: depois de mais três, voltar a uma conferência diz "Este registro não está mais no aparelho." Lido no código | `soltas`, `app.js` e `registro.js` |
| E11 | Se o arquivo escolhido para conferir é curto demais ou não abre, a folha "Conferir …" continua aberta, e o aviso aparece por trás do fundo escurecido dela. Lido no código | `analisarArquivo`, `app.js` |

## Como as cenas da E11 são medidas

- Os dois apps rodam o modelo de verdade sobre `modelo/exemplo.mp3` e sobre silêncio criado na hora: nenhuma gravação entrou no repositório.
- A folha "Ainda não dá" só se alcança por "Só conferir o nome", que é da E12: por enquanto só o teste de unidade a confere. A cena fica para quem juntar a E12.

## Textos novos, sem modelo no site atual

| Entrega | Tela | Texto |
| --- | --- | --- |
| E3 | Ajustes, última linha | "Versão 11.0, em construção". É o primeiro número acima do 10.2; a E13 confirma o número e põe a data |
| E7 | Qualquer uma, uma vez, se o banco do aparelho for de uma versão mais nova | "Este álbum foi guardado por uma versão mais nova do Coaxo. Nada foi apagado." |
