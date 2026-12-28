# Coaxo: instruções para o Claude Code

App de celular que diz que sapo, rã ou perereca está cantando (pelo microfone) ou aparece numa foto, e guarda os encontros num álbum. A ideia é a do Merlin (aves), feita do zero para anuros do mundo todo.

## Como trabalhar com a pessoa deste projeto

- Ela nunca programou. Fale português simples, uma etapa por vez, e explique qualquer termo técnico na primeira vez que usar.
- Ela é pesquisadora e conhece os bichos: na biologia, ela decide. Se ela corrigir uma informação, mude em `dados/notas.json` com a fonte.
- Rode os comandos e edite os arquivos você mesmo. Não peça para ela mexer no código.
- Depois de cada mudança, diga em uma frase o que mudou e como ver no app.
- Comandos com `sudo` pedem a senha dela: mostre o comando e peça que ela rode em outra janela do Ubuntu.
- Se ainda não houver git, crie (`git init -b main`) e faça um commit a cada etapa que funcionar, com mensagem em português. É o jeito de voltar atrás.
- Antes de apagar, publicar ou gastar dinheiro, pergunte.
- Decisão dela: o Coaxo é livre, de graça e sem anúncios, para todos. Por isso pode usar fotos, dados e gravações de licença não comercial (CC BY-NC).

## Mapa

| Onde | O quê |
| --- | --- |
| `iniciar.sh` | liga o app e abre o navegador em http://localhost:8000. Fica rodando: use `bash iniciar.sh` em segundo plano |
| `app/` | o app inteiro: HTML, CSS e JavaScript puros, sem etapa de montagem |
| `app/app.js` | telas, botões e listas |
| `app/decisao.js` | regras que viram "ouvi esta espécie": os cortes ficam no topo |
| `app/juntar.js`, `app/dados/regua.json` | quanto confiar: vira porcentagem e frase, conta o lugar na foto e cruza a foto com o canto |
| `app/foto.js`, `olho.js` | tirar ou escolher a foto, enquadrar e olhar (o modelo roda numa linha separada); a câmera durante a gravação |
| `app/registro.js` | a tela de cada registro (som, foto ou os dois) e "Comparar os cantos" |
| `app/perto.js`, `album.js` | espécies da região; o álbum de figurinhas |
| `app/estilo.css`, `mata.js`, `olhos.js` | a cara do app; a mata e a perereca da primeira tela; os pares de olhos de quem ainda não foi encontrado |
| `app/cantos.js`, `app/cantos/`, `dados/cantos.json`, `dados/tipos.json` | o canto limpo de cada espécie, os botões por tipo de canto e a explicação de cada tipo |
| `app/catalogo.js` | situação de cada espécie no lugar (esperada, rara, longe, fora) e o que se sabe dela |
| `app/pagina.js`, `mapa.js`, `fotos.js` | página da espécie, mapa, fotos e cantos de referência |
| `app/ensino.js`, `licoes.js`, `aprender.js` | ensinar um canto no celular: a conversa, a conferência do som e a conta do treino |
| `app/lugar.js` | busca de cidade e nome do ponto do GPS |
| `app/ouvido.js` | roda o modelo numa linha separada (Web Worker, ONNX Runtime Web) |
| `app/som.js`, `captura.worklet.js`, `espectrograma.js`, `gravacoes.js` | microfone e arquivos, desenho do som, gravações e fotos guardadas no aparelho |
| `app/sw.js` | faz abrir sem internet |
| `app/modelo/`, `app/dados/`, `app/fotos/` | modelo, informações e fotos, com as licenças em `LEIA.txt` |
| `dados/montar_base_anuros.py` | baixa gravações abertas e soma à base em `dados/base_anuros/` |
| `dados/onde_canta.csv` | em que segundos a espécie do título canta, nas gravações já conferidas à mão, e as que não servem, com o motivo |
| `dados/juntar_anuraset.py` | soma à base as noites de campo do AnuraSet, anotadas por especialistas (7,2 GB) |
| `treino/conferir.py` | desconfia de cada gravação: confirmada, provável, duvidosa ou rejeitada |
| `treino/ensinar.py` | ensina espécies com as aprovadas: grava `app/modelo/extra.json` |
| `treino/calibrar.py` | acerta a régua de cada espécie e a pergunta "tem anuro?" (raro, só com a base inteira) |
| `treino/preparar_contraste.py` | refaz os contraexemplos (`fundo.npz`, `contraste.bin`) e a lista de quem gravou (raro) |
| `treino/avaliar.py` | mede o acerto por espécie na base |
| `treino/fazer_cantos.py` | escolhe, corta e limpa os cantos que tocam no app. Precisa da base **com os sons originais**. Entram à mão: `dados/cantos_marcados.csv` (outros tipos de canto), `cantos_soltos.csv` (espécies fora da base) e `cantos_escolhidos.csv` (quando o automático pega um pássaro ou gente falando) |
| `treino/medir_confianca.py` | acerta as porcentagens do canto (`dados/regua.json`) com as gravações de prova em `provas_canto.json` |
| `treino/fala.json` | reconhece gente falando num trecho; `conferir.py` e `fazer_cantos.py` o usam para não aprender nem mostrar a voz de quem gravou |
| `treino/olho/` | tudo da identificação por foto, na ordem, em `treino/olho/LEIA.txt` |
| `dados/montar_fichas.py`, `dados/notas.json` | refaz `app/dados/` (raro). Precisa de `pip install pandas pyreadr rdata shapely py7zz openpyxl` |
| `treino/preparar_modelo.py` | refaz `app/modelo/` a partir do modelo aberto (raro) |
| `testes/` | `testar_app.mjs` abre o app num navegador; `testar_regras.mjs` testa `decisao.js`; `testar_conferencia.py` prova que título errado não passa |

