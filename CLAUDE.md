# Coaxo: instruções para o Claude Code

App de celular que diz que sapo, rã ou perereca está cantando (pelo microfone) ou aparece numa foto, e guarda os encontros num álbum. A ideia é a do Merlin (aves), feita do zero para anuros do mundo todo.

## Processo de desenvolvimento (obrigatório)

Todo desenvolvimento segue `docs/PROCESSO.md`: leia antes de começar. Em resumo: toda feature tem spec (correção de defeito e mudança pequena, só uma spec curta em `.md`), um humano valida antes de implementar, e a tarefa precisa de 2 OKs na revisão.

Todo código novo segue `docs/ESTILO.md` (obrigatório): nomes e comentários em inglês, textos da interface em português; o código antigo não é reformatado nem traduzido.

## Como trabalhar com a pessoa deste projeto

- Ela nunca programou. Fale português simples, uma etapa por vez, e explique qualquer termo técnico na primeira vez que usar.
- Ela é pesquisadora e conhece os bichos: na biologia, ela decide. Se ela corrigir uma informação, mude em `apps/fabrica/dados/notas.json` com a fonte.
- Rode os comandos e edite os arquivos você mesmo. Não peça para ela mexer no código.
- Depois de cada mudança, diga em uma frase o que mudou e como ver no app.
- Comandos com `sudo` pedem a senha dela: mostre o comando e peça que ela rode em outra janela do Ubuntu.
- Se ainda não houver git, crie (`git init -b main`) e faça um commit a cada etapa que funcionar, com mensagem em português. É o jeito de voltar atrás.
- Antes de apagar, publicar ou gastar dinheiro, pergunte.
- Decisão dela: o Coaxo é livre, de graça e sem anúncios, para todos. Por isso pode usar fotos, dados e gravações de licença não comercial (CC BY-NC). O código é GPL 3 (`LICENSE`).
- **Informação sempre com artigo.** Ela pediu fontes confiáveis, com a referência. Nada de Wikipédia: tudo o que o app afirma sobre um bicho tem a fonte ao lado, e só entra o que você leu na fonte (o resumo serve). Sem artigo, fica de fora.
- O app já está no ar: https://gustaluna.github.io/coaxo/ (repositório `gustaluna/coaxo`, que é público). Cada envio para `main` atualiza a página em uns minutos.

## Mapa

O repositório é um monorepo (um só repositório para vários projetos). O app que está no ar fica em `apps/legacy/`; o app novo, em `apps/web/`, ainda não é publicado: quando fizer tudo o que o atual faz, vai ocupar o mesmo endereço, `/coaxo/`. Até lá, o app do ar só recebe correção de defeito, e o app novo se junta no ramo `por-ordem-na-casa`, não na `main` (plano em `docs/specs/2026-12-31-site-novo/spec.md`). A fábrica (os programas de coleta e de treino) fica em `apps/fabrica/`; os testes do app, em `testes/`, na raiz. Os programas se acham sozinhos: rode da raiz, com o caminho inteiro (`python3 apps/fabrica/treino/ensinar.py`). As mensagens e os textos de dentro deles falam `dados/` e `treino/` a partir de `apps/fabrica/`. Veja `apps/README.md`.

