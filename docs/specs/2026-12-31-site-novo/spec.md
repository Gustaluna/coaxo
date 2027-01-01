# Site novo em Next.js (`apps/web`), que vai ocupar `/coaxo/`

Situação: validada (revisão 2); a revisão 3 registra ordens de Arthur do mesmo dia
Validada por: Arthur em 31/12/2026

Segue [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md) e continua o [item 1 do backlog](../../BACKLOG.md#1-migração-lado-a-lado-prioridade-máxima). Descreve o estado de `por-ordem-na-casa` no commit `962d054`, que já tem a E1 (PR #8) e a versão 10.2 (PR #9).

**O que mudou de plano.** Palavras de Arthur, em 31/12/2026: "tudo q for relacionado ao novo site deve estar enfileirado no por ordem na casa, eu so vou mergear quando tivermos todas as funcionalidade do legado no novo e ele nao vai ficar em /novo, vai ficar na raiz como site principal, mas nao agora, no momento tudo precisa ser desenvolvido localmente, feito o qa local, depois fazemos o deploy".

| | Revisão 1 | Revisões 2 e 3 (esta) |
| --- | --- | --- |
| Endereço do app novo | `/coaxo/novo/`, ao lado do atual | `/coaxo/`, no lugar do atual |
| Quando publica | a cada entrega | uma vez só, com tudo pronto (E13) |
| Onde as entregas se juntam | `main` | `por-ordem-na-casa` |
| Onde se testa | no site no ar e no computador | no computador e, em celulares de verdade, num endereço de teste à parte |

**Spec irmã:** [Exportar o álbum](https://github.com/Gustaluna/coaxo/blob/main/docs/specs/2026-12-31-exportar-album/spec.md), já publicada na versão 10.2. Ela define o formato do arquivo exportado.

**Numeração:** SN são decisões desta spec; EA-D, da spec irmã; PA, pontos que estavam em aberto. "F1 a F20" são os itens do inventário; as etapas F1 a F4 do backlog vêm sempre com "do backlog".

**O que esta spec libera:** a E1c e, pela autorização única de Arthur (SN-10), as entregas E2 a E12 e a ET, cada uma com spec própria que siga esta. A E13 tem spec e validação à parte.

## Modo autônomo e fidelidade ao site atual

Arthur, em 31/12/2026: "n quero a parada no meio, vou assumir esse risco priorizando a autonomia, mas vamos focar em migrar mantendo design e comportamento exatamente como no legado". À pergunta "Aprova de uma vez as specs curtas da E2 a E12 e da ET, para eu nao parar em cada uma?", respondeu: "Sim, e gere o HTML para eu ler depois".

### Como o trabalho corre

- **Sem parada no meio.** Arthur testa uma vez, no fim, no computador e nos dois celulares.
- **Cada entrega tem `spec.md` e `spec.html`.** Nada espera a leitura de Arthur.
- **A autorização vale com duas condições:** seguir esta spec e fazer igual ao site atual. O que sair disso não está autorizado.
- **Dúvida de design, texto ou comportamento:** abrir `apps/legacy/`, fazer igual e anotar em [`revisao-final.md`](revisao-final.md). Ninguém melhora, simplifica nem corrige por conta própria.
- **Defeito do site atual:** copiar e anotar. Se puder perder ou expor dados, parar.

**Exceção ao [`PROCESSO.md`](../../PROCESSO.md), só para esta migração:** a validação humana das specs de E2 a E12 e da ET já foi dada em conjunto, e o QA por entrega é feito por um agente que não a implementou. O QA humano é um só, no fim. Os 2 OKs e o limite de 5 tentativas continuam.

**O que ainda para o trabalho e vai a Arthur:**

1. risco de perder ou expor dados da pessoa;
2. conta, gasto ou publicação;
3. apagar algo que já existe (não vale para os botões de apagar que o site atual já tem, nem para o que esta spec manda tirar);
4. algo impossível de manter igual, fora da lista abaixo;
5. 5 tentativas sem os 2 OKs;
6. informação sobre os bichos: quem decide é a pesquisadora.

**Risco assumido por Arthur:** um defeito que só aparece em celular, ou uma diferença que os testes não veem, pode ser descoberto só no fim, com outras entregas já feitas em cima.

### O que é "igual"

Mesmo desenho, textos, ordem, animações, sons, avisos, tempos de espera escritos no código, dados gravados e resposta a cada toque, em todos os tamanhos de tela. O modelo é a versão que está em `apps/legacy/`. O código por dentro é novo e segue o `ESTILO.md`.

O que a revisão 2 mudaria sem querer, e como fica:

| A revisão 2 previa | O site atual | Agora |
| --- | --- | --- |
| Páginas com endereço próprio (`/coaxo/especie/?sci=...`) | Uma página só: o endereço é sempre `/coaxo/`, e recarregar volta à primeira tela | Uma rota só, `/coaxo/`. As telas trocam pelo histórico, como em `app.js` |
| Abas só do que já existe; botões do alto só na E3 | Quatro abas, lugar e Ajustes sempre à vista | A E2 faz a moldura inteira. O que falta abre um aviso provisório, que não pode sobrar na E13 |
| Primeira tela só na E8 | O caminho para "Sapo, rã ou perereca?" está nela | A E2 já traz o desenho da primeira tela; a escuta entra na E8 |
| "Voltar" fecha a folha antes de sair da tela | O "voltar" fecha a folha **e** volta a tela, na mesma vez (`popstate`, em `app.js`) | Igual ao atual |
| Página 404 com a cara do Coaxo | Não tem: aparece a do GitHub | A E13 tira o `404.html` do pacote. A E1c fica como está |
| Título e descrição próprios da construção | `<title>` e etiquetas de `index.html` | A E2 copia todas as etiquetas do `<head>`, inclusive o `viewport` |

### O que não dá para manter igual

| Diferença | Por quê |
| --- | --- |
| Número e data da versão, em Ajustes e dentro do arquivo exportado | Precisa ser um número novo; é como se sabe qual app está aberto |
| "Importar um álbum", em Ajustes | O site atual não importa. Arthur pediu (SN-5). Usa os mesmos botões e folhas que já existem |
| Tempo exato de abertura e a ordem em que fotos e listas terminam de carregar | O código é montado de outro jeito. Não pode ficar visivelmente mais lento |
| A primeira abertura depois da troca | É uma atualização: acontece uma vez por aparelho |

Por dentro também mudam os nomes dos arquivos de código e dos caches, e o app novo deixa de apagar caches de outros apps (R8). Nada disso aparece na tela. Qualquer outra diferença impossível de evitar para o trabalho (item 4 acima).

### Como os revisores conferem

**1. Comparação automática, `npm run fidelity`** (criada na E2, em `apps/web/e2e/fidelity/`; cada entrega acrescenta as suas telas). Abre o atual (`--site legacy`, porta 4174) e o novo (porta 4173) no mesmo navegador, faz os mesmos toques e compara:

| O quê | Passa se |
| --- | --- |
| Captura de tela | nenhum pixel com diferença maior que 8, de 255, em qualquer cor |
| Texto da tela (`innerText`) | idêntico |
| Leitura para leitor de tela (`ariaSnapshot`) | idêntica |
| Animações (`getAnimations()`: propriedades, duração, atraso e repetição) | iguais, com o movimento ligado |
| Banco, `localStorage` e arquivos baixados depois da ação | iguais, fora horários, números automáticos e versão. Os arquivos baixados entram na comparação na E10, a primeira entrega que baixa um |
| Endereço, "voltar", rolagem ao voltar e recarregar | iguais |

- **Condições fixas nos dois:** relógio parado, sorteio (`Math.random`) com a mesma semente, português, fuso de Recife, internet trocada por respostas de mentira, mesmos dados no banco e "menos movimento" nas capturas.
- **Tamanhos:** 390×844, 1280×800 e, por entrega, ao menos uma tela em 320×568, 700×900 e 844×390, porque o `estilo.css` muda em 620 e 900 px de largura e em 620 e 480 px de altura. Também com "Luz vermelha".
- **Estados, não só telas:** vazio, carregando, com dados, erro, sem internet, folha aberta, botão com foco e com o mouse em cima.
- **De onde vem o 8:** em 31/12/2026, o site atual foi comparado com ele mesmo, em duas aberturas, em 9 telas e 2 tamanhos, no Chrome de um Mac. Em 16 das 18 capturas, nenhum pixel mudou; na página da espécie, a diferença foi de até 8. Os textos foram iguais em todas.
- **Não se aumenta a tolerância nem se esconde um pedaço da tela para passar.** O que se mexe sozinho (espectrograma ao vivo, câmera) é comparado com um som e uma imagem fixos; se ainda assim não der, a spec da entrega diz o pedaço, e o revisor olha.

**2. O roteiro do site atual.** `testes/testar_app.mjs` é a prova de comportamento. Cada entrega roda no app novo os trechos que lhe cabem; depois da E12, ele roda inteiro no app novo, mudando só o endereço. Para isso, o app novo mantém os `id`, `data-*` e nomes de classe que o roteiro usa, como marcas. São tratados como formato que já existe, que o `ESTILO.md` manda manter; as classes de estilo continuam em CSS Modules, com nome em inglês.

**3. Olho.** O comando grava cada par lado a lado, com a diferença pintada, em `apps/web/test-results/fidelity/`. O revisor de funcionalidade abre todos os pares da entrega, usa as duas versões e percorre o arquivo do legado linha por linha, procurando estado que o teste não cobriu. O OK dele lista telas, estados e tamanhos conferidos.

**4. Regras de decisão:** as mesmas entradas nas versões antiga e nova, com a mesma saída (veja "Modelos e arquivos grandes").

## Objetivo

Fazer o app novo por inteiro sem que nada mude para quem usa o Coaxo. Quando ele fizer tudo o que o atual faz, ocupar o endereço `https://gustaluna.github.io/coaxo/` de uma vez, sem que ninguém perca álbum, registros, preferências ou o ícone instalado.

## Fora do escopo

- Publicar o app novo no endereço do Coaxo antes da E13. O endereço de teste é só para o QA e não é publicação.
- Mudar `apps/legacy/` por causa do app novo. Ele só recebe o que vier da `main`. Única exceção possível: a versão de volta, preparada na E13 e publicada só se a troca for desfeita.
- Os detalhes finais da troca: a E13 terá spec própria. Aqui ficam as regras que as outras entregas precisam respeitar para ela dar certo.
- Melhorar, simplificar ou corrigir design, textos ou comportamento do site atual.
- Mudar de hospedagem, de endereço ou de domínio.
- CI completo (F3 do backlog).
- Retreinar ou converter modelos; mudar textos sobre os bichos.

## Comportamento esperado

**Para quem usa o Coaxo:** nada muda até a E13. Na E13, a pessoa abre o mesmo endereço ou o mesmo ícone e encontra o app novo, com tudo o que tinha.

**Para quem desenvolve e faz o QA:** o app novo abre no computador em `http://127.0.0.1:4173/coaxo/`. Ao fim da E1c, é uma página simples:

| Elemento | Conteúdo |
| --- | --- |
| Marca | "Coaxo" |
| Título | "O novo Coaxo está em construção" |
| Texto | "Aqui vai entrar, aos poucos, tudo o que o Coaxo já faz." |
| Rodapé | "Versão de construção: `<7 primeiros caracteres do commit>`" (no computador, "local") |

Saem o botão "Abrir o Coaxo", que apontaria para a própria página, e o aviso sobre o app atual. A E2 troca essa página pela moldura.

### Casos de erro

| Caso | O que acontece |
| --- | --- |
| `por-ordem-na-casa` é juntado na `main` antes da hora | Depois da E1c, sai o site atual, igual, a partir de `apps/legacy/`; o app novo não aparece. Antes da E1c, `/coaxo/novo/` iria ao ar |
| Uma página do app novo tem o nome de uma pasta compartilhada (`fotos`, `dados`...) | A montagem falha e diz qual |
| Endereço que não existe | No computador, a 404 do app novo. No ar, a página padrão do GitHub, como hoje: a E13 tira o `404.html` |
| A montagem falha na E13 | Nada é publicado. O site atual continua no ar |

## O que foi conferido antes de escrever

Protótipo descartável, fora do repositório, com Next.js 16.5.3 e o Chrome, num servidor local que imita o GitHub Pages.

### Nesta revisão: a troca na raiz

O servidor entregou o site atual (10.2, da `main`), depois o protótipo no mesmo endereço, e depois o atual de novo.

| Pergunta | Resultado |
| --- | --- |
| O app novo exporta e roda em `/coaxo/`? | Sim. No modo de desenvolvimento, as pastas do legado também abrem, e `app.js` do legado dá 404, como deve |
| Quem já usava o atual vê o novo logo? | Sim, na primeira abertura com internet: o service worker antigo busca a página na rede primeiro |
| Os dados continuam lá, sem importar? | Sim. O novo leu a ficha do banco `coaxo` (versão 3) e o `coaxo-lugar` gravados com o atual |
| O service worker novo, no mesmo `/coaxo/sw.js`, assume? | Sim. Copiou os 4 arquivos pesados que o antigo tinha e não baixou nenhum de novo; apagou `coaxo-10-2`; manteve `coaxo-fotos` e `outro-app` |
| Abre sem internet depois? | Sim, a página e os arquivos pesados copiados |
| Dá para voltar ao atual? | Sim. Ele abriu com a ficha e a preferência. Mas apagou os caches do novo e o `outro-app` (R8), e baixou arquivos pesados de novo |

**Não foi testado:** iPhone, Safari, Firefox, ícone instalado, uma aba antiga aberta durante a troca, pouco espaço no aparelho e os modelos grandes já guardados (só havia 4 arquivos pesados no cache). Ficam para o QA da E6 e da E13, no computador, e para o teste final, em iPhone e Android de verdade.

### Da revisão 1, ainda vale

| Pergunta | Resultado |
| --- | --- |
| TypeScript 7.1.2 funciona com o Next.js 16.5.3? | Sim |
| O que acontece se alguém abrir o banco `coaxo` sem dizer a versão, num aparelho limpo? | O site atual quebra: o banco nasce vazio na versão 1 |
| E se o novo subir o banco para a versão 4? | O site atual quebra (`VersionError`). Impediria desfazer a troca |
| O modelo roda num Web Worker do Next.js sem cópia? | Sim, com `lugar.onnx` e `ort.wasm` vindos de `/coaxo/` |
| Importar `onnxruntime-web` do npm duplica algo? | Sim: 14,8 MB de `.wasm`. Carregar o `ort.mjs` que já está em `vendor/ort/` resolve |

## Inventário do site atual

O que o app novo precisa fazer antes da troca. Caminhos em `apps/legacy/`; os números são linhas.

| Nº | Funcionalidade | Arquivos | Usa |
| --- | --- | --- | --- |
| F1 | Moldura: abas, histórico e botão "voltar", rolagem por tela, folha (`dialog`), recados | `index.html`, `estilo.css`, `app.js:95-132`, `vigia.js` | — |
| F2 | Primeira tela: a mata, a perereca, os olhos que acendem com o álbum | `mata.js`, `olhos.js`, `app.js:164` | álbum |
| F3 | Lugar: GPS, busca de cidade, usar sem lugar | `lugar.js`, `app.js:386-401`, `catalogo.js` (`ondeFica`), `dados/cidades.json`, `mapa.json`, `mundo.json` | `localStorage` |
| F4 | Ajustes: sensibilidade, espécies em teste, luz vermelha, explicações, contagem, créditos, versão | `app.js:402-440`, `modelo/CREDITOS-cantos.txt` | `localStorage` |
| F5 | Ouvir pelo microfone: espectrograma, relógio, tela acesa, achados ao vivo, avisos de barulho | `som.js`, `captura.worklet.js`, `espectrograma.js`, `ouvido.js`, `decisao.js`, `app.js:182-258` | modelos do canto, banco |
| F6 | Abrir uma gravação e ouvir o exemplo | `app.js:259`, `som.js`, `modelo/exemplo.mp3` | modelos do canto, banco |
| F7 | Conferir um nome | `app.js:281-309`, `decisao.js` (`conferirNome`) | modelos do canto |
| F8 | Ensinar um canto, "O que eu ensinei", passar o arquivo adiante | `ensino.js`, `licoes.js`, `aprender.js`, `ouvido.js`, `modelo/contraste.*` | modelos do canto, banco |
| F9 | Foto: câmera, galeria, enquadrar, identificar; foto durante a escuta | `foto.js`, `olho.js`, `app.js:233-242`, `modelo/olho.*` | modelo da foto, banco |
| F10 | Certeza: porcentagem, frase, raridade, cruzar foto e canto | `juntar.js`, `decisao.js`, `dados/regua.json` | — |
| F11 | Por perto: lugar e época, por país, todas, busca e filtros | `perto.js`, `catalogo.js`, `app.js:317-352` | `lugar.onnx`, álbum |
| F12 | Guardar fotos e cantos da região para usar sem internet | `perto.js:32-35`, `cantos.js`, `fotos.js`, `foto.js:44` | caches |
| F13 | Página da espécie: fotos, cantos, mapa, tamanho em 3D, macho e fêmea, fontes | `pagina.js`, `mapa.js`, `fotos.js`, `cantos.js`, `catalogo.js`, `bicho3d.js` | iNaturalist e GBIF pela internet |
| F14 | Cantos por tipo, sonograma e explicação dos tipos | `cantos.js`, `dados/cantos.json`, `tipos.json`, `cantos/` | — |
| F15 | "Sapo, rã ou perereca?" | `grupos.js`, `figuras.js`, `bicho3d.js`, `bichos3d/`, `dados/grupos.json` | WebGL |
| F16 | Álbum: figurinhas, fases, família, figurinha com horas, meses, mapa e troca de foto | `album.js`, `olhos.js`, `mapa.js` | banco, `localStorage` |
| F17 | Registros: lista, detalhe, tocar, comparar cantos, juntar foto, apagar, baixar | `registro.js`, `gravacoes.js` | banco |
| F18 | Guardar tudo no aparelho | `gravacoes.js` | IndexedDB `coaxo`, versão 3 |
| F19 | Abrir sem internet, atualizar e reaproveitar o que é pesado | `sw.js` | caches `coaxo-<versão>` (no ar, `coaxo-10-3`) e `coaxo-fotos` |
| F20 | Instalar no celular | `manifest.webmanifest`, `icones/`, `app.js` (`beforeinstallprompt`) | — |

A versão 10.2, no ar desde 31/12/2026, tem "Exportar meu álbum", em Ajustes e no fim do Álbum, sempre com tudo. O app novo também precisa exportar antes da troca (E10), no mesmo formato e nos dois lugares. O site atual **não importa**.

Provas que já existem: `testes/testar_app.mjs` (F1 a F19 no navegador) e `testes/testar_regras.mjs` (F10). A lista de `ok` do primeiro é o roteiro de comparação para a troca.

## Como o trabalho anda

### Ramos

```
main ──────────── site no ar (app/), só correções do atual ──────────► troca (E13)
   │ git merge a cada mudança                                             ▲
   ▼                                                                      │
por-ordem-na-casa ── E1, 10.2 ── E1c ── E2 ── E3 ... E12 ── tudo pronto ──────┘
```

- Cada entrega sai de `por-ordem-na-casa` e volta para ele por PR, depois do QA local e dos 2 OKs. Foi assim com a E1 (PR #8).
- **Nenhum PR do app novo aponta para a `main`.** O único PR de `por-ordem-na-casa` para a `main` é o da E13, e quem junta é Arthur.
- Nada disso publica: `publicar.yml` só dispara na `main`, e o ambiente `github-pages` só aceita a `main`.

### Trazer o que mudar no site atual

A 10.2 já veio (PR #9): em `962d054`, `origin/main:app` e `HEAD:apps/legacy` são iguais. A 10.3 (conexão com o banco e álbum) também veio; o que falta portar para o site novo está na [spec da junção](../2027-01-01-juntar-10.3/spec.md). Para cada correção futura:

1. Num ramo criado de `por-ordem-na-casa`: `git merge origin/main`. Não copiar à mão nem usar `cherry-pick`.
2. O que a `main` tem em `app/` vai para `apps/legacy/`. O git para nos arquivos novos (confirmar em `apps/legacy/`) e pode parar no `CLAUDE.md` (juntar os dois textos).
3. Conferir que `git rev-parse origin/main:app` e `HEAD:apps/legacy` dão o mesmo código e que `app/` não existe no ramo. Rodar `testar_regras.mjs` e `testar_app.mjs`.
4. Se a mudança for de comportamento, anotar no inventário e avisar quem fez a entrega correspondente: a paridade é com o site no ar, não com o de hoje.

**Até a troca, o site atual só recebe correção de defeito** (SN-7, decidida por Arthur). Funcionalidade nova espera o app novo.

### QA local de cada entrega

QA é testar o app antes de ele ser aceito. Entre a E1c e a E12, quem testa é **um agente que não implementou a entrega**; Arthur testa tudo no fim.

1. **Automático**, num clone limpo: `npm ci`, `check`, `test`, `build`, `assemble`, `e2e`; mais `testar_regras.mjs` e `testar_app.mjs`.
2. **Lado a lado:** `npm run serve` abre o novo em `http://127.0.0.1:4173/coaxo/`, e `npm run serve -- --site legacy --port 4174` abre o atual. As portas são endereços diferentes para o navegador, então cada um tem os próprios dados e um não atrapalha o outro. Rodar `npm run fidelity` (da E2 em diante) e seguir "Como os revisores conferem".
3. **Mesmo endereço**, para entregas que leem ou gravam dados: abrir o atual na porta 4173, guardar registros, parar, abrir o novo na mesma porta. E o contrário. É a troca em miniatura.
4. Em 390 px e 1280 px, só com o teclado e com "menos movimento".
5. Quem testou anota no PR o que viu, com data, e as dúvidas resolvidas em `revisao-final.md`.

**Limite do teste local:** no computador, `127.0.0.1` permite microfone, câmera e service worker. Num celular que abre o computador pelo Wi-Fi, sem HTTPS, o navegador bloqueia os três. Por isso o QA em celular usa um endereço de teste.

### QA em celular de verdade: o endereço de teste

Arthur decidiu (SN-6): testar em **Android e iPhone** de verdade, num endereço de teste na internet. O endereço é um **túnel temporário do computador de Arthur, sem conta** (SN-8, opção a), e é Arthur quem testa nos dois celulares (PA-1). **Nada foi instalado nem posto no ar ainda:** as duas coisas ficam para o fim e pedem o sim de Arthur. Nenhuma entrega espera por elas.

**Quando:** uma vez, no fim, com a E1c à E12 prontas, antes de publicar a E13. Cobre o app inteiro nos dois celulares: escuta, foto, câmera, álbum, importar, sem internet, ícone instalado e o ensaio da troca.

**Regras:**

- **Nada em `gustaluna.github.io`.** Outro repositório da mesma conta teria a mesma origem: enxergaria o álbum de verdade de quem testa e dividiria os caches com o site no ar. Outro ramo deste repositório também não serve: a publicação troca o site inteiro.
- **Nada passa pela `main` nem pelo `publicar.yml`,** e nenhuma chave de serviço entra neste repositório.
- **Só vai ao endereço de teste o que `assemble-site` monta em `_site/`,** ou `apps/legacy/`, que já é público, para ensaiar a troca. Nunca a raiz do projeto nem `apps/fabrica/`. O `CLAUDE.md` proíbe publicar `apps/fabrica/dados/base_anuros/`, porque a maioria das gravações é de uso não comercial.
- O caminho continua `/coaxo/`, para testar o mesmo que irá ao ar.
- Fora dos buscadores, pelo cabeçalho `X-Robots-Tag: noindex` do servidor, não por marca na página: a E1c tira a marca, e ela não volta. Na opção a, quem manda é o `serve-site.ts`; na b, o Cloudflare já manda nos [endereços de prévia](https://developers.cloudflare.com/pages/configuration/preview-deployments/), e usa-se um deles; a c não consegue cumprir esta regra.

**Opções comparadas** (escolhida: a), com limites lidos na documentação oficial em 31/12/2026. Nenhuma foi testada aqui.

| | **a) Túnel temporário** | **b) Cloudflare Pages, projeto à parte** | **c) GitHub Pages de outra conta** |
| --- | --- | --- | --- |
| Como é | O app fica no computador de quem faz o QA. O programa `cloudflared` cria um endereço HTTPS que aponta para o `npm run serve` | A pasta montada é enviada pelo computador, sem ligar ao GitHub | Uma organização nova, com um repositório `coaxo` só com a pasta montada: `<organização>.github.io/coaxo/` |
| Fica no ar | Só enquanto o programa está ligado | Até apagar | Até apagar |
| Endereço | [Sorteado, muda a cada vez](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) | Fixo | Fixo |
| Conta | Nenhuma | Cloudflare | GitHub (organização) |
| Custo | A documentação diz que não precisa de conta e não cita preço | Plano grátis: [20.000 arquivos, 25 MiB cada](https://developers.cloudflare.com/pages/platform/limits/). Cabe: são uns 1.800, e o maior tem 22,6 MiB | Grátis com repositório público, [até 1 GB e 100 GB de tráfego por mês](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |
| Quem consegue abrir | Quem tiver o endereço, enquanto estiver ligado | [Público, se não for fechado](https://developers.cloudflare.com/pages/configuration/preview-deployments/) com login | Qualquer pessoa |
| Bom para | Cada sessão de QA, inclusive trocar do atual para o novo no mesmo endereço | Testes de vários dias: ícone instalado, atualização, dados que ficam | O mesmo, no serviço igual ao do site de verdade |
| Limite | Sem garantia de funcionar; no máximo 200 pedidos ao mesmo tempo. Na sessão seguinte o endereço é outro, e o que ficou no celular não aparece | `ouvido.onnx` está perto do limite: um modelo pouco maior não entra | Não dá para mandar `X-Robots-Tag`, então pode aparecer em buscadores. Mais uma cópia pública |

**Escolha de Arthur: a).** O túnel não deixa nada publicado: desligou, sumiu. O que ele não cobre é o teste de vários dias (ícone instalado, atualização de um dia para o outro), porque o endereço muda a cada sessão. Se a E13 precisar disso, a spec dela pergunta de novo; b e c não estão autorizadas.

**Fechar com login?** Dá, mas o login pode atrapalhar justamente o que se quer testar (ícone instalado e abrir sem internet). Como o código e os dados do app já são públicos, a sugestão é deixar aberto, ligado só durante o teste e com o endereço passado só a quem testa.

**Como é uma sessão:**

1. Em `por-ordem-na-casa`, com tudo pronto: `npm run build`, `npm run assemble`, `npm run serve`.
2. Ligar o túnel para a porta 4173 e abrir o endereço, com `/coaxo/` no fim, nos dois celulares.
3. Seguir o roteiro do teste final e a lista de `revisao-final.md`. Para ensaiar a troca, começar com `--site legacy`, guardar registros, parar só o servidor e ligar o novo na mesma porta, sem desligar o túnel.
4. Desligar o túnel, conferir que o endereço não abre mais e anotar no PR: aparelhos, versões, data e o que falhou.

Os dados criados no teste ficam no navegador do celular, naquele endereço. O álbum de verdade, do site no ar, não é visto nem alterado; para testar com ele, usa-se exportar e importar (E7b).

**Preparação (entrega ET),** a qualquer hora entre a E1c e o teste final: `serve-site.ts` passa a mandar `X-Robots-Tag: noindex`; `assemble-site.ts` recusa qualquer caminho com `base_anuros`; o roteiro entra em `apps/web/README.md`. O servidor local também passa a entregar pedaços de arquivo, como o GitHub Pages, para o canto tocar no iPhone. Tem [spec própria](../2026-12-31-site-novo-et/spec.md). **A E1c não muda por causa disso.**

**O que ainda precisa do sim de Arthur, no fim:**

- instalar o `cloudflared` no computador;
- pôr o teste no ar pela primeira vez, mesmo que por minutos;
- qualquer conta ou gasto. Nenhum está previsto; se algo pedir conta ou cartão, parar e perguntar.

A ET pode ser escrita e testada só no computador antes disso.

## Ordem das entregas

Vai do que só lê para o que grava, e do leve para o que depende de modelo. **"Pronta" quer dizer juntada em `por-ordem-na-casa` com QA local. Nenhuma entrega antes da E13 publica nada.**

| Entrega | O que é | Itens | Precisa de | Dados que grava |
| --- | --- | --- | --- | --- |
| **E1** | Base do app. **Feita** (PR #8), ainda no plano antigo | — | — | nenhum |
| **10.2** | Trazer a versão 10.2 da `main`. **Feita** (PR #9) | — | — | — |
| **E1c** | Ajustar a E1 para a raiz e para não publicar | — | 10.2 | nenhum |
| ~~E1b~~ | **Sai da fila.** Veja abaixo | — | — | — |
| E2 | Moldura inteira, desenho da primeira tela, "Sapo, rã ou perereca?" e o comando `fidelity` | F1, desenho de F2, F15, visor 3D e tocador de canto | E1c | nenhum |
| E3 | Lugar e Ajustes, com todos os botões do atual | F3, F4 | E2 | preferências |
| E4 | Lista e busca de todas as espécies; página da espécie | F13, F14, "Todas" de F11 | E2 | nenhum |
| E5 | Por perto: lugar, época e país | resto de F11, menos o que depende do álbum | E3, E4 | preferências |
| **ET** | Preparar o endereço de teste para celular (túnel, SN-8). Instalar e pôr no ar pedem o sim de Arthur | — | E1c | nenhum |
| E6 | Sem internet: service worker da raiz, que também recebe quem vem do atual | F19, F12 | E5 | caches |
| E7 | Álbum e Registros, só para ver | leitura de F16, F17 e F18; F10; marcas do álbum em F2 (olhos), F11 e F13 | E5 | nenhum |
| **E7b** | Importar o arquivo do álbum, a qualquer hora antes da troca (SN-5) | formato da spec irmã | E7, 10.2 | só acrescenta |
| E8 | Ouvir, abrir gravação e exemplo; guardar o registro e contar no álbum | estados de F2, F5, F6, escrita de F18 | E7 | registros |
| E9 | Foto e foto junto com o canto | F9 | E6, E8 | registros |
| E10 | Mexer no álbum e nos registros: colar, apagar, trocar foto, comparar; **exportar** | resto de F16 e F17 | E8, E9 | registros; apaga |
| E11 | Conferir um nome | F7 | E8 | nenhum |
| E12 | Ensinar um canto | F8 | E8 | lições |
| **E13** | Troca na raiz: a primeira publicação do app novo | F20 | todas, inclusive a E7b e a ET; teste final de Arthur | todos, os mesmos |

**Por que a E1b sai.** Ela corrigia o `sw.js` do site atual para os dois conviverem no ar: ele apagava os caches do novo (R8), e `/coaxo/novo` sem barra não abria. Os dois nunca vão estar no ar juntos, e `/coaxo/novo` deixa de existir. Não haverá versão 10.3 por esse motivo. Do R8 sobra pouco: o site atual continua apagando caches de outros apps de `gustaluna.github.io`, se houver, até ser trocado; o service worker novo só apaga os próprios, e o R8 se resolve na troca. Se a troca for desfeita, veja "Voltar atrás".

**O que anda ao mesmo tempo:**

- **A E1c vai primeiro, sozinha.**
- **A E2 vai sozinha:** cria a moldura, que todas usam.
- **E3 e E4** correm juntas depois da E2 e de uma base comum pequena, descrita na [spec da E3](../2026-12-31-site-novo-e3/spec.md).
- **E6 e E7** correm juntas depois da E5. A E6 mexe em service worker, montagem e no botão de guardar a região; a E7, em leitura do banco e nas telas dela. A E8 não espera mais a E6: sem ninguém de fora usando, ela não precisa funcionar sem internet no primeiro dia.
- **E7b** corre em qualquer momento entre a E7 e a E13, ao lado das outras. A E8 não espera por ela.
- **ET** corre a qualquer hora depois da E1c. Só é usada no teste final.
- **E9, E11 e E12** podem correr juntas depois da E8, se as specs delas separarem os arquivos.

**Onde as entregas se cruzam** (as specs delas separam os arquivos):

- **E6 e E7** mexem na tela Por perto: a E6 no botão de guardar, a E7 nas marcas do álbum.
- **E7** cria `src/storage/`, único lugar que abre o banco. Já define as funções de gravar que E7b, E8, E9, E10 e E12 usam.
- **E8** entrega o contrato do modelo do canto para E9, E11 e E12. A E9 mexe na tela de ouvir (E8).
- `package.json` e o lockfile: uma entrega por vez.

**Por que E6 depende da E5:** "Guardar tudo daqui" (F12) usa a lista de espécies do lugar e da época. O modelo da foto entra nesse botão já na E6 (mudou na [spec da E6](../2026-12-31-site-novo-e6/spec.md)).

**Por que F10 vem na E7:** os registros guardam as notas, e a porcentagem é calculada ao mostrar (`juntarTudo`, em `registro.js`).

### Contrato da moldura (E2)

Quem faz a E2 é dono de `src/frame/`. Depois dela, cada entrega só mexe no que está na última coluna. Mudar o contrato passa pelo coordenador.

| Peça | Contrato | Quem mexe depois |
| --- | --- | --- |
| `AppFrame` | `()`. Faixa de cima, área da tela e abas. Fica em `page.tsx`: no `layout.tsx`, a página de erro também ganharia abas | ninguém |
| `useNavigation()` | `{ current, open(screen, params?, replace?), back() }`, com as regras de `abrir`, `voltar` e `mostrar` (`app.js`): endereço fixo, estado no histórico, aba tocada de novo volta ao alto, aviso ao sair durante a escuta, rolagem lembrada. A [spec da E2](../2026-12-31-site-novo-e2/spec.md) completa com `updateParams`, `returned`, `visit` e `setLeaveGuard` | ninguém |
| `NAV_ITEMS` (`nav-items.tsx`) | as quatro abas do atual: Descobrir, Por perto, Álbum, Registros, com os mesmos desenhos | ninguém |
| `SCREENS` (`screens.ts`) | nome da tela → componente. O que não foi migrado usa `NotMigrated`, um aviso provisório | cada entrega troca as suas linhas |
| `HeaderActions` (`HeaderActions.tsx`) | `() => ReactNode`; os botões de lugar e Ajustes do atual, com aviso provisório ao tocar | só a E3: liga os dois |
| `Screen` | `({ name, children })`. Uma `<section id="tela-...">` que rola por dentro. Fica montada e escondida quando outra abre, para a lista continuar onde estava | ninguém |
| `useSheet()` | `{ open(content: ReactNode): void; close(): void }`. Um `<dialog>`, sem rótulo, como o atual. O `popstate` fecha a folha e troca a tela na mesma vez | ninguém |
| `useToast()` | `(message: string) => void`; some em 4,2 s | ninguém |
| `useNearViewport` | `(ref, onNear, margin = 700)`; usa a `Screen` como raiz, como `vigia.js` | ninguém |
| `Viewer3d` (`src/viewer3d/`) | `({ items, label, ... })`; mostra a imagem parada sem WebGL | ninguém |
| `SongPlayer` (`src/songs/`) | `play(url, button)`, `stop()`; toca um canto por vez. A folha "Que tipos de canto existem?" já vem na E2 | E4 acrescenta os botões por tipo e o sonograma |

A E3 é dona de `src/preferences/`, e a E4, de `src/species/`. Uma não importa a outra: na E4, a página da espécie sai sem o que depende do lugar, e a E5 liga as duas.

**Uma funcionalidade só conta como passada** quando passa em "Como os revisores conferem". O que falta aparece na moldura e abre `NotMigrated`; na E13, uma busca por `NotMigrated` não pode achar nada.

## Importar o álbum (E7b)

O app novo lê o arquivo criado por "Exportar meu álbum" no site atual. **O contrato é a seção "Formato do arquivo, versão 1" da spec irmã**, inclusive "Obrigações de quem importa"; se houver diferença, vale ela. Arthur decidiu (SN-5) fazer a importação **a qualquer hora antes da troca**. A E7b ainda terá spec própria.

### Para que serve

**Para a troca, não.** O app novo vai ficar no mesmo endereço do atual, e o álbum, os registros e as preferências pertencem ao endereço. No teste da troca (Chrome), o app novo abriu o banco e a preferência que o atual tinha gravado, sem importar nada. Também não faz parte da paridade: o site atual exporta, mas não importa.

**Continua útil para:**

- passar o álbum para outro aparelho ou outro navegador;
- recuperar o que se perdeu numa limpeza do navegador, ou por um defeito depois da troca: sem importar, o arquivo exportado guarda os dados, mas o app não sabe devolvê-los;
- juntar o app instalado com o navegador, nos aparelhos em que os dois guardam separado (pode ocorrer no iPhone; não verificado);
- fazer o QA local com um álbum de verdade: no computador o endereço é outro, e os dados do site no ar não aparecem lá. Sem importar, o QA usa dados inventados.

A tela explica que quem continua no mesmo navegador não precisa importar.

### O que ela faz

**O que a pessoa vê:** em Ajustes, "Importar um álbum". Ela escolhe um ou mais arquivos, vê o que há neles e o que é novo, e confirma. No fim, o app conta o que entrou, o que já existia e o que faltou. Importar só acrescenta: nada é apagado nem substituído.

**Partes e contratos:**

| Parte | Contrato |
| --- | --- |
| `src/backup/zip-reader.ts` | `readZip(file: Blob): Promise<Map<string, Blob>>`. Só ZIP sem compressão; as entradas são fatias (`slice`) do arquivo, sem carregar tudo na memória |
| `src/backup/validate.ts` | `validateBackup(files): Promise<ValidBackup>`. Confere `format`, `version`, tipos, limites, caminhos, `bytes` e `crc32`, lendo em pedaços |
| `src/backup/merge-plan.ts` | `planMerge(backup, current): MergePlan`. Função pura: decide o que é novo pela tabela de igualdade da spec irmã |
| `src/backup/apply.ts` | `applyMerge(plan): Promise<ImportSummary>`. Dá números novos e refaz as cinco ligações |

**Regras:**

1. Validar tudo primeiro e gravar depois, numa só transação do IndexedDB por arquivo. Se faltar espaço ou algo falhar, nada daquele arquivo entra. `capas` e preferências ficam no `localStorage`, fora da transação: são gravadas em seguida, e repetir a importação completa o que faltou.
2. Aceitar as partes em qualquer ordem e em momentos diferentes. Faltando uma parte, dizer qual.
3. `version` maior que 1: "Este arquivo é de uma versão mais nova do Coaxo".
4. O banco continua `coaxo`, versão 3, com os campos de hoje. O app atual precisa conseguir mostrar o que entrou, para o caso de a troca ser desfeita.
5. **Espécies ensinadas:** se a espécie não existe no aparelho, entram as lições e o que foi aprendido. Se já existe e o arquivo traz lições novas dela, o certo é treinar de novo, e isso só chega na E12. Até lá, essas lições **não entram**, e o resumo diz quais espécies ficaram de fora e que o arquivo deve ser guardado para importar outra vez. Repetir não duplica nada.

**Aceite:**

- `testes/exemplos/backup-v1.zip`, da spec irmã (T4), entra num navegador limpo com as contagens certas, a ligação quebrada, o item de `missing` e textos com `<b>` mostrados como texto.
- Exportar e importar no mesmo navegador dá **zero itens novos**. Importar duas vezes num navegador limpo, também na segunda.
- Partes fora de ordem dão o mesmo resultado.
- Arquivo cortado, comprimido, com CRC errado, caminho estranho ou outro `format` é recusado sem mudar o banco.
- Interromper no meio não deixa dados pela metade.
- Depois de importar, o app atual abre, lista os registros e mostra o álbum.
- Arquivo incompleto recebe uma mensagem que manda exportar de novo.

**Arquivos de iPhone e Android de verdade.** A exportação foi publicada sem teste nesses aparelhos (EA-D5). O teste final cobre isso: no próprio aparelho, exportar no site no ar e importar no endereço de teste. O arquivo não sai do celular de Arthur e nunca vai para o repositório, que é público. A E7b não espera por ele.

**Desenho da tela:** é a única sem modelo no site atual. Usa a folha, os botões e os avisos de "Exportar meu álbum" (`album-export-ui.js`), e os textos novos vão para `revisao-final.md`.

Lições que a importação deixar pendentes (regra 5) são treinadas pela que vier por último, E7b ou E12.

## Desenho técnico

### Versões

Conferidas em 31/12/2026 no registro do npm, nas publicações oficiais e na documentação. Fixar o número exato no `package.json` (sem `^`) e conferir de novo ao instalar.

| Peça | Versão | Observação |
| --- | --- | --- |
| Node.js | 24 LTS, mínimo 24.15 | Suporte até abril de 2028. Next.js pede 20.9 ou mais; o protótipo rodou no 24.6, mas fixamos a linha mais nova |
| Next.js | 16.5.3 | App Router, `output: 'export'` |
| React e React DOM | 19.3.1 | |
| TypeScript | 7.1.2 | [Compatível pelo `tsc` do projeto](https://nextjs.org/docs/app/api-reference/config/typescript) |
| `@types/react`, `@types/react-dom` | linha 19 | Exato no lockfile |
| Biome | 2.6.12 | Usar `"preset": "recommended"`: o campo `recommended` está obsoleto |
| Vitest | 5.1.2 | Pede Node 22.12+, 24 ou 26+ |
| Playwright (`@playwright/test`) | 1.66.1 | |
| `@types/node` | 24.19.5 | Tipos do Node, para as configurações e os programas de `scripts/`; acrescentado na P1 |
| Gerenciador | npm, com `package-lock.json` | Um projeto só; não há ganho em pnpm ou workspaces agora |
| Ações do GitHub | `checkout@v7`, `setup-node@v7`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5` | Quatro delas já são usadas |

Não entram biblioteca de componentes, de estado nem de CSS. Se uma entrega precisar, a spec dela justifica.

### E1c: o que muda na E1 já juntada

A E1 foi feita para `/coaxo/novo/`. A maior parte serve como está.

| Peça | Destino | O que fazer |
| --- | --- | --- |
| `package.json`, lockfile, `.nvmrc`, `tsconfig.json`, `biome.json`, `vitest.config.ts`, `tokens.css`, `base.css` | **Fica** | nada |
| `next.config.ts` | Muda | `basePath: '/coaxo'`; `rewrites` só das pastas compartilhadas |
| `src/lib/site-paths.ts` | Muda | `APP_BASE = '/coaxo/'`; `SHARED_FOLDERS`; `sharedUrl` recusa caminho fora delas |
| `src/app/page.tsx`, `layout.tsx` | Muda | textos de "Comportamento esperado"; sai o botão; sai o `noindex`, porque a página só vai ao ar como site principal e ele tiraria o Coaxo dos buscadores |
| `src/app/not-found.tsx` | **Fica** | serve no computador; a E13 tira o `404.html` do pacote, e no ar aparece a página do GitHub, como hoje |
| `scripts/assemble-site.ts` | Muda | monta o app novo na raiz com as pastas compartilhadas. Sai a comparação "legado inteiro, igual byte por byte" |
| `scripts/serve-site.ts` | Muda | ganha `--site legacy` |
| `scripts/check-live-site.ts` | **Fica guardado** | sai a conferência de `novo/`. Só é usado na E13 |
| `.github/workflows/publicar.yml` | **Volta** ao que era antes da E1 | publica só `apps/legacy`, numa tarefa. A versão com `montar` e `publicar` volta na E13 |
| `e2e/new-app.spec.ts` | Muda | endereço `/coaxo/`; saem os testes do botão e do `noindex` |
| `e2e/legacy-coexistence.spec.ts` | **Sai** | os testes 6 a 8 eram da convivência. Entra `e2e/root-swap.spec.ts` |
| `tests/` | Muda | acompanham os contratos |
| `CLAUDE.md`, `apps/README.md`, `apps/web/README.md`, `docs/BACKLOG.md`, documento do monorepo | Muda | tirar `/coaxo/novo/`, a E1b e a 10.3; contar o plano novo, a 10.2 publicada e o R8 |

**Service worker:** a E1 não registra nenhum, então não há o que desfazer.

**Por que devolver o `publicar.yml`:** se `por-ordem-na-casa` for juntado por engano, o pior que acontece é sair o site atual, igual. Com o arquivo de hoje, o app incompleto iria ao ar.

### Configuração do Next.js

```ts
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import { SHARED_FOLDERS } from './src/lib/site-paths';

const base: NextConfig = {
  basePath: '/coaxo',
  trailingSlash: true,
  generateBuildId: () => process.env.NEXT_PUBLIC_BUILD_ID || 'local',
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) {
    return { ...base, output: 'export' };
  }
  // The dev server borrows the shared folders from `bash iniciar.sh` (port 8000).
  return {
    ...base,
    rewrites: async () => [
      {
        source: `/coaxo/:folder(${SHARED_FOLDERS.join('|')})/:path*`,
        destination: 'http://127.0.0.1:8000/:folder/:path*',
        basePath: false,
      },
    ],
  };
}
```

Este bloco foi montado e aberto no protótipo: o build passa, as pastas compartilhadas abrem e `app.js` do legado dá 404.

- **`rewrites` só das pastas compartilhadas:** no mesmo endereço, um desvio de tudo serviria `app.js` e `sw.js` do legado como se fossem do novo.
- **`generateBuildId` e `not-found.tsx` são obrigatórios:** sem eles, dois builds do mesmo commit saem diferentes e `check-live-site` acusa diferenças falsas (achado na revisão da E1). Na 404, o título fica em `metadata`, nunca em `<title>` no JSX.
- **`trailingSlash: true`:** cada página vira uma pasta com `index.html`, que é como o GitHub Pages serve.
- **`turbopack.root` fixo:** `npm i playwright` na raiz cria lá outro `package-lock.json`, que confundiria o Next.js.
- **`agentRules` e `agentUpgrade` desligados:** sem os dois, `next dev` cria um `AGENTS.md`.
- **O export não aceita `rewrites`,** e o modo de desenvolvimento não aponta tudo o que ele proíbe: vale o `npm run build`.
- Não usar `static_site_generator: next` na ação `configure-pages`: ela mexeria no `basePath`.

Regras para as entregas seguintes:

- **Uma rota só:** `src/app/page.tsx`. Nenhuma entrega cria outra página, nem usa `<Link>` ou o roteador do Next.js. As telas pesadas são carregadas com `import()`, sem mudar o que aparece.
- Nada na saída do app pode se chamar `modelo`, `dados`, `cantos`, `fotos`, `fontes`, `icones`, `bichos3d` ou `vendor`.
- **CSS:** cada regra de `estilo.css` é passada com os mesmos valores para o módulo do componente. Um `!important` ou um `style` do atual vira classe com o mesmo efeito.
- Sem `next/image` com otimização, rotas de servidor, cookies ou cabeçalhos: [o export não aceita](https://nextjs.org/docs/app/guides/static-exports).

### TypeScript e Biome

`tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `noEmit`, `isolatedModules`, `moduleResolution: "bundler"`, `erasableSyntaxOnly` (por causa dos programas rodados pelo Node), atalho `@/*` para `src/*`. O `next build` completa o arquivo na primeira vez (`allowJs`, `esModuleInterop`, `include`); o resultado vai para o git, e uma segunda execução não pode mudar nada.

`biome.json`: espaços (2), 100 colunas, `LF`, aspas simples, `;` sempre, e ligadas como erro as regras da seção 10 do `ESTILO.md`. Nomes conferidos na 2.6.12:

- `correctness/noUnusedVariables`
- `style/noDefaultExport`, `style/useSingleVarDeclarator`, `style/noHexColors`
- `suspicious/noEmptyBlockStatements`, `suspicious/noExplicitAny`, `suspicious/noVar`, `suspicious/noDoubleEquals`
- `complexity/noImportantStyles`
- `security/noDangerouslySetInnerHtml`

Exceções: `noDefaultExport` desligada em `page.tsx`, `layout.tsx`, `not-found.tsx` e `*.config.ts`; `noHexColors` desligada só em `src/styles/tokens.css`. O Biome só olha `apps/web`, sem `.next`, `out` e `next-env.d.ts`.

### Modelos e arquivos grandes, sem duplicar

`apps/legacy/` continua sendo o único dono das pastas compartilhadas (148 MB no total). Elas ficam nos mesmos endereços antes e depois da troca:

```ts
// src/lib/site-paths.ts
export const APP_BASE = '/coaxo/';
export const SHARED_FOLDERS = [
  'modelo', 'dados', 'cantos', 'fotos', 'fontes', 'icones', 'bichos3d', 'vendor',
] as const;
/** Receives a path inside one of SHARED_FOLDERS (no leading slash) and returns its public URL. */
export function sharedUrl(path: string): string;
```

- **O código do app novo não importa nada de `apps/legacy`** nem copia para `public/`: o build criaria cópias com outro nome.
- **Mesmo endereço, mesma cópia:** modelos com `?v=<versao>`, como em `ouvido.js` e `olho.js`. É o que permite aproveitar, na troca, o que o aparelho já baixou.
- **ONNX Runtime:** o Web Worker carrega `sharedUrl('vendor/ort/ort.mjs')` com `import(/* turbopackIgnore: true */ url)` e aponta `wasmPaths` para `vendor/ort/ort.wasm`. Nenhum pacote entra: os tipos das poucas funções usadas são escritos à mão (decidido na [spec da E5](../2026-12-31-site-novo-e5/spec.md), a primeira que abre um modelo).
- **Trava:** a montagem recusa, em `out/`, qualquer `.onnx`, `.wasm`, `.bin`, `.pac` ou `.mp3`, qualquer arquivo acima de 1 MB e total acima de 10 MB.
- **O formato dos dados é um contrato.** Quem mudar `dados/` ou `modelo/` pela fábrica precisa rodar os testes dos dois apps.
- As pastas não se movem na E13. Tirar o código antigo de `apps/legacy/` e dar outra casa aos arquivos é trabalho para depois, quando não for mais preciso voltar atrás.

**Regras de decisão** (`decisao.js`, `juntar.js`, `licoes.js`, `aprender.js`): são reescritas em TypeScript, com nomes em inglês, quando a entrega precisar. Um teste passa as mesmas entradas pela versão antiga e pela nova e exige a mesma saída. Os testes podem importar `apps/legacy`; o código do app, não.

### Dados guardados no navegador

O banco e as preferências pertencem ao endereço `https://gustaluna.github.io`, não ao app. **O app novo usa os mesmos, sem cópia nem conversão.**

IndexedDB `coaxo`, versão 3 (`gravacoes.js`):

| Tabela | Chave | O que guarda |
| --- | --- | --- |
| `fichas` | `id`, automático | registros |
| `sons` | número da ficha | áudio WAV |
| `fotos` | automática, fora do objeto | fotos da pessoa |
| `encontros` | `id`, automático | encontros do álbum |
| `licoes` | `id`, automático | lições, só em números |
| `ensinadas` | `sci` | espécies ensinadas |

`localStorage`, valores em JSON: `coaxo-lugar`, `coaxo-sensibilidade`, `coaxo-vermelha`, `coaxo-teste`, `coaxo-pais`, `coaxo-fotos` (o lugar guardado para usar sem internet; não vai no arquivo exportado), `coaxo-escopo`, `coaxo-capas`.

Regras, para a troca não perder nada e poder ser desfeita:

1. Abrir sempre com `indexedDB.open('coaxo', 3)` e com os mesmos passos de criação do legado. **Nunca abrir sem a versão e nunca usar outra**, até ficar decidido que não se volta mais ao atual.
2. Não criar, renomear nem apagar tabela, índice ou campo. Ao regravar um objeto, manter os campos que o app novo não conhece.
3. Fechar a conexão em `versionchange`, como o legado. Em `VersionError`, avisar e não tentar consertar.
4. Dado próprio do app novo, se precisar: banco `coaxo-app` e chaves `coaxo-app-...`.
5. Toda entrega que grava tem teste nos dois sentidos, na mesma porta: o atual grava e o novo lê; o novo grava e o atual lê e mostra.

### Service worker, caches e instalação

Até a E6, o app novo não registra service worker nem cria cache. **Contrato da E6:**

| Tema | Regra |
| --- | --- |
| Endereço e alcance | `/coaxo/sw.js`, alcance `/coaxo/`: **o mesmo do atual**. É assim que o navegador de quem já usa o Coaxo recebe o novo como atualização |
| Nomes de cache | `coaxo-app-<commit>` para as páginas e `coaxo-heavy` para o que é pesado. Nenhum pode ser `coaxo-` seguido de número, que é o nome dos caches do atual |
| O que apaga | Só `coaxo-app-...` antigos e os caches `coaxo-<número>` do atual, estes depois de copiar o que é pesado. Nunca `coaxo-fotos` nem caches de outros apps |
| Herança | Copiar dos caches `coaxo-<número>` os `.onnx`, `.bin`, `.wasm`, `.pac` e `.mp3`, pelo endereço completo, com `?v=`. Se faltar espaço, seguir sem copiar: a falha não pode impedir a atualização |
| Lista de arquivos | Gerada na montagem a partir de `out/`, com o commit como versão. Nada escrito à mão (R9 do backlog) |
| `coaxo-fotos` | As mesmas chaves de `fotos.js` |
| Dados e modelo | `especies.json` e `cabeca.bin?v=` precisam ser da mesma versão; se não forem, não abrir o modelo |
| Navegação | Internet primeiro e, depois de 5 s, o que está guardado, como hoje. Nunca devolver resposta com redirecionamento |
| O que guarda ao instalar | O mesmo que o atual: páginas, dados, fontes, desenhos em 3D, contraexemplos e as fotos que vêm no app |

O teste da E6 instala o atual com dados e caches, troca pelo novo na mesma porta e repete a tabela "a troca na raiz".

**Instalação (E13):** manter `/coaxo/manifest.webmanifest` no mesmo endereço, com o mesmo `start_url` e `scope`, sem acrescentar `id`. Mudar isso pode fazer o ícone instalado virar "outro app".

### A troca na raiz (E13)

A E13 terá spec própria. O que já se sabe:

**Antes:**

1. Todos os itens do inventário prontos, com QA local, e a paridade conferida contra a versão que estiver no ar.
2. `main` já trazida para `por-ordem-na-casa`; `origin/main:app` igual a `HEAD:apps/legacy`.
3. Conferir se há trabalho não enviado em `app/`, `dados/` ou `treino/` em outros computadores, sobretudo no da pesquisadora. Depois do `git pull`, `apps/fabrica/treino/lugar_antigo.py` avisa e mostra como mover o que o git ignora. Rodar também `testar_conferencia.py`, que ainda não foi rodado por falta do `onnxruntime` do Python na máquina.
4. Ensaio da troca completa na mesma porta, com álbum, registros, espécies ensinadas, modelos guardados e uma aba antiga aberta. Depois, ensaio da volta. `testar_app.mjs` inteiro no app novo.
5. A versão de volta preparada e testada (abaixo).
6. `publicar.yml` com as tarefas `montar` (sem permissão de publicar; confere, testa e monta `_site/`) e `publicar`.
7. `_site/` tem `index.html`, `sw.js` e `manifest.webmanifest`; não tem `404.html`, `noindex` nem `NotMigrated`. **Sem `sw.js` novo não se publica:** os aparelhos ficariam presos ao antigo.

8. O teste final de Arthur, no computador, no Android e no iPhone, e a leitura de `revisao-final.md`.

**Publicar:** Arthur junta `por-ordem-na-casa` na `main`. Isso dispara a publicação. Esperar uns 10 minutos (cache do Pages), rodar `check-live-site.ts` e abrir num aparelho que já usava o Coaxo.

**Voltar atrás:** publicar de novo o site atual, com um número de versão nunca usado em `VERSAO` e `CACHE`. Os dados continuam, porque o banco segue na versão 3. O custo, se nada for preparado, é cada aparelho baixar os modelos outra vez. A versão de volta pode evitar isso lendo também `coaxo-heavy` e pode corrigir o R8 (apagar só `/^coaxo-\d/`). Essa é a única parte da antiga E1b que ainda pode servir.

## Partes e contratos

Partes da E1c. P1 cria a base; P2, P3 e P4 correm em paralelo; P5 e P6 fecham.

| Parte | O que entrega | Contrato | Depende de |
| --- | --- | --- | --- |
| P1. Endereços | `site-paths.ts`, `next.config.ts` e testes | os blocos de código acima. `npm run build` cria `out/index.html` com tudo em `/coaxo/` | validação |
| P2. Página | `page.tsx`, `layout.tsx` | "Comportamento esperado" | P1 |
| P3. Montagem e servidor | `assemble-site.ts`, `serve-site.ts`, `check-live-site.ts` e testes | "Programas" | P1 |
| P4. Publicação | `publicar.yml` | igual ao de `24278a4` | — |
| P5. Testes de navegador | `new-app.spec.ts`, `root-swap.spec.ts`; apaga `legacy-coexistence.spec.ts` | recebe `_site/` em `http://127.0.0.1:4173/coaxo/` | P2, P3 |
| P6. Textos | os documentos da tabela da E1c | descreve o que foi feito | P2 a P5 |

Comandos do `package.json`, sem mudança de nome: `dev` (precisa de `bash iniciar.sh` na porta 8000), `check`, `test`, `build`, `assemble`, `serve`, `e2e`.

### Programas

**`assemble-site.ts`** exporta `assembleSite({ legacyDir, webDir, destDir })`.

- Recria `_site/`: `out/` na raiz, mais `SHARED_FOLDERS` e `manifest.webmanifest` de `apps/legacy/`. Nada mais do legado entra: nem `index.html`, nem `.js`, nem `sw.js`. Ignora arquivos que começam com ponto.
- Falha, com mensagem clara, se: faltar `out/index.html`; faltar uma pasta compartilhada; `out/` tiver algo com o nome de uma delas ou do `manifest`; a trava de arquivos grandes acusar; ou algum arquivo compartilhado sair diferente do original (sha256).
- Imprime quantidade, bytes e o sha256 do conjunto compartilhado. Sai com 0 ou 1.

**`serve-site.ts`** `[--site new|legacy] [--port 4173]`

- `new` (padrão) serve `_site/`; `legacy` serve `apps/legacy/`. Os dois em `/coaxo/`, como o GitHub Pages: pasta sem barra responde 301; o que não existe responde 404, com o `404.html` da raiz se houver. Só escuta em `127.0.0.1`.
- Exporta uma função que deixa o teste trocar a pasta servida sem mudar de porta.

**`check-live-site.ts`** `[--base https://gustaluna.github.io/coaxo/] [--full]`: compara o site no ar com `_site/`. Continua como está, sem o item `novo/`. Antes da E13 ele acusa diferenças, porque o site no ar é o atual: não usar.

## Testes e critérios de aceite da E1c

**Vitest:** `sharedUrl` aceita só as pastas da lista e recusa `/` no começo e `..`; a montagem falha em cada caso listado, não leva código do legado e percebe um byte trocado; o servidor entrega os dois sites e a 404.

**Playwright:**

1. `/coaxo/` abre em 390 px e 1280 px, sem rolagem lateral, sem erro no console e sem resposta 4xx.
2. `lang="pt-BR"`, sem `noindex`; com JavaScript desligado, o texto aparece.
3. Nenhum pedido sai da própria origem.
4. Num aparelho limpo, não cria banco, `localStorage`, cache nem service worker.
5. Endereço que não existe mostra a 404 do Coaxo.
6. `root-swap`: abrir o atual, guardar um registro e uma preferência; trocar pelo novo na mesma porta; a página nova abre, e banco e preferências estão iguais; voltar ao atual; ele abre e lista o registro.

**Pronto quando:**

- [ ] `origin/main:app` é igual a `HEAD:apps/legacy`.
- [ ] `npm ci`, `check`, `test`, `build`, `assemble` e `e2e` passam num clone limpo com Node 24.
- [ ] `testar_regras.mjs` e `testar_app.mjs` passam.
- [ ] Dois builds do mesmo commit saem iguais.
- [ ] `out/` tem menos de 2 MB e nenhum modelo, som ou foto.
- [ ] `publicar.yml` é igual ao de `24278a4`.
- [ ] `grep -rn "coaxo/novo" apps .github CLAUDE.md docs/BACKLOG.md` não acha nada.
- [ ] QA local anotado no PR e dois OKs. PR para `por-ordem-na-casa`.

**Para voltar atrás:** reverter o PR no próprio `por-ordem-na-casa`. Nada foi publicado.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Diferença do site atual descoberta só no fim | `npm run fidelity` em cada entrega; dúvidas anotadas em `revisao-final.md`; risco assumido por Arthur |
| Tudo vai ao ar de uma vez, e um defeito atinge todo mundo | QA local por entrega, ensaio da troca e da volta, versão de volta pronta |
| O teste local não mostra o que só acontece em celular de verdade | Teste final em Android e iPhone, no endereço de teste (SN-6). Até lá, o defeito pode ficar escondido |
| O endereço de teste vazar algo ou se misturar com o site no ar | Outra origem; só `_site/` ou `apps/legacy/`; nunca `apps/fabrica/`; desligar no fim |
| `por-ordem-na-casa` ir para a `main` antes da hora | `publicar.yml` só com o legado até a E13; só Arthur junta |
| O site atual mudar enquanto o novo é feito | Trazer a `main` a cada mudança; paridade com o que está no ar; só correção de defeito (SN-7) |
| O ramo ficar meses longe da `main` | O mesmo: trazer cedo, em pedaços pequenos |
| Perder dados da pessoa na troca | Mesmo endereço, banco na versão 3, testes nos dois sentidos |
| Aparelho preso ao app antigo | `sw.js` novo no mesmo endereço; a montagem da E13 exige |
| Baixar os modelos de novo na troca | Herança dos caches, com os mesmos endereços e `?v=` |
| Aba antiga aberta durante a troca pedir um arquivo que não existe mais | Ensaiar na E13. O atual só busca `captura.worklet.js` ao ouvir, `olho.js` ao usar a foto e `album-export-ui.js` ao exportar: numa aba antiga, isso pode falhar até a pessoa recarregar |
| Uma página cobrir uma pasta compartilhada | A montagem recusa |
| Importar um arquivo ruim ou malicioso (E7b) | Validar tudo antes de gravar; uma transação; só acrescentar |
| Copiar arquivos grandes sem perceber | Trava na montagem |
| Regras duplicadas se separarem | Teste que compara as duas versões |
| Textos sobre bichos perderem a fonte | Ler os mesmos `dados/*.json`, com fonte e crédito ao lado; na biologia, a pesquisadora decide |

## Dúvidas e respostas

### Já decidido por Arthur

- Next.js estático em `apps/web`; TypeScript estrito, Biome, CSS Modules.
- **O app novo fica na raiz, `/coaxo/`, como site principal** (31/12/2026).
- **Tudo se junta em `por-ordem-na-casa`; a `main` só recebe quando o novo tiver todas as funcionalidades do atual** (31/12/2026).
- **Desenvolvimento e QA locais; a publicação vem depois** (31/12/2026).
- A primeira funcionalidade é "Sapo, rã ou perereca?" (SN-3).
- **Importar o arquivo exportado a qualquer hora antes da troca** (SN-5, 31/12/2026).
- **QA em Android e iPhone de verdade, num endereço de teste na internet** (SN-6, 31/12/2026).
- **Só correção de defeito no site atual até a troca** (SN-7, 31/12/2026).
- **Endereço de teste: túnel temporário do computador de Arthur, sem conta** (SN-8, 31/12/2026).
- **Arthur testa no Android e no iPhone** (PA-1, 31/12/2026).
- **Sem parada no meio; design e comportamento exatamente como no site atual** (SN-9, 31/12/2026).
- **Specs de E2 a E12 e da ET aprovadas de uma vez,** com `spec.html` para ler depois (SN-10, 31/12/2026).
- Da spec irmã: exporta sempre tudo (EA-D1); botão em Ajustes e no fim do Álbum (EA-D2); publicar sem teste em iPhone e Android (EA-D5).

### O que aconteceu com as respostas anteriores

| Nº | Resposta de 31/12/2026 | Agora |
| --- | --- | --- |
| SN-1 | `por-ordem-na-casa` na `main` depois da 10.2 e antes da E1 | **Substituída:** só vai à `main` na E13 |
| SN-2 | A E1b também corrige `/coaxo/novo` sem barra | **Sem efeito:** o endereço e a E1b deixam de existir |
| SN-3 | "Sapo, rã ou perereca?" primeiro | **Continua** |
| SN-4 | Exportar publicado e importar pronto antes da E8 | **Substituída pela SN-5:** importar antes da troca; a E8 não espera |

### O que ainda depende de Arthur

Não há decisão em aberto, e nada segura a E1c, a E2 à E12 nem a ET. No fim, Arthur: autoriza instalar o `cloudflared` e pôr o teste no ar; testa; lê `revisao-final.md`; valida a spec da E13; e junta na `main`.

### Escolhas feitas aqui, que o validador pode mudar

- O ajuste da E1 é uma entrega própria (E1c), antes da E2.
- `publicar.yml` volta a publicar só o site atual até a E13.
- O `noindex` sai já na E1c, para não ser esquecido na troca.
- A E8 não espera mais a E6.
- A tolerância de 8 em 255 nas capturas, e os tamanhos de tela comparados.
- Os `id`, `data-*` e classes que o roteiro de testes usa ficam com o nome atual.
- `apps/legacy/` continua no repositório depois da troca, como dono dos arquivos pesados e caminho de volta.

### Registro

| Data | Pergunta | Resposta | Quem decidiu |
| --- | --- | --- | --- |
| 31/12/2026 | Exportar o álbum continua adiado? | Não: foi retomado, com spec própria, e publicado na 10.2 | Arthur |
| 31/12/2026 | O R8 é corrigido na versão de exportar (EA-D4)? | Não: fica para o app novo. Resolvido na troca | Arthur |
| 31/12/2026 | SN-1 a SN-4 | Todas com a opção a | Arthur |
| 31/12/2026 | Onde e quando o app novo é publicado? | Na raiz, uma vez só, com todas as funcionalidades; até lá, tudo local e em `por-ordem-na-casa` | Arthur |
| 31/12/2026 | Revisão 2 da spec | Aprovada | Arthur |
| 31/12/2026 | SN-5: importar o arquivo exportado, e quando? | b) A qualquer hora antes da troca | Arthur |
| 31/12/2026 | SN-6: testar em celular de verdade antes de publicar? | b) Sim, Android e iPhone, num endereço de teste na internet | Arthur |
| 31/12/2026 | SN-7: o que ainda muda no site atual? | a) Só correção de defeito, até a troca | Arthur |
| 31/12/2026 | SN-8: qual endereço de teste? | a) Túnel temporário do computador de Arthur, sem conta. Instalar e pôr no ar pela primeira vez ainda pedem autorização | Arthur |
| 31/12/2026 | PA-1: quem testa no Android e no iPhone? | Arthur, nos dois | Arthur |
| 31/12/2026 | SN-9: haverá parada no meio? | Não. QA de Arthur e celulares só no fim; design e comportamento iguais ao site atual | Arthur |
| 31/12/2026 | SN-10: as specs de E2 a E12 e da ET precisam de validação uma a uma? | Não: "Sim, e gere o HTML para eu ler depois". A E13 continua à parte | Arthur |