## A cara do app

A ideia: a mata de noite, vista com uma lanterna. Ela pediu verde escuro, "mais selva" e minimalista. Ao mexer em qualquer tela, siga isto:

- **Uma cor acende.** O fundo é verde quase preto (`--mata`), o texto é claro (`--luar`) ou musgo, e só o dourado da íris (`--iris`) chama a atenção: o botão principal, o que está tocando, a aba aberta. Verde-claro (`--broto`) quer dizer "muito provável" ou "combina"; vermelho (`--urucum`), perigo ou apagar.
- **O círculo é a luz da lanterna.** Foto de bicho aparece sempre em círculo; nos cartões, com a borda sumindo no escuro. O aro em volta fecha conforme a certeza.
- **Quem falta são só olhos no escuro** (`olhos.js`). A cor muda com o gênero, e a pupila, com o grupo: em pé nas *Phyllomedusidae*, redonda nas *Pipidae*. Cada espécie que entra no álbum acende um par de olhos na primeira tela, até doze.
- **Poucas caixas.** Separe com espaço e com um fio (`--veio`), sem cartões nem sombras. Um botão cheio por tela; os outros só com contorno ou sublinhados.
- **Letra:** Alegreya nos títulos e nos nomes; o nome científico sempre em `<i>`; Alegreya Sans no resto. Nada em maiúsculas.
- No computador, as abas sobem para o alto e a página da espécie fica em duas colunas. Quem pediu menos movimento no aparelho não vê animação. "Luz vermelha", em Ajustes, deixa a tela vermelha para os olhos não perderem o costume do escuro.

## Como o reconhecimento funciona

1. A cada segundo, os últimos 3 s de som (32 kHz, mono) passam por `ouvido.onnx`, que devolve um resumo de 1.280 números. É o BirdNET+ V3.0, modelo aberto (Apache 2.0), cortado antes da última camada.
2. `cabeca.bin` tem as linhas de pesos. Nota = sigmoide(pesos · resumo + viés). Em `especies.json`, `dono` diz de quem é cada linha: 0, 1, 2… é espécie; -1, -2… é ruído (voz, música, chuva, vento, motor, água). Uma espécie pode ter várias linhas: vale a maior nota.
3. **A régua.** As notas do modelo aberto não se comparam entre espécies: numa, 0,05 já é quase certeza; noutra, um grilo tira 0,30. `ajuste`, em `especies.json`, soma um valor ao viés de cada espécie para que 0,20 queira dizer "acima do que o barulho e os outros anuros alcançam". Quem mede é `calibrar.py`.
4. **"Tem anuro?"** é uma linha à parte (`anuro`, em `especies.json`). Abaixo de 0,3, só contam as notas de 0,8 ou mais do modelo aberto e o que foi ensinado neste celular. De 0,5 para cima, o app afirma que tem anuro, mesmo sem saber qual. Há exceções, medidas por `ensinar.py` e guardadas em `portao`, no `extra.json`: 47 espécies que essa pergunta não reconhece (*Frostius pernambucensis* parece um apito) não dependem dela, e 15 que um som comum já enganou (*Boana semilineata*, com um relógio) exigem 0,5.
5. `am` é quantas amostras a espécie teve. Com menos de 10, o app mostra "em teste" (1.361 das 2.013).
6. `catalogo.js` junta três fontes para saber se a espécie é esperada no lugar: `lugar.onnx`, a lista de países e os levantamentos da Mata Atlântica. A menos de 100 km de uma gravação conferida à mão (`lugares`, no `extra.json`), a espécie é esperada de qualquer jeito. `decisao.js` exige nota maior de quem não é esperado ali. Se soar como uma espécie que não vive no lugar, e outra de canto quase igual vive (`dados/iguais.json`), o app diz a que vive ali, com "talvez", e avisa da outra. Sem lugar escolhido, a nota mínima sobe e só a mais forte de cada momento aparece.
7. **A porcentagem** (`chanceDoCanto`, em `juntar.js`) é a chance de a espécie estar mesmo cantando, medida em gravações de prova: conta a nota, em quantas escutas apareceu, se é esperada no lugar, se está "em teste" e se outra parecida disputa. Vira frase: muito provável (90% ou mais), provável (70), talvez (40), pouco provável. As de uma gravação só param em 65%. Bolinha laranja: incomum no lugar; vermelha: rara, ou fora da área conhecida. Os descontos dessas situações foram escolhidos, não medidos: quase não há gravação de prova assim. Se há anuro mas nenhuma espécie chega ao corte, o app diz que não sabe qual e mostra até 3 candidatas.
8. `extra.json` soma espécies ensinadas aqui (304 já vêm no kit, 97 do Brasil). Se a espécie já existia, o que ela aprendeu se junta ao que o modelo sabia: vale a maior nota. As marcadas com `uma` (150, 41 do Brasil) tiveram uma gravação só, ou duas em que uma não reconhece a outra (aí aprende com a melhor): não deu para testar, a nota para em 0,49 (`tetoUma`, em `decisao.js`, e `UMA`, em `cerebro.py`) e o app nunca passa de "talvez".
   - **Nome trocado:** se `dados/onde_canta.csv` diz que uma gravação de site tem o nome trocado ("nome trocado: ..." na observação) e o modelo aberto só viu poucas dessa espécie, ele deve ter aprendido o canto errado. A nota dele para ela para em 0,49 (`teto`, no `extra.json`), e o app só diz "talvez". Por enquanto é o caso de *Adenomera saci*.