| Onde | O quê |
| --- | --- |
| `iniciar.sh` | liga o app e abre o navegador em http://localhost:8000. Fica rodando: use `bash iniciar.sh` em segundo plano |
| `apps/legacy/` | o app que está no ar, inteiro: HTML, CSS e JavaScript puros, sem etapa de montagem |
| `apps/legacy/app.js` | telas, botões e listas |
| `apps/legacy/decisao.js` | regras que viram "ouvi esta espécie": os cortes ficam no topo |
| `apps/legacy/juntar.js`, `apps/legacy/dados/regua.json` | quanto confiar: vira porcentagem e frase, conta o lugar na foto e cruza a foto com o canto |
| `apps/legacy/foto.js`, `olho.js` | tirar ou escolher a foto, enquadrar e olhar (o modelo roda numa linha separada); a câmera durante a gravação |
| `apps/legacy/registro.js` | a tela de cada registro (som, foto ou os dois) e "Comparar os cantos" |
| `apps/legacy/perto.js`, `album.js` | espécies da região; o álbum de figurinhas |
| `apps/legacy/grupos.js`, `figuras.js`, `apps/legacy/dados/grupos.json` | a página "Sapo, rã ou perereca?": textos, desenhos e referências. No texto, `{chave}` vira o número da fonte |
| `apps/legacy/bicho3d.js`, `apps/legacy/bichos3d/`, `apps/fabrica/treino/modelos3d/esculpir.py` | os três modelos em 3D (WebGL puro, sem biblioteca) e o programa que os esculpe. Aparecem naquela página e no "Tamanho" de cada espécie |
| `apps/legacy/vigia.js` | avisa quando um pedaço da tela está chegando, para fotos e listas entrarem antes do dedo |
| `apps/legacy/estilo.css`, `mata.js`, `olhos.js` | a cara do app; a mata e a perereca da primeira tela; os pares de olhos de quem ainda não foi encontrado |
| `apps/legacy/cantos.js`, `apps/legacy/cantos/`, `apps/legacy/dados/cantos.json`, `apps/legacy/dados/tipos.json` | o canto limpo de cada espécie, os botões por tipo de canto e a explicação de cada tipo |
| `apps/legacy/catalogo.js` | situação de cada espécie no lugar (esperada, rara, longe, fora) e o que se sabe dela |
| `apps/legacy/pagina.js`, `mapa.js`, `fotos.js` | página da espécie, mapa, fotos e cantos de referência |
| `apps/legacy/ensino.js`, `licoes.js`, `aprender.js` | ensinar um canto no celular: a conversa, a conferência do som e a conta do treino |
| `apps/legacy/lugar.js` | busca de cidade e nome do ponto do GPS |
| `apps/legacy/ouvido.js` | roda o modelo numa linha separada (Web Worker, ONNX Runtime Web) |
| `apps/legacy/som.js`, `captura.worklet.js`, `espectrograma.js`, `gravacoes.js` | microfone e arquivos, desenho do som, gravações e fotos guardadas no aparelho |
| `apps/legacy/album-export.js`, `album-export-ui.js`, `zip-writer.js` | "Exportar meu álbum" (Ajustes e fim do Álbum): tudo o que está no aparelho num .zip. O formato não muda depois de publicado; está em `docs/specs/2026-12-31-exportar-album/spec.md`. Só lê |
| `apps/legacy/sw.js` | faz abrir sem internet |
| `apps/legacy/modelo/`, `apps/legacy/dados/`, `apps/legacy/fotos/` | modelo, informações e fotos, com as licenças em `LEIA.txt` |
| `apps/fabrica/dados/montar_base_anuros.py` | baixa gravações abertas e soma à base em `apps/fabrica/dados/base_anuros/` |
| `apps/fabrica/dados/onde_canta.csv` | em que segundos a espécie do título canta, nas gravações já conferidas à mão, e as que não servem, com o motivo |
| `apps/fabrica/dados/juntar_anuraset.py` | soma à base as noites de campo do AnuraSet, anotadas por especialistas (7,2 GB) |
| `apps/fabrica/treino/conferir.py` | desconfia de cada gravação: confirmada, provável, duvidosa ou rejeitada |
| `apps/fabrica/treino/ensinar.py` | ensina espécies com as aprovadas: grava `apps/legacy/modelo/extra.json` |
| `apps/fabrica/treino/calibrar.py` | acerta a régua de cada espécie e a pergunta "tem anuro?" (raro, só com a base inteira) |
| `apps/fabrica/treino/preparar_contraste.py` | refaz os contraexemplos (`fundo.npz`, `contraste.bin`) e a lista de quem gravou (raro) |
| `apps/fabrica/treino/avaliar.py` | mede o acerto por espécie na base |
| `apps/fabrica/treino/fazer_cantos.py` | escolhe, corta e limpa os cantos que tocam no app. Precisa da base **com os sons originais**. Entram à mão: `apps/fabrica/dados/cantos_marcados.csv` (outros tipos de canto), `cantos_soltos.csv` (espécies fora da base) e `cantos_escolhidos.csv` (quando o automático pega um pássaro ou gente falando) |
| `apps/fabrica/treino/medir_confianca.py` | acerta as porcentagens do canto (`apps/legacy/dados/regua.json`) com as gravações de prova em `provas_canto.json` |
| `apps/fabrica/treino/fala.json` | reconhece gente falando num trecho; `conferir.py` e `fazer_cantos.py` o usam para não aprender nem mostrar a voz de quem gravou |
| `apps/fabrica/treino/olho/` | tudo da identificação por foto, na ordem, em `apps/fabrica/treino/olho/LEIA.txt` |
| `apps/fabrica/dados/montar_fichas.py`, `apps/fabrica/dados/notas.json` | refaz `apps/legacy/dados/` (raro). Precisa de `pip install pandas pyreadr rdata shapely py7zz openpyxl`. Use `--mais`: traz do Zenodo os tamanhos de machos e fêmeas |
| `apps/fabrica/treino/preparar_modelo.py` | refaz `apps/legacy/modelo/` a partir do modelo aberto (raro) |
| `apps/web/` | o app novo (Next.js, site estático): por enquanto a moldura, a primeira tela (ouve pelo microfone, abre uma gravação, toca o exemplo e guarda o registro), "Conferir um nome", "Sapo, rã ou perereca?", o lugar, os Ajustes, "Por perto" inteiro ("Aqui", com o modelo de lugar, "Por país", "Todas", a busca e "Guardar tudo daqui"), a página de cada espécie e, quase tudo só para ver, "Registros", cada registro, o "Álbum" e cada figurinha, e, em Ajustes, "Importar um álbum", que só o app novo tem (`src/backup/`; o banco, o mesmo do atual, se abre só em `src/storage/`), iguais aos do atual e conferidos com `npm run fidelity`; já abre sem internet (service worker em `apps/web/service-worker/`). Comandos e regras em `apps/web/README.md`. Usa os modelos, fotos e cantos de `apps/legacy/`, sem copiar |
| `apps/web/scripts/` | montam o app novo em `_site/`, como site principal, ao lado só das pastas compartilhadas (`assemble-site.ts`), servem no computador o novo ou o atual (`serve-site.ts`) e, depois da troca, comparam o site no ar (`check-live-site.ts`) |
| `apps/web/tests/`, `apps/web/e2e/` | testes do app novo: de unidade e no navegador, inclusive a troca do atual pelo novo, e a volta, sem perder os dados |
| `.github/workflows/publicar.yml` | publica o app atual (`apps/legacy/`) no GitHub Pages |
| `testes/` | `testar_app.mjs` abre o app num navegador; `testar_regras.mjs` testa `decisao.js`; `testar_conexao.mjs` prova que o app volta a gravar se o navegador fechar o banco; `testar_album.mjs`, que um álbum que não pôde ser lido não apaga nem duplica nada; `testar_analise.mjs`, que um aviso atrasado de folha fechada não para a análise de um arquivo; `testar_zip.mjs`, `testar_exportar.mjs` e `testar_exportar_tela.mjs` testam a exportação (o último num navegador, com internet cortada e vindo da 10.1); `testar_exemplo.mjs` confere `exemplos/backup-v1.zip`, que `gerar_exemplo.mjs` cria |
| `apps/fabrica/testes/testar_conferencia.py` | prova que título errado não passa |
| `apps/fabrica/requirements.txt` | os pacotes de Python da fábrica |