9. **Ensinar no celular:** `licoes.js` confere o som (fala? outra espécie? nenhum anuro?), `aprender.js` treina com 3 ou mais gravações diferentes contra `modelo/contraste.bin` e testa cada gravação com um modelo que não a ouviu. Fica no IndexedDB (`licoes` e `ensinadas`), só os números, sem o áudio. Espécie com 10 ou mais amostras no modelo não pode ser mexida por ali. O que já foi ensinado também desconfia: se um som novo soa como uma espécie ensinada aqui, o app pergunta; se a pessoa insistir, a outra reaprende sabendo a diferença, e o app avisa quando não consegue mais separar as duas.
10. **A conta do treino** é a análise discriminante linear com freio, sobre o resumo menos `media` (o "som comum", em `especies.json`) e com comprimento 1. As linhas ensinadas olham esse resumo normalizado; as de `cabeca.bin`, o resumo puro. `aprender.js` (celular) faz a versão simples: o corte deixa passar no máximo 5 contraexemplos e nunca desce abaixo de 60% da nota de uma gravação típica. `ensinar.py` (computador) também leva em conta como a própria espécie varia, desconta o som que se repete em cada gravador e usa um corte para cada tipo de contraexemplo (`corte_seguro`, em `cerebro.py`): som sem anuro, anuro de longe, anuro da região e noite do mesmo ponto.
11. **Gêmeas:** se outra espécie da região canta quase igual, a ensinada ainda pode entrar, mas o app sempre avisa que pode ser a outra.
12. Gravações com semelhança de 0,78 ou mais (cosseno dos resumos normalizados) contam como a mesma noite ou o mesmo vídeo. Se o site diz que são de dias ou lugares diferentes, o limite é 0,95: entre pessoas diferentes, o mais parecido que apareceu foi 0,92.

13. **A foto** (`foto.js`, `olho.js`): a rede TinyViT-11M (Microsoft, MIT), já treinada com milhões de fotos comuns, foi ajustada aqui com 96.807 fotos abertas do iNaturalist de 2.335 espécies (589 do Brasil) e mais 18 grupos que não são anuro adulto (girino, ovos, lagarto, cobra, inseto, planta, objeto...). Primeiro ela procura o bicho: a segunda saída do modelo (`onde`) é um mapa de 7 x 7 de onde vieram os pontos da resposta, e `quadradoDoMapa` faz dele o quadro que o app sugere (a pessoa pode corrigir). Depois olha duas vezes: o quadro inteiro e só o meio dele, de perto (`vistas`, em `olho.json`). Só pela imagem, isso acertou 49,2% das fotos de prova, contra 46,4% olhando uma vez. Olhar também a imagem espelhada (uma vista negativa) dobra o tempo e só leva a 49,6%: não vale a pena. A vantagem das espécies com mais fotos no treino foi tirada (`treino/olho/equilibrar.py`): quem diz se uma espécie é comum é o mapa. Depois entra o lugar: cada espécie ganha um peso pelo mapa, pela época e pela situação (`pesoDoLugar`), e a conta é refeita. Se a chance de ser um anuro adulto fica abaixo de `corte` (em `regua.json`), o app diz que não parece um anuro; a pessoa pode insistir. A porcentagem usa uma régua quando se sabe o lugar e outra quando não (`reguaDaFoto`). O que fica guardado no registro é o olhar puro, então mudar o lugar refaz a lista sem olhar de novo.
14. **Foto e canto juntos** (`cruzar` e `confirmarCanto`, em `juntar.js`): o bicho fotografado durante a gravação é um dos que cantavam em 70% das vezes (`juntos`, um número escolhido, não medido). Se os dois apontam a mesma espécie, a porcentagem sobe; se não combinam, o app mostra os dois e avisa.
15. **O álbum** guarda no aparelho quem foi encontrado, quando e onde. Entra sozinho o que o microfone ouviu com 70% ou mais; por foto, ou abaixo disso, a pessoa confirma. Os números de cada figurinha saem dos registros, não de uma conta à parte.
16. **Tipos de canto:** quase tudo que existe gravado é o canto de anúncio. Só entra em outro botão o que o autor da gravação descreveu com clareza (soltura, agonia, alarme, chuva, territorial) e que o desenho do som confirma. No Xeno-canto, "territorial call" é usado para o canto comum: não acredite no rótulo.

O `ouvido.onnx` nunca é treinado aqui: com poucas gravações, só a última camada aprende bem.

## O que já foi medido (dezembro de 2026)

Os números honestos vêm de um treino de prova, feito sem as gravações usadas no teste: sem um quinto das pessoas do iNaturalist e só com parte dos dias do AnuraSet. O modelo que está no app usou tudo.

| Teste | Terceira versão | Quarta e quinta | Sexta | Sétima | Oitava e nona |
| --- | --- | --- | --- | --- | --- |
| Campo no Brasil (AnuraSet, 225 gravações de 1 minuto, dias que ele não ouviu, mas nos mesmos 4 pontos) | ouviu 64 de 204 espécies marcadas (31%), 6 nomes errados | 169 de 204 (83%), 15 nomes errados | 179 de 204 (88%), 13 nomes errados | 176 de 204 (86%), 13 nomes errados | 179 de 204 (88%), 13 nomes errados |
| Outras 200 iguais a essas, que também serviram para escolher os cortes | | | 184 de 229 (80%), 11 nomes errados | 187 de 229 (82%), 9 nomes errados | 184 de 229 (80%), 10 nomes errados |
| Brasil, pessoas de fora do treino (iNaturalist, 190) | 114 (60%) | 145 (76%) | 144 (76%) | 146 (77%) | igual |
| Nordeste, dentro das 190 (30) | 12 | 22, com 2 nomes errados | 23, com 2 nomes errados | igual | igual |
| Outros países, pessoas de fora (260) | 128 (49%) | 179 (69%) | 182 (70%) | igual | igual |
| Sem lugar escolhido (as mesmas 450) | 145 (32%) | 205 (46%), 33 nomes errados | 210 (47%), 41 nomes errados | 211 (47%), 44 nomes errados | 210 (47%), 43 nomes errados |
| Campo na Colômbia, onde nada foi treinado (El Silencio, 165; modelo que está no app) | 18 de 69 (26%), 2 nomes errados, 1 alarme falso em 104 | 26 de 69 (38%), 13 nomes errados, 3 alarmes | igual | igual | 27 de 69 (39%), 16 nomes errados, 5 alarmes |
| 1.265 sons do dia a dia sem anuro (ESC-50), no Recife, em São Paulo e sem lugar; 1.075 deles nunca entraram no treino | nenhum alarme | nenhum alarme | nenhum alarme | nenhum alarme | 1 alarme: um pássaro, com o app em São Paulo, virou *Aplastodiscus ehrhardti* |

No campo do Brasil, somando as duas linhas, a sexta, a sétima e a oitava ouviram o mesmo: 363 de 433 (84%), com 24, 22 e 23 nomes errados. O que a oitava ganhou foram espécies novas: das 427 gravações que entraram agora, a sétima reconhecia 228 (53%). Num treino de prova sem as do teste, a parte do Brasil foi de 115 para 133 de 174. A diferença na primeira linha é quase toda de *Scinax fuscovarius*: no treino de prova ela ficou de fora por uma gravação (42 de 52, e precisava de 43); no app, que usa tudo, ela está dentro.

Mais duas provas da sexta, com gravações que o treino nunca tinha visto quando foram ouvidas:

- a quinta versão, antes de treinar com elas, reconheceu 145 de 163 gravações brasileiras novas e revisadas do iNaturalist (89%) e 17 das 20 do Xeno-canto que ela mandou. As mais antigas podem ter treinado o modelo aberto, então o número é otimista;
- as de um só levantamento no Tocantins (Caseara, 19 espécies identificadas por especialistas) mostraram o ponto fraco: das que o app não conhecia, várias ganharam o nome de outra espécie, quase sempre com "talvez" ou "provável". Ensiná-las, mesmo com uma gravação, é o que evita isso.

- **Quanto vale cada palavra**, no campo brasileiro (as 425 gravações das duas primeiras linhas): "muito provável" acertou 253 de 257; "provável", 247 de 258; "talvez", 76 de 83. Na Colômbia, "talvez" errou mais da metade das vezes (8 de 19): longe de onde treinou, leve ao pé da letra.
- **As porcentagens**, conferidas com o código do próprio app em gravações de prova: "muito provável" acertou 96% (dizia 95%), "provável", 85% (dizia 82%), "talvez", 70% (dizia 62%).
- **Austrália, prova de fora** (359 gravações de 30 s de Townsville, anotadas por especialistas, Zenodo 13661653, nunca usadas aqui): ouviu 473 de 856 (55%), com 151 nomes a mais, quase todos trocas entre irmãs de canto quase igual (*Litoria inermis* por *L. latopalmata*; *L. rubella*, que em parte virou *L. pyrina*). Ali "muito provável" acertou 80%, não 96%: longe do Brasil, a porcentagem é otimista.
- **Foto**, em 7.882 fotos de prova de pessoas que o treino nunca viu, com o caminho inteiro do app (achar o bicho, enquadrar, olhar): a primeira resposta estava certa em 49% só com a imagem e em 72% contando com o lugar; entre as três primeiras, em 87%; o gênero, em 88%. No Brasil: 53%, 73%, 88% e 90%. Nas mesmas fotos, a oitava versão acertava 71% no Brasil e 54% no mundo, porque não conhecia 622 das espécies. Do que não é anuro adulto, 2,8% passou por anuro (antes, 5,1%); dos anuros, 1,4% foram recusados. No Brasil, a primeira resposta acerta 82% nas espécies com 80 fotos de treino ou mais, 75% nas que têm de 30 a 79, 58% nas de 10 a 29 e 21% nas de menos de 10: é onde faltam fotos que ele mais erra. O arquivo de 8 bits erra 0,4 ponto a mais que o original.
- **Foto e canto juntos**, casando fotos e gravações de prova da mesma espécie: a foto sozinha acertou 77%; com o canto, 92%. As porcentagens continuaram certas depois de juntar.
- **De onde veio a melhora** no campo: a régua levou de 31% para 52%; o treino, de 52% para 83%; as gravações novas, de 83% para 84%; e parar de usar como contraexemplo a gravação em que a espécie canta ao fundo (`JUNTO`, em `ensinar.py`), de 84% para 88%.
- **As 15 primeiras gravações do Xeno-canto que ela baixou (27/12/2026):** 11 ensinam e 4 ficaram de fora. Em 6 delas o som mais forte era de outra espécie, e o corte automático teria ensinado o canto errado: daí veio `onde_canta.csv`. Com o app no Recife:
  - *Boana semilineata*: reconhece 4 de 4 gravações, cada uma ouvida por um app treinado sem ela (antes, 2 de 4);
  - *Frostius pernambucensis*: 7 de 7 (antes, 4). O modelo aberto já conhecia o canto, e pode até ter treinado com algumas destas; quem o calava era a pergunta "tem anuro?";
  - *Dendropsophus branneri*: ensinada com o mínimo, 3 gravações. Com uma a menos não dá para treinar, então falta uma prova de verdade;
  - *Pseudopaludicola mystacalis* (6 de 6) e *Phyllodytes edelmoi* (4 de 5): o app já reconhecia, e as gravações só confirmaram;
  - *Pristimantis ramagii*: não foi ensinada. Os cantos das gravações que há não batem entre si.