## A cara do app

A ideia: a mata de noite, vista com uma lanterna. Ela pediu verde escuro, "mais selva" e minimalista. Ao mexer em qualquer tela, siga isto:

- **Uma cor acende.** O fundo é verde quase preto (`--mata`), o texto é claro (`--luar`) ou musgo, e só o dourado da íris (`--iris`) chama a atenção: o botão principal, o que está tocando, a aba aberta. Verde-claro (`--broto`) quer dizer "muito provável" ou "combina"; vermelho (`--urucum`), perigo ou apagar.
- **O círculo é a luz da lanterna.** Foto de bicho aparece sempre em círculo; nos cartões, com a borda sumindo no escuro. O aro em volta fecha conforme a certeza.
- **Quem falta são só olhos no escuro** (`olhos.js`). A cor muda com o gênero, e a pupila, com o grupo: em pé nas *Phyllomedusidae*, redonda nas *Pipidae*. Cada espécie que entra no álbum acende um par de olhos na primeira tela, até doze.
- **Poucas caixas.** Separe com espaço e com um fio (`--veio`), sem cartões nem sombras. Um botão cheio por tela; os outros só com contorno ou sublinhados.
- **Três cores para os três grupos,** só na página deles: `--sapo` (barro), `--ra` (água) e `--perereca` (folha).
- **Rolagem.** Cada tela rola por dentro. Não use `content-visibility` nem deixe a altura mudar acima do dedo: a página pulava e travava. Para carregar aos poucos, use `quandoChegar`, de `vigia.js`, com a tela certa como raiz.
- **Letra:** Alegreya nos títulos e nos nomes; o nome científico sempre em `<i>`; Alegreya Sans no resto. Nada em maiúsculas.
- No computador, as abas sobem para o alto e a página da espécie fica em duas colunas. Quem pediu menos movimento no aparelho não vê animação. "Luz vermelha", em Ajustes, deixa a tela vermelha para os olhos não perderem o costume do escuro.

## Como o reconhecimento funciona

1. A cada segundo, os últimos 3 s de som (32 kHz, mono) passam por `ouvido.onnx`, que devolve um resumo de 1.280 números. É o BirdNET+ V3.0, modelo aberto (Apache 2.0), cortado antes da última camada.
2. `cabeca.bin` tem as linhas de pesos. Nota = sigmoide(pesos · resumo + viés). Em `especies.json`, `dono` diz de quem é cada linha: 0, 1, 2… é espécie; -1, -2… é ruído (voz, música, chuva, vento, motor, água). Uma espécie pode ter várias linhas: vale a maior nota.
3. **A régua.** As notas do modelo aberto não se comparam entre espécies: numa, 0,05 já é quase certeza; noutra, um grilo tira 0,30. `ajuste`, em `especies.json`, soma um valor ao viés de cada espécie para que 0,20 queira dizer "acima do que o barulho e os outros anuros alcançam". Quem mede é `calibrar.py`.
4. **"Tem anuro?"** é uma linha à parte (`anuro`, em `especies.json`). Abaixo de 0,3, só contam as notas de 0,8 ou mais do modelo aberto e o que foi ensinado neste celular. De 0,5 para cima, o app afirma que tem anuro, mesmo sem saber qual. Há exceções, medidas por `ensinar.py` e guardadas em `portao`, no `extra.json`: 48 espécies que essa pergunta não reconhece (*Frostius pernambucensis* parece um apito) não dependem dela, e 16 que um som comum já enganou (*Boana semilineata*, com um relógio) exigem 0,5.
5. `am` é quantas amostras a espécie teve. Com menos de 10, o app mostra "em teste" (1.372 das 2.027).
6. `catalogo.js` junta três fontes para saber se a espécie é esperada no lugar: `lugar.onnx`, a lista de países e os levantamentos da Mata Atlântica. A menos de 100 km de uma gravação conferida à mão (`lugares`, no `extra.json`), a espécie é esperada de qualquer jeito. `decisao.js` exige nota maior de quem não é esperado ali. Se soar como uma espécie que não vive no lugar, e outra de canto quase igual vive (`apps/legacy/dados/iguais.json`), o app diz a que vive ali, com "talvez", e avisa da outra. Sem lugar escolhido, a nota mínima sobe e só a mais forte de cada momento aparece.
7. **A porcentagem** (`chanceDoCanto`, em `juntar.js`) é a chance de a espécie estar mesmo cantando, medida em gravações de prova: conta a nota, em quantas escutas apareceu, se é esperada no lugar, se está "em teste" e se outra parecida disputa. Vira frase: muito provável (90% ou mais), provável (70), talvez (40), pouco provável. As de uma gravação só param em 65%. Bolinha laranja: incomum no lugar; vermelha: rara, ou fora da área conhecida. Os descontos dessas situações foram escolhidos, não medidos: quase não há gravação de prova assim. Se há anuro mas nenhuma espécie chega ao corte, o app diz que não sabe qual e mostra até 3 candidatas.
8. `extra.json` soma espécies ensinadas aqui (320 já vêm no kit, 99 do Brasil). Se a espécie já existia, o que ela aprendeu se junta ao que o modelo sabia: vale a maior nota. As marcadas com `uma` (156, 40 do Brasil) tiveram uma gravação só, ou duas em que uma não reconhece a outra (aí aprende com a melhor): não deu para testar, a nota para em 0,49 (`tetoUma`, em `decisao.js`, e `UMA`, em `cerebro.py`) e o app nunca passa de "talvez".
   - **Nome trocado:** se `apps/fabrica/dados/onde_canta.csv` diz que uma gravação de site tem o nome trocado ("nome trocado: ..." na observação) e o modelo aberto só viu poucas dessa espécie, ele deve ter aprendido o canto errado. A nota dele para ela para em 0,49 (`teto`, no `extra.json`), e o app só diz "talvez". Por enquanto é o caso de *Adenomera saci*.