- **As 20 seguintes (27/12/2026):** 19 ensinam. Ficou de fora a XC1156590 (Mucugê, Bahia): o nome diz *Leptodactylus luctator*, mas o canto é igual ao de *L. vastus*.
  - *Scinax x-signatus*, comum em todo o Nordeste: o app não ouvia nenhuma de 5 gravações (CE, RN, AL, BA e MG) e dizia *S. fuscovarius*. Agora ouve 4 de 5, cada uma com um app treinado sem ela. As duas cantam quase igual: as notas de *S. x-signatus* duram de 0,12 a 0,17 s; as de *S. fuscovarius*, de 0,20 a 0,25 s. O app avisa que pode ser a outra;
  - *Boana atlantica*: entrou com uma gravação só, feita no Parque Dois Irmãos. Só aparece como "talvez";
  - *Phyllodytes gyrinaethes*, *Proceratophrys renalis*, *Dendropsophus decipiens* e *Elachistocleis cesarii*: o app já reconhecia.
- **A tabela que ela exportou do iNaturalist (27/12/2026):** 3.592 observações do Brasil com som. Descontando as que a base já tinha, as de licença fechada, as sem espécie e as que não dá para provar que o som é aberto, sobraram 569 gravações novas: 315 passaram na conferência, 189 ficaram em dúvida e 65 foram rejeitadas. Vieram também 970 de outros países da América do Sul (878 passaram) e 44 gravações de artigos científicos, do Zenodo, conferidas uma a uma pelo desenho do som.
- **As 11 seguintes (27/12/2026):** 9 ensinam, e o app de antes já reconhecia 4 delas.
  - *Vitreorana uranoscopa* (XC972416 e XC974136): o app dizia *V. parvula*, e estava certo. Em 2024 as duas viraram uma só, com o nome mais antigo (Zootaxa 5415: 351-391). As fichas foram juntadas (`JUNTAR`, em `dados/montar_fichas.py`), e a busca pelo nome antigo leva à espécie;
  - *Adenomera saci* (XC931576 e XC934066, Brasília): ficaram de fora. As notas têm uma faixa só, em 2,1 a 2,2 kHz, sem harmônico, umas quatro por segundo, como as de *Leptodactylus mystacinus*, e é com as 42 gravações dessa espécie que elas mais se parecem no resumo. Nas de *A. saci* feitas por especialistas (Zenodo) há duas faixas, em 1,8 e 3,6 kHz. O modelo aberto deve ter treinado com as duas: dava 0,7 de *A. saci* para elas e quase zero para a dos especialistas;
  - *Itapotihyla langsdorffii*: o app não ouvia nenhuma. As duas gravações dela não bastavam, porque uma não reconhecia a outra; a terceira noite já estava na base, num coro do Paraná (iNaturalist 319766592) que tinha ficado como "repetido" porque o mesmo áudio também aparece como *Scinax fuscovarius*. O canto são séries de 3 a 18 estalos, um a cada 0,13 a 0,17 s (PeerJ 6: e4813). No teste sem cada noite, acerta 2 de 3;
  - *Gastrotheca pulchra* (Murici, AL): o ouvido já a reconhecia, mas o app se calava, porque o mapa não a espera em Alagoas. Daí veio `lugares`;
  - *Lithobates palmipes*: entrou com uma gravação só, de 1975, do Suriname. No fim da fita, o pesquisador diz em holandês o nome da rã, o lugar e a hora, e conta que um bicho capturado fazia o mesmo som. Está na lista do Parque Dois Irmãos;
  - *Dendropsophus giesleri* e *Ololygon argyreornata*: o app já reconhecia.
- **As 427 seguintes (28/12/2026)**, dos 15 arquivos .zip que ela baixou do Xeno-canto: 473 gravações, 40 deixadas de fora à mão e 6 repetidas. A XC1056015 saiu do site.
  - Muitas são fitas de M. S. Hoogmoed, dos anos 1970 e 1980, no Suriname, na Guiana e na África: no fim, o pesquisador diz em holandês o nome e o lugar. A voz é o som mais forte da fita, e a escolha automática pegava justamente ela. Os segundos do canto foram anotados à mão em `onde_canta.csv`, e daí veio `treino/fala.json`;
  - no fundo de várias canta outra espécie mais alto: o título só vale para os segundos anotados.
- **As 122 últimas (28/12/2026)**, dos arquivos sapo9, sapo15, sapo16 e sapo17: 88 entraram na base, 13 eram cópias de sons que a base já tinha e 21 são de outros tipos de canto (dessas, 4 viraram botões na página da espécie).
  - Antes de aprender com elas, a oitava versão já reconhecia 34 das 38 do Brasil (a sétima, 30) e 25 das 50 de fora (a sétima, 17). Depois, as provas de cima deram os mesmos números.
  - O mesmo som costuma estar no Xeno-canto e no iNaturalist. Desde agora `conferir.py` não deixa uma cópia confirmar a outra (`COPIA`): 17 gravações tinham sido confirmadas só pela própria cópia, e 4 delas saíram do treino.
  - A 246784568, do iNaturalist, saiu do treino de *Pithecopus rohdei*: o som mais forte, um ronco longo, parece ser de outra espécie. Sem ela, os alarmes falsos da espécie caíram de 19 para 12 em 8.117.
- **As 34 do arquivo sapo18_1 (28/12/2026)**, 1 do Brasil e 33 de fora: antes de aprender, o app já reconhecia 20. Depois do treino, reconhece mais em seis espécies: *Bufotes boulengeri* 9 de 11 gravações (eram 7), *Nidirana mangveni* 7 de 7 (3), *Microhyla achatina* 7 de 7 (6), *Uperodon taprobanicus* 4 de 4 (2), *Hyperolius pseudargus* 3 de 3 (2) e *Hyperolius fusciventris* 3 de 5 (2). *Melanophryniscus xanthostomus* continua em "talvez": as duas noites dela não se reconhecem. Nas outras 13 espécies, o app já sabia tão bem quanto. Uma gravação, a XC882806, ficou de fora: o motivo está em `dados/onde_canta.csv`.
- **Zenodo, nova busca (28/12/2026):** 19 gravações publicadas com artigos, de 9 espécies de fora. *Atelopus varius* entrou testada (5 de 5) e *Crinia sloanei* foi de 5 para 7 de 10. *Gephyromantis lomorina*, *Guibemantis razandry*, *G. razoky*, *G. sioka* e *Hyperolius castaneus* ficam em "talvez". *Guibemantis liber* não aprendeu (0 de 4: o canto muda demais de um lugar para outro), e *Leptopelis macrotis* o app já ouvia. Do Brasil, não havia nada novo e aberto.
- **O canto de longe e com barulho.** Tentado em 28/12/2026 e deixado de fora, com números. (1) Dar menos peso às direções em que o canto muda quando vem de longe, medidas em 1.200 trechos abafados e misturados com grilos: nos testes com outras pessoas, o acerto médio caiu de 85,7% para 84,9%, com 4% mais alarmes falsos. (2) Tirar o barulho constante e ouvir uma segunda vez: na Colômbia foi de 26 para 33 de 69, mas só aumentar a sensibilidade dá 31 com os mesmos enganos, e a segunda escuta dobraria o gasto de bateria. (3) Baixar o corte de todas: de 1 a 4 acertos a mais por conjunto, com de 1 a 7 enganos a mais. Quem precisa ouvir mais longe já tem a sensibilidade "Alta", em Ajustes.
- **A base:** 5.487 gravações de 1.144 espécies (4.871 do iNaturalist, 411 delas sem revisão de outra pessoa; 553 do Xeno-canto; 63 de artigos científicos): 3.291 confirmadas, 1.165 prováveis, 946 duvidosas e 85 rejeitadas; e 1.612 minutos do AnuraSet. Mais 955 de aves, grilos, cigarras e mamíferos, para o app aprender o que não é anuro.
- **Os cantos que tocam no app:** 1.546 trechos de 1.346 espécies, 15 deles de outros tipos de canto. Os das espécies do Brasil foram olhados um a um no desenho do som.
- **Quanto vale uma gravação só:** medido em 70 espécies que têm várias. Entre as que o modelo aberto conhecia mal, aprendendo com uma noite o app reconhece 46% das gravações de outras pessoas; com duas noites, 68%. Por isso duas já ensinam (se uma reconhecer a outra) e uma só vale "talvez".
- **O limite é a falta de gravação aberta:** das 784 espécies fracas da base, 516 têm menos de 2 noites ou pessoas aprovadas.
- Contraexemplos: ensinando uma espécie só contra barulhos, ela era confundida com 6% a 100% dos outros anuros. Com cantos de outros anuros no meio, com 0% a 2%. Nunca tire os `sapos` de `treino/fundo.npz`.
- No celular, com 12 tipos de som de bicho no papel de "espécie nova" (ESC-50), 3 gravações bastaram para reconhecer uns 78% das novas, com engano em 0,2% dos outros sons. Entre anuros parecidos, espere menos.
- O que foi tentado e não ajudou: pôr aves e insetos soltos como exemplo de "não" no "tem anuro?" (ele passou a ouvir menos anuros distantes); dar o mesmo peso a cada espécie nele; aceitar metade das gravações como regra única (tirava espécies de campo que cantam de longe); dar como esperada uma espécie só porque há gravação dela por perto (medido duas vezes, com raios de 60 a 300 km: mais nomes errados que certos; por isso `lugares` só tem as gravações conferidas à mão); exigir 0,5 no "tem anuro?" de todas as ensinadas (calava cantos fracos); refazer a régua com a base maior (perdia tantos acertos quanto enganos, porque *Physalaemus cuvieri* canta ao fundo de muita gravação); afrouxar o corte para anuros de longe (mais nomes errados, nenhum acerto a mais).
- Falta medir com gravações novas de Pernambuco e num celular de verdade.

## Etapas do projeto

1. **Rodar no computador.** `bash iniciar.sh`. Testar com "Ouvir um exemplo" (tem uma *Boana boans*) e tocando cantos do iNaturalist perto do microfone.
2. **Pôr no celular.** O microfone só abre em endereço https, então publicamos no GitHub Pages:
   - instalar `gh` e `git`; ela cria a conta em github.com e faz `gh auth login`;
   - `gh repo create coaxo --public --source . --push` (Pages no plano grátis exige repositório público: avise antes);
   - `gh api -X POST repos/{owner}/{repo}/pages -f build_type=workflow` e depois `gh workflow run publicar.yml`;
   - no celular: abrir o endereço no Chrome, menu, "Adicionar à tela inicial".
   - Limite do Pages: 100 GB por mês; cada pessoa nova baixa uns 60 MB, mais 12 MB na primeira foto; os cantos e as fotos descem só quando alguém abre.
   - antes de publicar, ajude a escolher uma licença livre para o código e explique a diferença entre MIT e GPL em uma frase cada.