9. **Ensinar no celular:** `licoes.js` confere o som (fala? outra espécie? nenhum anuro?), `aprender.js` treina com 3 ou mais gravações diferentes contra `modelo/contraste.bin` e testa cada gravação com um modelo que não a ouviu. Fica no IndexedDB (`licoes` e `ensinadas`), só os números, sem o áudio. Espécie com 10 ou mais amostras no modelo não pode ser mexida por ali. O que já foi ensinado também desconfia: se um som novo soa como uma espécie ensinada aqui, o app pergunta; se a pessoa insistir, a outra reaprende sabendo a diferença, e o app avisa quando não consegue mais separar as duas.
10. **A conta do treino** é a análise discriminante linear com freio, sobre o resumo menos `media` (o "som comum", em `especies.json`) e com comprimento 1. As linhas ensinadas olham esse resumo normalizado; as de `cabeca.bin`, o resumo puro. `aprender.js` (celular) faz a versão simples: o corte deixa passar no máximo 5 contraexemplos e nunca desce abaixo de 60% da nota de uma gravação típica. `ensinar.py` (computador) também leva em conta como a própria espécie varia, desconta o som que se repete em cada gravador e usa um corte para cada tipo de contraexemplo (`corte_seguro`, em `cerebro.py`): som sem anuro, anuro de longe, anuro da região e noite do mesmo ponto.
11. **Gêmeas:** se outra espécie da região canta quase igual, a ensinada ainda pode entrar, mas o app sempre avisa que pode ser a outra.
12. Gravações com semelhança de 0,78 ou mais (cosseno dos resumos normalizados) contam como a mesma noite ou o mesmo vídeo. Se o site diz que são de dias ou lugares diferentes, o limite é 0,95: entre pessoas diferentes, o mais parecido que apareceu foi 0,92.
13. **A foto** (`foto.js`, `olho.js`): a rede TinyViT-11M (Microsoft, MIT), já treinada com milhões de fotos comuns, foi ajustada aqui com 134.682 fotos abertas do iNaturalist de 2.521 espécies (589 do Brasil) e mais 18 grupos que não são anuro adulto (girino, ovos, lagarto, cobra, inseto, planta, objeto...). Primeiro ela procura o bicho: a segunda saída do modelo (`onde`) é um mapa de 7 x 7 de onde vieram os pontos da resposta, e `quadradoDoMapa` faz dele o quadro que o app sugere (a pessoa pode corrigir). Depois olha duas vezes: o quadro inteiro e só o meio dele, de perto (`vistas`, em `olho.json`). Só pela imagem, isso acertou 50,1% das fotos de prova, contra 46,6% olhando uma vez. Olhar também a imagem espelhada (uma vista negativa) dobra o tempo e quase não ajuda. A vantagem das espécies com mais fotos no treino foi tirada (`apps/fabrica/treino/olho/equilibrar.py`): quem diz se uma espécie é comum é o mapa. Depois entra o lugar: cada espécie ganha um peso pelo mapa, pela época e pela situação (`pesoDoLugar`), e a conta é refeita. Se a chance de ser um anuro adulto fica abaixo de `corte` (em `regua.json`), o app diz que não parece um anuro; a pessoa pode insistir. A porcentagem usa uma régua quando se sabe o lugar e outra quando não (`reguaDaFoto`). O que fica guardado no registro é o olhar puro, então mudar o lugar refaz a lista sem olhar de novo.
14. **Foto e canto juntos** (`cruzar` e `confirmarCanto`, em `juntar.js`): o bicho fotografado durante a gravação é um dos que cantavam em 70% das vezes (`juntos`, um número escolhido, não medido). Se os dois apontam a mesma espécie, a porcentagem sobe; se não combinam, o app mostra os dois e avisa.
15. **O álbum** guarda no aparelho quem foi encontrado, quando e onde. Entra sozinho o que o microfone ouviu com 70% ou mais; por foto, ou abaixo disso, a pessoa confirma. Os números de cada figurinha saem dos registros, não de uma conta à parte.
16. **Tipos de canto:** quase tudo que existe gravado é o canto de anúncio. Só entra em outro botão o que o autor da gravação descreveu com clareza (soltura, agonia, alarme, chuva, territorial) e que o desenho do som confirma. No Xeno-canto, "territorial call" é usado para o canto comum: não acredite no rótulo.