3. **Aumentar a base e treinar o que está fraco.** A primeira rodada já foi feita (dezembro de 2026): gravações abertas do iNaturalist das 734 espécies fracas do mundo que têm alguma (até 60 de cada) e de 146 já bem conhecidas que vivem no Brasil (até 25 de cada), mais o AnuraSet inteiro. O que ela ensinou já está em `app/modelo/extra.json`. Para continuar:
   - **Traga a base pronta antes de treinar.** Ela vem à parte, em `coaxo-base.zip`: descompacte em `dados/`, e aparece `dados/base_anuros/`. São os cantos já resumidos em números, com autor, licença e link de cada um, sem os áudios. Sem ela, `ensinar.py` refaz a espécie só com as gravações novas e joga fora o que as antigas ensinaram.
   - Criar `.venv`, `pip install -r requirements.txt`, ela instala o ffmpeg (`sudo apt install ffmpeg`).
   - **Gravações do Xeno-canto:** quem baixa é ela, no navegador. O site pede que robôs de IA não baixem nada de lá, e você é um: não abra nem baixe nada do xeno-canto.org, nem rode `--com-xeno-canto`. Os arquivos vão em `dados/minhas_gravacoes/` sem mudar de nome; a espécie, o autor, a licença e as outras espécies que cantam ao fundo saem de `dados/xeno_canto.csv`. Tudo o que ajudava já veio de lá (ela baixou 629). O que falta se pede por escrito, e o pedido pronto está em `dados/cantos_para_baixar.md`.
   - **Antes de treinar com uma gravação dessas, olhe o espectrograma e ache a espécie do título.** O som mais forte muitas vezes é de outra. Compare com o que está publicado sobre o canto e com as gravações já confirmadas, e anote em `dados/onde_canta.csv` a duração do arquivo e os segundos em que começa cada trecho de 3 s com a espécie cantando (separados por `;`, sem um passar por cima do outro). Se não der para ter certeza, deixe os segundos vazios e escreva o motivo: ela fica de fora; se o som for claramente de outra espécie, comece o motivo com "nome trocado:". Vale também para um coro do iNaturalist: o mesmo áudio vira uma observação para cada espécie, a base guarda a primeira, e as outras só ensinam com os trechos anotados (o `id` é o número da observação). Sem essa anotação, gravação com outra espécie ao fundo é duvidosa e não ensina. A coluna `ao_fundo` de `gravacoes.csv` diz quem mais canta em cada uma, e `ensinar.py` não usa a gravação como contraexemplo dessas. Depois: `python3 dados/montar_base_anuros.py --sem-sites --minhas dados/minhas_gravacoes`, `conferir.py` e `ensinar.py`.
   - `python3 dados/montar_base_anuros.py --contato EMAIL_DELA --todas --fracas` procura gravações novas do Brasil no iNaturalist e baixa só o que a base não tem. Com `--pais TODOS`, do mundo. Rode primeiro com `--so-catalogo` e diga a ela quantas são, quanto espaço e quanto tempo.
   - Numa conversa do Claude na nuvem, em vez do WSL, estes sites só abrem se ela liberar em Configurações, Capacidades: `api.gbif.org`, `static.inaturalist.org` e `zenodo.org`. O Instituto Humboldt, da Colômbia, tem 529 gravações de anuros com licença CC BY-NC-SA, umas 250 de espécies que o app não conhece ou conhece mal. A lista e os endereços estão no visor deles (colecciones.humboldt.org.co/visor-csa), mas em 28/12/2026 os arquivos de som estavam fora do ar no servidor (erro 404): vale tentar de novo, com calma, um por vez. O `images.ala.org.au`, da Austrália, proíbe robôs de IA no `robots.txt`, e você é um: não baixe nada de lá. O arquivo de Berlim mudou para `suche.tierstimmenarchiv.de` e tem só 82, de espécies que o app já conhece bem.
   - `python3 treino/conferir.py` dá o veredito de cada gravação. Mostre a ela as duvidosas mais importantes, com o link, para ela ouvir. A resposta dela vai na coluna `sua_decisao` de `dados/base_anuros/conferencia.csv`.
   - **A melhor fonte que falta para o Brasil é a Fonoteca Neotropical Jacques Vielliard, da Unicamp** (o catálogo está no GBIF; o áudio se pede pelo formulário em ib.unicamp.br/museu_zoologia/form_fnjv_file_request). O pedido pronto, com 200 gravações de 100 espécies, está em `dados/cantos_para_baixar.md`. É também a única com cantos de soltura, agonia e territorial de espécies brasileiras já classificados.
   - A Sapoteca, do INPA e do PPBio (Amazônia), se pede por e-mail; o texto também está lá.
   - `python3 treino/ensinar.py` ensina e testa. Mostre a tabela em palavras simples, com o que entrou, o que não entrou e por quê.
   - `python3 treino/avaliar.py` mede o conjunto. As gravações dos sites podem ter sido usadas no treino do modelo aberto, então o resultado sai otimista.