O `ouvido.onnx` nunca é treinado aqui: com poucas gravações, só a última camada aprende bem.

## O que já foi medido (dezembro de 2026)

Os números honestos vêm de um treino de prova, feito sem as gravações usadas no teste: sem um quinto das pessoas do iNaturalist e só com parte dos dias do AnuraSet. O modelo que está no app usou tudo.

| Teste do canto | Terceira versão | Quarta e quinta | Nona e décima |
| --- | --- | --- | --- |
| Campo no Brasil (AnuraSet, 225 gravações de 1 minuto, dias que ele não ouviu, mas nos mesmos 4 pontos) | 64 de 204 espécies marcadas (31%), 6 nomes errados | 169 (83%), 15 errados | 179 (88%), 13 errados |
| Outras 200 iguais a essas, que também serviram para escolher os cortes | | | 184 de 229 (80%), 10 errados |
| Brasil, pessoas de fora do treino (iNaturalist, 190) | 114 (60%) | 145 (76%) | 146 (77%) |
| Nordeste, dentro das 190 (30) | 12 | 22, 2 errados | 23, 2 errados |
| Outros países, pessoas de fora (260) | 128 (49%) | 179 (69%) | 182 (70%) |
| Sem lugar escolhido (as mesmas 450) | 145 (32%) | 205 (46%), 33 errados | 210 (47%), 43 errados |
| Campo na Colômbia, onde nada foi treinado (165) | 18 de 69 (26%), 2 errados | 26 (38%), 13 errados, 3 alarmes falsos em 104 | 27 (39%), 16 errados, 5 alarmes |
| 1.265 sons do dia a dia sem anuro (ESC-50), no Recife, em São Paulo e sem lugar | nenhum alarme | nenhum | 1: um pássaro, com o app em São Paulo, virou *Aplastodiscus ehrhardti* |

- **A décima versão** ensinou 16 espécies e deu os mesmos números da nona em todas essas provas. O ganho aparece onde havia gravação nova: 159 gravações de gravadores deixados no Parque Nacional da Serra do Cipó, marcadas por especialistas (Zenodo 23016923), cada uma ouvida por um app treinado sem aquela noite. *Ischnocnema juipoca*, 44 de 44 (a nona, 14); *Leptodactylus camaquara*, 40 de 40 (a nona, 8); *Boana cipoensis*, 45 de 47; *L. cunicularius*, 29 de 29, que a nona já sabia. As outras vieram de 31 gravações de artigos, quase todas de Madagascar.
- **Quanto vale cada palavra** no campo brasileiro (425 gravações): "muito provável" acertou 253 de 257; "provável", 247 de 258; "talvez", 76 de 83. Na Colômbia, "talvez" errou mais da metade das vezes. Na Austrália (359 gravações de Townsville, Zenodo 13661653, nunca usadas no treino), ouviu 473 de 856 (55%), e "muito provável" acertou 80%: longe do Brasil, leve ao pé da letra.
- **As porcentagens do canto,** conferidas com o código do próprio app em gravações de prova: "muito provável" acertou 96% (dizia 95%), "provável", 85% (dizia 82%), "talvez", 70% (dizia 62%).
- **Foto**, em 8.202 fotos de prova de pessoas que o treino nunca viu, com o caminho inteiro do app (achar o bicho, enquadrar, olhar): a primeira resposta estava certa em 50% só com a imagem e em 72% contando com o lugar; entre as três primeiras, em 86%; o gênero, em 88%. No Brasil: 56%, 75%, 88% e 91%. Nas mesmas fotos, a nona versão acertava 69% no mundo, porque não conhecia 186 das espécies, e 73% no Brasil. Do que não é anuro adulto, 2,6% passou por anuro; dos anuros, 1,4% foram recusados. No Brasil, a primeira resposta acerta 84% nas espécies com 80 fotos de treino ou mais, 77% nas que têm de 30 a 79, 59% nas de 10 a 29 e 31% nas de menos de 10: é onde faltam fotos que ele mais erra. No arquivo do app, as convoluções ficam em 16 bits: em 8, a resposta mudava em 8% das fotos e errava 1 ponto a mais. Misturar os pesos novos com os da versão anterior não ajudou.
- **Foto e canto juntos,** casando fotos e gravações de prova da mesma espécie: a foto sozinha acertou 79%; com o canto, 91%. As porcentagens continuaram certas depois de juntar.

O que cada leva de gravações ensinou, e que vale para as próximas:

- **O som mais forte muitas vezes é de outra espécie** (6 das 15 primeiras do Xeno-canto). O corte automático ensinaria o canto errado: daí `onde_canta.csv`. O título só vale para os segundos anotados.
- **Fitas de museu acabam com a voz do pesquisador,** e a voz é o som mais forte da fita (M. S. Hoogmoed, em holandês, no Suriname): daí `apps/fabrica/treino/fala.json`.
- **O mesmo som costuma estar em dois sites.** Uma cópia não confirma a outra (`COPIA`, em `conferir.py`).
- **Nome trocado existe até em gravação revisada:** as de *Adenomera saci* de Brasília são de *Leptodactylus mystacinus*, e a XC1156590, de *L. vastus*. E nome antigo também: *Vitreorana uranoscopa* hoje é *V. parvula* (Zootaxa 5415: 351-391; `JUNTAR`, em `montar_fichas.py`).
- **Uma gravação sozinha contra muitas pode estar certa.** A única de *Boana cipoensis* feita de perto, por um especialista, foi recusada porque as outras 46 vinham de gravadores deixados longe. Olhe o desenho antes de aceitar a recusa: quem usa o app grava de perto.
- **Irmãs que só o relógio separa:** as notas de *Scinax x-signatus* duram de 0,12 a 0,17 s; as de *S. fuscovarius*, de 0,20 a 0,25 s. O canto de *Itapotihyla langsdorffii* são 3 a 18 estalos, um a cada 0,13 a 0,17 s.
- **Quem calava *Frostius pernambucensis* era a pergunta "tem anuro?"**, e quem calava *Gastrotheca pulchra* em Murici era o mapa: daí `portao` e `lugares`.
- *Pristimantis ramagii* não foi ensinada: os cantos das gravações que há não batem entre si.
- **Quanto vale uma gravação só:** entre as espécies que o modelo aberto conhecia mal, aprendendo com uma noite o app reconhece 46% das gravações de outras pessoas; com duas, 68%. Por isso duas já ensinam (se uma reconhecer a outra) e uma só vale "talvez".
- **O limite é a falta de gravação aberta:** a maioria das espécies fracas tem menos de 2 noites ou pessoas aprovadas.

**A base:** 5.777 gravações de 1.168 espécies (iNaturalist, Xeno-canto e artigos científicos), com o veredito de cada uma em `conferencia.csv`, e 1.612 minutos do AnuraSet. Mais 955 de aves, grilos, cigarras e mamíferos, para o app aprender o que não é anuro. **Os cantos que tocam no app:** 1.562 trechos de 1.362 espécies; os do Brasil foram olhados um a um no desenho do som.

O que foi tentado e não ajudou, com números, para não repetir:

- dar menos peso às direções em que o canto muda quando vem de longe (o acerto médio caiu de 85,7% para 84,9%); tirar o barulho e ouvir uma segunda vez (só aumentar a sensibilidade dá quase o mesmo, e a bateria gasta o dobro); baixar o corte de todas (de 1 a 4 acertos a mais, de 1 a 7 enganos a mais). Quem precisa ouvir mais longe tem a sensibilidade "Alta";
- pôr aves e insetos soltos como exemplo de "não" no "tem anuro?"; dar o mesmo peso a cada espécie nele; aceitar metade das gravações como regra única; dar como esperada uma espécie só porque há gravação dela por perto (por isso `lugares` só tem as conferidas à mão); exigir 0,5 no "tem anuro?" de todas as ensinadas; refazer a régua com a base maior; afrouxar o corte para anuros de longe.
- Contraexemplos: ensinando uma espécie só contra barulhos, ela era confundida com 6% a 100% dos outros anuros; com cantos de outros anuros no meio, com 0% a 2%. Nunca tire os `sapos` de `apps/fabrica/treino/fundo.npz`.
- Falta medir com gravações novas de Pernambuco, feitas num celular de verdade.

## Etapas do projeto

1. **Rodar no computador.** `bash iniciar.sh`. Testar com "Ouvir um exemplo" (tem uma *Boana boans*) e tocando cantos do iNaturalist perto do microfone.
2. **Atualizar no celular.** Está no ar, pelo GitHub Pages. Depois de mudar algo: rode os testes, mude o `CACHE` em `sw.js` e a `VERSAO` em `app.js`, faça o commit e `git push`. O `publicar.yml` põe no ar a pasta `apps/legacy/`, em `/coaxo/`; o app novo não é publicado. No celular, ela abre o app com internet, fecha e abre de novo; a versão aparece no fim dos Ajustes.
   - Limite do Pages: 100 GB por mês; cada pessoa nova baixa uns 60 MB, mais 12 MB na primeira foto; os cantos e as fotos descem só quando alguém abre. Numa versão nova, `sw.js` reaproveita o que é pesado e não mudou.