4. **Melhorar a identificação por foto.** `treino/olho/LEIA.txt` diz a ordem dos programas. Sem placa de vídeo, uma volta de treino leva mais de uma hora num computador comum; `treinar.py` guarda o ponto e continua se o computador desligar. Espécie com poucas fotos abertas erra mais; as fotos que ela tirar podem entrar com autorização dela.
5. **Ensinar o que quase não tem áudio.** Dos 40 anuros do Parque Dois Irmãos (Recife), 4 o app não conhece pelo canto: *Sphaenorhynchus prasinus*, *Chiasmocleis alagoana*, *Ololygon melanodactyla* e *Agalychnis granulosa*. A *Boana atlantica* e a *Lithobates palmipes* entraram com uma gravação só de cada. O laboratório LIAR, da UFRPE, gravou 23 espécies no parque. O Laboratório de Herpetologia da UFPE, de Pedro Ivo Simões, gravou 32 machos de *Scinax pachycrus* em brejos de altitude de Pernambuco e Alagoas entre 2020 e 2022 (TCC de Maria Eduarda Carvalho da Silva, attena.ufpe.br, 123456789/52678); a espécie ainda não está no app. O grupo de Geraldo Moura, da UFRPE, analisou em Caetés, Pernambuco, gravações de 69 machos de *S. pachycrus*, 69 de *S. x-signatus* e 43 de *Physalaemus cicada* (PLOS ONE, 2025, e0318517), e os áudios não estão na internet. A Fonoteca da Unicamp é outra fonte. As gravações se pedem a eles, e quem escreve é ela. Gravações próprias ou de laboratório vão em `dados/minhas_gravacoes/Nome_da_especie/arquivo.wav` e entram com `--minhas dados/minhas_gravacoes`. Com uma gravação de fonte segura a espécie já entra, mas só como "talvez"; com 2 noites ou pessoas diferentes dá para testar; com 10, ela sai de "em teste".
6. **Áudios de vídeos, grupos e amigos.** Vão em `dados/para_conferir/nome_que_disseram/arquivo.mp3` e entram com `--conferir dados/para_conferir`. Pode ser nome popular ("sapo_cururu"). O título não vale como prova: só ensina o que a conferência aprovar **e** que tenha autorização do autor ou licença aberta, anotada em `dados/para_conferir/autorizacoes.txt` (uma linha por som: `arquivo.mp3; autor; como autorizou`). Sem essa linha, o som é conferido, mas não entra no treino.
7. **Juntar o que foi ensinado no celular.** O app baixa um arquivo em Ajustes, "O que eu ensinei". O dela vai em `dados/aprendido/`; o de outras pessoas, em `dados/para_conferir/` (vale como título de vídeo: só entra se a conferência aprovar ou se ela confirmar). Depois, `python3 treino/ensinar.py`.
8. **Ajustar os cortes** em `decisao.js` com o que aparecer nas etapas 3 a 7.
9. **Play Store**, se ela quiser: empacotar o site como app (Bubblewrap ou Capacitor). A conta de desenvolvedor é paga: confira o preço na hora.

## Cuidados

- **YouTube:** não use programas de baixar vídeo nem robôs: os termos do site proíbem. Treinar com um vídeo também depende do dono do canal, mesmo em app de graça: a opção "Treinamento de terceiros" vem desligada (support.google.com/youtube/answer/15509945), e não ter fins lucrativos não dispensa a autorização (support.google.com/youtube/answer/2797449). Caminhos certos: "Conferir um nome" no app, com o vídeo tocando; "Ensinar um canto" com vídeos de licença Creative Commons (há um filtro na busca do YouTube; dê o crédito e veja se quem postou é quem gravou) ou com autorização do dono; ou pedir a ele o áudio original e pôr em `dados/para_conferir/`. Guarde o "sim" por escrito e o nome para os créditos.
- **Título não é prova.** Nunca ponha direto em `minhas_gravacoes/` um áudio que só o título identifica. Se a conferência disser que é duvidosa, quem decide é ela, de ouvido.
- Antes de dizer que uma mudança no app funcionou, abra o app ou rode `testes/testar_app.mjs` (precisa de `npm i playwright && npx playwright install chromium`). Se mexer em `conferir.py`, rode `testes/testar_conferencia.py`.
- Ouvir e reconhecer não podem depender da internet. Só as fotos maiores, os "outros exemplos" e a camada do GBIF vêm dela. Não coloque bibliotecas por CDN.
- Se trocar `ouvido.onnx`, `lugar.onnx` ou `cabeca.bin`, mude `versao` em `especies.json`; se trocar `olho.onnx`, mude `versao` em `olho.json`. Nos dois casos, e quando mudar qualquer canto ou foto, mude também o nome do `CACHE` em `sw.js`; sem isso o celular continua com o arquivo velho.
- Para olhar as telas sem ligar o celular, `testes/testar_app.mjs` guarda uma imagem de cada uma em `testes/telas/`. O que não cabe na primeira tela (abrir uma gravação, conferir um nome, ensinar, exemplo) fica no botão "Mais".
- **Sobras da versão anterior.** O zip novo não apaga os arquivos que a nona versão deixou de usar. Se existirem, avise e apague (são do app, não dela): `app/silhuetas.js`, `app/fontes/gabarito*`, `app/fontes/figtree*`, os pacotes `app/fotos/NN.pac` sem hífen no nome (os de agora são `NN-xxxx.pac`), `dados/cantos_para_baixar.csv` e, em `treino/olho/`, `baixar.py`, `baixar_outros.py` e `reduzir.py`.
- Arquivo novo em `app/` que precise abrir sem internet entra na lista `BASICO` de `sw.js`.
- Os registros, as fotos dela e o álbum ficam só no aparelho (IndexedDB, `gravacoes.js`). Se mudar o formato, some um passo em `onupgradeneeded`: nunca apague o que já está guardado.
- As fotos podem ter gente ou casa ao fundo: nada sai do aparelho, e o app não pode passar a mandar.
- Mantenha o crédito e a licença ao lado de cada foto e de cada canto. Só use fotos com licença aberta (as de `LICENCAS`, em `fotos.js`).
- A AmphibiaWeb e a maioria das fotos só permitem uso não comercial. Como o app é de graça, tudo bem; se alguém quiser vender ou pôr anúncio, precisa trocar as fontes. Veja `app/dados/LEIA.txt`. Obras "sem derivados" (ND) não entram no treino.
- Não use o nome ou a marca BirdNET como nome do app.
- Não publique `dados/base_anuros/`: a maioria das gravações é de uso não comercial. `CREDITOS.txt`, que o script cria, lista os autores.
- O resultado é um palpite, não uma identificação confirmada. Não prometa o contrário nos textos do app.
- Não divulgue o ponto exato de espécies ameaçadas. `ensinar.py` já arredonda os lugares para uns 10 km.