3. **Aumentar a base e treinar o que está fraco.** A primeira rodada já foi feita (dezembro de 2026): gravações abertas do iNaturalist das 734 espécies fracas do mundo que têm alguma (até 60 de cada) e de 146 já bem conhecidas que vivem no Brasil (até 25 de cada), mais o AnuraSet inteiro. O que ela ensinou já está em `apps/legacy/modelo/extra.json`. Para continuar:
   - **Traga a base pronta antes de treinar.** Ela vem à parte, em `coaxo-base.zip`: descompacte em `apps/fabrica/dados/`, e aparece `apps/fabrica/dados/base_anuros/`. São os cantos já resumidos em números, com autor, licença e link de cada um, sem os áudios. Sem ela, `ensinar.py` refaz a espécie só com as gravações novas e joga fora o que as antigas ensinaram.
   - Criar `.venv`, `pip install -r apps/fabrica/requirements.txt`, ela instala o ffmpeg (`sudo apt install ffmpeg`).
   - **Gravações do Xeno-canto:** quem baixa é ela, no navegador. O site pede que robôs de IA não baixem nada de lá, e você é um: não abra nem baixe nada do xeno-canto.org, nem rode `--com-xeno-canto`. Os arquivos vão em `apps/fabrica/dados/minhas_gravacoes/` sem mudar de nome; a espécie, o autor, a licença e as outras espécies que cantam ao fundo saem de `apps/fabrica/dados/xeno_canto.csv`. Tudo o que ajudava já veio de lá (ela baixou 629). O que falta se pede por escrito, e o pedido pronto está em `apps/fabrica/dados/cantos_para_baixar.md`.
   - **Antes de treinar com uma gravação dessas, olhe o espectrograma e ache a espécie do título.** O som mais forte muitas vezes é de outra. Compare com o que está publicado sobre o canto e com as gravações já confirmadas, e anote em `apps/fabrica/dados/onde_canta.csv` a duração do arquivo e os segundos em que começa cada trecho de 3 s com a espécie cantando (separados por `;`, sem um passar por cima do outro). Se não der para ter certeza, deixe os segundos vazios e escreva o motivo: ela fica de fora; se o som for claramente de outra espécie, comece o motivo com "nome trocado:". Vale também para um coro do iNaturalist: o mesmo áudio vira uma observação para cada espécie, a base guarda a primeira, e as outras só ensinam com os trechos anotados (o `id` é o número da observação). Sem essa anotação, gravação com outra espécie ao fundo é duvidosa e não ensina. A coluna `ao_fundo` de `gravacoes.csv` diz quem mais canta em cada uma, e `ensinar.py` não usa a gravação como contraexemplo dessas. Depois: `python3 apps/fabrica/dados/montar_base_anuros.py --sem-sites --minhas apps/fabrica/dados/minhas_gravacoes`, `conferir.py` e `ensinar.py`.
   - `python3 apps/fabrica/dados/montar_base_anuros.py --contato EMAIL_DELA --todas --fracas` procura gravações novas do Brasil no iNaturalist e baixa só o que a base não tem. Com `--pais TODOS`, do mundo. Rode primeiro com `--so-catalogo` e diga a ela quantas são, quanto espaço e quanto tempo.
   - Numa conversa do Claude na nuvem, em vez do WSL, estes sites só abrem se ela liberar em Configurações, Capacidades: `api.gbif.org`, `static.inaturalist.org` e `zenodo.org`. O Instituto Humboldt, da Colômbia, tem 529 gravações de anuros com licença CC BY-NC-SA, umas 250 de espécies que o app não conhece ou conhece mal. A lista e os endereços estão no visor deles (colecciones.humboldt.org.co/visor-csa), mas em 28/12/2026 os arquivos de som estavam fora do ar no servidor (erro 404): vale tentar de novo, com calma, um por vez. O `images.ala.org.au`, da Austrália, proíbe robôs de IA no `robots.txt`, e você é um: não baixe nada de lá. O arquivo de Berlim mudou para `suche.tierstimmenarchiv.de` e tem só 82, de espécies que o app já conhece bem.
   - `python3 apps/fabrica/treino/conferir.py` dá o veredito de cada gravação. Mostre a ela as duvidosas mais importantes, com o link, para ela ouvir. A resposta dela vai na coluna `sua_decisao` de `apps/fabrica/dados/base_anuros/conferencia.csv`.
   - **A melhor fonte que falta para o Brasil é a Fonoteca Neotropical Jacques Vielliard, da Unicamp** (o catálogo está no GBIF; o áudio se pede pelo formulário em ib.unicamp.br/museu_zoologia/form_fnjv_file_request). O pedido pronto, com 200 gravações de 100 espécies, está em `apps/fabrica/dados/cantos_para_baixar.md`. É também a única com cantos de soltura, agonia e territorial de espécies brasileiras já classificados.
   - A Sapoteca, do INPA e do PPBio (Amazônia), a coleção de Célio Haddad, na Unesp de Rio Claro (mais de 300 horas), e a Fonoteca Zoológica de Madri se pedem por e-mail; os textos também estão lá.
   - `python3 apps/fabrica/treino/ensinar.py` ensina e testa. Mostre a tabela em palavras simples, com o que entrou, o que não entrou e por quê.
   - `python3 apps/fabrica/treino/avaliar.py` mede o conjunto. As gravações dos sites podem ter sido usadas no treino do modelo aberto, então o resultado sai otimista.
4. **Melhorar a identificação por foto.** `apps/fabrica/treino/olho/LEIA.txt` diz a ordem dos programas. Sem placa de vídeo, uma volta de treino leva mais de uma hora num computador comum; `treinar.py` guarda o ponto e continua se o computador desligar. Espécie com poucas fotos abertas erra mais; as fotos que ela tirar podem entrar com autorização dela.
5. **Ensinar o que quase não tem áudio.** Dos 40 anuros do Parque Dois Irmãos (Recife), 4 o app não conhece pelo canto: *Sphaenorhynchus prasinus*, *Chiasmocleis alagoana*, *Ololygon melanodactyla* e *Agalychnis granulosa*. A *Boana atlantica* e a *Lithobates palmipes* entraram com uma gravação só de cada. O laboratório LIAR, da UFRPE, gravou 23 espécies no parque. O Laboratório de Herpetologia da UFPE, de Pedro Ivo Simões, gravou 32 machos de *Scinax pachycrus* em brejos de altitude de Pernambuco e Alagoas entre 2020 e 2022 (TCC de Maria Eduarda Carvalho da Silva, attena.ufpe.br, 123456789/52678); a espécie ainda não está no app. O grupo de Geraldo Moura, da UFRPE, analisou em Caetés, Pernambuco, gravações de 69 machos de *S. pachycrus*, 69 de *S. x-signatus* e 43 de *Physalaemus cicada* (PLOS ONE, 2025, e0318517), e os áudios não estão na internet. A Fonoteca da Unicamp é outra fonte. As gravações se pedem a eles, e quem escreve é ela. Gravações próprias ou de laboratório vão em `apps/fabrica/dados/minhas_gravacoes/Nome_da_especie/arquivo.wav` e entram com `--minhas apps/fabrica/dados/minhas_gravacoes`. Com uma gravação de fonte segura a espécie já entra, mas só como "talvez"; com 2 noites ou pessoas diferentes dá para testar; com 10, ela sai de "em teste".
6. **Áudios de vídeos, grupos e amigos.** Vão em `apps/fabrica/dados/para_conferir/nome_que_disseram/arquivo.mp3` e entram com `--conferir apps/fabrica/dados/para_conferir`. Pode ser nome popular ("sapo_cururu"). O título não vale como prova: só ensina o que a conferência aprovar **e** que tenha autorização do autor ou licença aberta, anotada em `apps/fabrica/dados/para_conferir/autorizacoes.txt` (uma linha por som: `arquivo.mp3; autor; como autorizou`). Sem essa linha, o som é conferido, mas não entra no treino.
7. **Juntar o que foi ensinado no celular.** O app baixa um arquivo em Ajustes, "O que eu ensinei". O dela vai em `apps/fabrica/dados/aprendido/`; o de outras pessoas, em `apps/fabrica/dados/para_conferir/` (vale como título de vídeo: só entra se a conferência aprovar ou se ela confirmar). Depois, `python3 apps/fabrica/treino/ensinar.py`.
8. **Ajustar os cortes** em `decisao.js` com o que aparecer nas etapas 3 a 7.
9. **Play Store**, se ela quiser: empacotar o site como app (Bubblewrap ou Capacitor). A conta de desenvolvedor é paga: confira o preço na hora.

## Cuidados

- **YouTube:** não use programas de baixar vídeo nem robôs: os termos do site proíbem. Treinar com um vídeo também depende do dono do canal, mesmo em app de graça: a opção "Treinamento de terceiros" vem desligada (support.google.com/youtube/answer/15509945), e não ter fins lucrativos não dispensa a autorização (support.google.com/youtube/answer/2797449). Caminhos certos: "Conferir um nome" no app, com o vídeo tocando; "Ensinar um canto" com vídeos de licença Creative Commons (há um filtro na busca do YouTube; dê o crédito e veja se quem postou é quem gravou) ou com autorização do dono; ou pedir a ele o áudio original e pôr em `apps/fabrica/dados/para_conferir/`. Guarde o "sim" por escrito e o nome para os créditos.
- **Título não é prova.** Nunca ponha direto em `minhas_gravacoes/` um áudio que só o título identifica. Se a conferência disser que é duvidosa, quem decide é ela, de ouvido.
- Antes de dizer que uma mudança no app funcionou, abra o app ou rode `testes/testar_app.mjs` (precisa de `npm i playwright && npx playwright install chromium`). Se mexer em `conferir.py`, rode `apps/fabrica/testes/testar_conferencia.py`.
- Ouvir e reconhecer não podem depender da internet. Só as fotos maiores, os "outros exemplos" e a camada do GBIF vêm dela. Não coloque bibliotecas por CDN.
- Se trocar `ouvido.onnx`, `lugar.onnx` ou `cabeca.bin`, mude `versao` em `especies.json`; se trocar `olho.onnx`, mude `versao` em `olho.json`. Nos dois casos, e quando mudar qualquer canto ou foto, mude também o nome do `CACHE` em `sw.js`; sem isso o celular continua com o arquivo velho.
- Para olhar as telas sem ligar o celular, `testes/testar_app.mjs` guarda uma imagem de cada uma em `testes/telas/`. O que não cabe na primeira tela (abrir uma gravação, conferir um nome, ensinar, exemplo) fica no botão "Mais".
- **Para trazer a versão nova ao computador dela:** `git pull`, na pasta do projeto. O git não leva o que ele ignora: se sobrou algo em `dados/` ou `treino/` na raiz (a base, as gravações dela), passe para o mesmo nome dentro de `apps/fabrica/` antes de treinar, sem passar por cima de nada. Os programas param e avisam enquanto isso não for feito. Se ela só tiver a pasta do zip, sem ligação com o GitHub, clone de novo e traga para lá `apps/fabrica/dados/base_anuros/`, `apps/fabrica/dados/minhas_gravacoes/` e `apps/fabrica/dados/aprendido/`.
- Arquivo novo em `apps/legacy/` que precise abrir sem internet entra na lista `BASICO` de `sw.js`.
- Os registros, as fotos dela e o álbum ficam só no aparelho (IndexedDB, `gravacoes.js`). Se mudar o formato, some um passo em `onupgradeneeded`: nunca apague o que já está guardado.
- As fotos podem ter gente ou casa ao fundo: nada sai do aparelho, e o app não pode passar a mandar.
- Mantenha o crédito e a licença ao lado de cada foto e de cada canto. Só use fotos com licença aberta (as de `LICENCAS`, em `fotos.js`).
- A AmphibiaWeb e a maioria das fotos só permitem uso não comercial. Como o app é de graça, tudo bem; se alguém quiser vender ou pôr anúncio, precisa trocar as fontes. Veja `apps/legacy/dados/LEIA.txt`. Obras "sem derivados" (ND) não entram no treino.
- Não use o nome ou a marca BirdNET como nome do app.
- Não publique `apps/fabrica/dados/base_anuros/`: a maioria das gravações é de uso não comercial. `CREDITOS.txt`, que o script cria, lista os autores.
- O resultado é um palpite, não uma identificação confirmada. Não prometa o contrário nos textos do app.
- Não divulgue o ponto exato de espécies ameaçadas. `ensinar.py` já arredonda os lugares para uns 10 km.
