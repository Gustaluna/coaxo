# Coaxo, app novo

O app novo, em Next.js, exportado como site estático. **Ainda não é publicado:** quando fizer tudo o que o atual faz (`apps/legacy/`), vai ocupar o mesmo endereço, `/coaxo/`, de uma vez. Até lá, as entregas se juntam no ramo `por-ordem-na-casa`, e o app atual, que continua no ar, só recebe correção de defeito. Plano e regras: [spec do site novo](../../docs/specs/2026-12-31-site-novo/spec.md). Processo e estilo: [`PROCESSO.md`](../../docs/PROCESSO.md) e [`ESTILO.md`](../../docs/ESTILO.md).

**Hoje (entregas E2 a E8, com a E7b e a E11):** a moldura do app atual (faixa de cima, abas, voltar, folha e avisos), a primeira tela com a mata e a perereca: "Ouvir" pelo microfone (com o desenho do som e o que foi ouvido), "Abrir uma gravação" e o exemplo, que guardam o registro e contam o encontro no álbum, "Conferir um nome" (pelo microfone ou por um arquivo; o som não fica guardado), a página "Sapo, rã ou perereca?" inteira, com os modelos em 3D, os desenhos, as fontes e os cantos, a folha do lugar (GPS ou cidade) e os Ajustes, com as duas listas de créditos e a luz vermelha. Em "Por perto", "Aqui" (o que pode estar cantando no lugar escolhido, nesta época, com o modelo de lugar rodando no aparelho), "Por país", "Todas" e a busca, e a página de cada espécie: fotos, cantos, mapa, tamanho em 3D, fontes e, com um lugar, se é esperada ali. A página dos grupos mostra os "Sapos em (lugar)". "Registros" e cada registro (som com o desenho e os momentos, foto, porcentagens), o "Álbum" com as conquistas e cada figurinha, e as marcas do álbum na primeira tela, em "Aqui" e na página da espécie. Em Ajustes, "Importar um álbum" traz o que está num arquivo de "Exportar meu álbum", sem apagar nem trocar nada do aparelho; durante a escuta, pede para parar antes. Nessas telas, fora "Gravar o canto dele", só se vê o que já está guardado: colar, apagar, trocar a foto, anotar, comparar, baixar e exportar chegam depois, e uma foto que o modelo ainda não olhou espera a E9. Onde falta, aparece "Esta parte ainda está sendo feita.". "Ensinar um canto" e a foto durante a escuta dão o mesmo aviso.

Ao abrir, baixa o modelo de lugar (`modelo/lugar.onnx`) e o programa que o roda (`vendor/ort/`); o lugar não sai do aparelho.

**Sem internet:** depois de aberto uma vez com internet, o app abre sem ela, e o modelo de lugar funciona a partir da segunda abertura com internet, como no atual. "Guardar tudo daqui para usar sem internet" guarda os cantos e uma foto de cada espécie da região, e o modelo da foto, que o app só vai usar na E9.

Não pede microfone nem câmera, e só pede o lugar quando a pessoa toca em "Usar minha localização". No aparelho, lê o mesmo banco do app atual (registros, sons, fotos e encontros; `src/storage/` é o único lugar que o abre) sem gravar nada nele, e só guarda o lugar, o país escolhido em "Por país", o que o Álbum mostra ("Da região", "Do país" ou "As minhas"), a sensibilidade, "espécies em teste" e a luz vermelha, nas mesmas chaves `coaxo-...` do `localStorage` que o atual usa. Registra um service worker (o programa que fica entre o app e a internet), no mesmo endereço do atual, que guarda o app e o que já foi usado; ele não lê nem grava o que é da pessoa.

## Como rodar

Precisa do Node 24, versão 24.15 ou mais (`.nvmrc`). Os comandos rodam dentro desta pasta, `apps/web/`.

```
npm ci
npm run check
npm test
npm run build
npm run assemble
npm run e2e
npm run fidelity
```

| Comando            | Faz                                                                           |
| ------------------ | ----------------------------------------------------------------------------- |
| `npm ci`           | instala os pacotes nas versões anotadas                                       |
| `npm run dev`      | desenvolvimento em `/coaxo/`; antes, `bash iniciar.sh` na raiz, na porta 8000 |
| `npm run check`    | gera os tipos das rotas, roda o Biome (formato e lint) e confere os tipos     |
| `npm test`         | testes de unidade (Vitest), em `tests/`                                       |
| `npm run build`    | exporta o site para `out/`                                                    |
| `npm run assemble` | junta `out/` e as pastas compartilhadas do app atual em `_site/`, na raiz     |
| `npm run serve`    | serve `_site/` em http://127.0.0.1:4173/coaxo/                                |
| `npm run e2e`      | testes no navegador (Playwright), em `e2e/`, sobre `_site/` já montado        |
| `npm run fidelity` | compara o app novo com o atual, tela por tela, sobre `_site/` já montado      |

Na primeira vez, `npx playwright install chromium` baixa o navegador dos testes. Para usar um já instalado: `CANAL=chrome npm run e2e`. Se a porta 4173 estiver ocupada: `E2E_PORT=4180 npm run e2e`.

Nos testes do navegador o service worker fica bloqueado, porque atrás dele o Playwright deixa de ver parte dos pedidos. Só `offline.spec.ts` e `root-swap.spec.ts` o liberam (projeto `offline`, em `playwright.config.ts`). Para rodar só eles: `npx playwright test offline.spec root-swap.spec`. Neles a internet é cortada no servidor de teste (`e2e/switchable-site.ts`), porque o "sem internet" do navegador não alcança os pedidos do service worker.

## Comparar com o app atual (`fidelity`)

`npm run fidelity` abre o app novo (porta 4173) e o atual (porta 4174), faz as mesmas ações nos dois e compara imagem, texto, leitura de tela, animações, dados guardados, endereço e rolagem. Nenhuma cor de nenhum pixel pode diferir mais que 8. Para cada cena ficam, lado a lado, o atual, o novo e a diferença pintada, em `test-results/fidelity/`.

As cenas ficam em `e2e/fidelity/*.fidelity.ts`, um arquivo por entrega. Portas ocupadas: `FIDELITY_NEW_PORT=4581 FIDELITY_LEGACY_PORT=4582 npm run fidelity`. Para conferir o próprio comando, com o atual dos dois lados: `FIDELITY_NEW_SITE=legacy npm run fidelity`.

## Testar no computador, lado a lado

```
npm run serve
npm run serve -- --site legacy --port 4174
```

O primeiro comando abre o app novo em http://127.0.0.1:4173/coaxo/; o segundo, em outra janela, o atual em http://127.0.0.1:4174/coaxo/. Portas diferentes são endereços diferentes para o navegador: cada app tem os próprios dados.

**Ensaiar a troca** (quando a entrega ler ou gravar dados): abra o atual na porta 4173 (`npm run serve -- --site legacy`), guarde um registro, pare o servidor com Ctrl+C e rode `npm run serve` na mesma porta. Ao recarregar a página, aparece o novo, com os mesmos dados. E o contrário.

## Testar no celular

Para testar nos celulares, o app fica neste computador e um **túnel** (um endereço temporário na internet que aponta para cá) é aberto pelo programa `cloudflared`. Nada é publicado: desligou, sumiu.

1. **Antes da primeira vez:** instalar o `cloudflared` e pôr o teste no ar **pedem o sim de Arthur**. Sem ele, dá para fazer o passo 2 e ensaiar a troca (passo 5) no computador, mas não ligar o túnel (passo 3).
2. **Preparar:** no ramo `por-ordem-na-casa`, dentro de `apps/web/`:

   ```
   npm ci
   npm run build
   npm run assemble
   npm run serve
   ```
3. **Ligar o túnel,** em outra janela: `cloudflared tunnel --url http://127.0.0.1:4173`. Ele mostra um endereço novo a cada vez. Abrir esse endereço nos celulares, com `/coaxo/` no fim.
4. **Testar:** o que está em "QA em celular de verdade", na [spec geral](../../docs/specs/2026-12-31-site-novo/spec.md), e a lista de [`revisao-final.md`](../../docs/specs/2026-12-31-site-novo/revisao-final.md).
5. **Ensaiar a troca:** parar o servidor (Ctrl+C), ligar o app atual com `npm run serve -- --site legacy`, guardar registros, parar de novo e ligar o novo com `npm run serve`, na mesma porta. O túnel fica ligado, para o endereço não mudar.
6. **Encerrar:** desligar o túnel e o servidor (Ctrl+C nas duas janelas), conferir que o endereço não abre mais e anotar no PR os aparelhos, as versões, a data e o que falhou. **Não anotar o endereço nem dados pessoais:** o repositório é público.
7. **Limites:** não pede conta; o endereço muda a cada sessão, então o ícone instalado num dia não serve no outro; aceita até 200 pedidos ao mesmo tempo; não há garantia de ficar no ar. **Se pedir conta, cartão ou senha, parar e perguntar.**
8. **Nunca** servir a raiz do repositório nem `apps/fabrica/`: só `_site/` ou `apps/legacy/`, sempre pelo `npm run serve`.

## O que há aqui

| Onde                         | O quê                                                               |
| ---------------------------- | ------------------------------------------------------------------- |
| `src/app/`                   | a página, a 404 e o esqueleto (`layout.tsx`)                        |
| `src/frame/`                 | a moldura: faixa de cima, abas, voltar, folha e avisos              |
| `src/home/`                  | a primeira tela: a mata, a perereca e os olhos                      |
| `src/groups/`                | a página "Sapo, rã ou perereca?" e os desenhos dela (`figures/`)    |
| `src/nearby/`                | "Por perto": "Aqui" (`here/`), "Por país" (`country/`) e a busca    |
| `src/model/`, `src/region/`  | os modelos de canto e de lugar (num Web Worker) e a conta do lugar  |
| `src/listening/`             | o microfone, a sessão de escuta, o arquivo de som e o que se guarda |
| `src/name-check/`            | "Conferir um nome": a busca, o julgamento e o resultado             |
| `src/species/`               | as linhas de espécie e a página de cada uma (`page/`)               |
| `src/map/`, `src/photos/`    | o mapa da espécie; as fotos e o que se pede ao iNaturalist          |
| `src/storage/`               | o banco do aparelho (o mesmo do app atual)                          |
| `src/records/`, `src/album/` | "Registros" e cada registro; o "Álbum" e cada figurinha             |
| `src/backup/`                | "Importar um álbum": ler, conferir e gravar o arquivo exportado     |
| `src/certainty/`             | as porcentagens e as frases (`juntar.js` e `decisao.js`)            |
| `src/viewer3d/`              | os modelos em 3D (WebGL puro)                                       |
| `src/songs/`                 | os cantos e a folha dos tipos de canto                              |
| `service-worker/`            | o programa que faz abrir sem internet; vira o `sw.js`               |
| `src/offline/`               | registra o service worker; o botão que guarda a região              |
| `src/place/`                 | a folha do lugar: busca de cidade e GPS                             |
| `src/settings/`              | os Ajustes, a contagem de espécies e as listas de créditos          |
| `src/preferences/`           | o que a pessoa escolheu e a oferta de instalar                      |
| `src/styles/`, `src/lib/`    | cores, fontes, regras gerais, classes comuns e funções comuns       |
| `e2e/fidelity/`              | o comando que compara com o app atual                               |
| `scripts/assemble-site.ts`   | monta `_site/`, com o `sw.js` e a lista do que ele guarda           |
| `scripts/serve-site.ts`      | o servidor local, que imita os endereços do GitHub Pages            |
| `scripts/check-live-site.ts` | compara o site no ar com `_site/` (só a partir da troca)            |

## Regras

- **Modelos, fotos e cantos são de `apps/legacy/`.** O app novo usa os endereços de lá (`sharedUrl`), sem importar nem copiar. A montagem recusa, na saída do app novo, `.onnx`, `.wasm`, `.bin`, `.pac`, `.mp3`, arquivo com mais de 1 MB ou total acima de 10 MB.
- **De `apps/legacy/` só vão para `_site/`** as pastas `modelo`, `dados`, `cantos`, `fotos`, `fontes`, `icones`, `bichos3d` e `vendor` e o `manifest.webmanifest`. A montagem recusa qualquer diferença neles, e uma página do app novo com o nome de um deles.
- **Nenhuma página pode se chamar** como uma dessas pastas, nem `sw.js`.
- **Service worker:** `service-worker/worker.ts` não tem `import` nem `export` (é um programa clássico, como o do atual), nunca abre o banco, nunca recarrega a página e só apaga os caches `coaxo-app-...` antigos e os `coaxo-<número>` do atual.
- **Dados da pessoa:** o app novo vai ficar no mesmo endereço do atual e usar os mesmos dados. Siga "Dados guardados no navegador", na spec, antes de tocar neles.

## Publicação

O app novo não é publicado: o `publicar.yml` só envia `apps/legacy/`. A publicação dele é a entrega E13 (a troca na raiz), que terá spec própria.

`node scripts/check-live-site.ts` compara o site no ar com `_site/`. **Antes da E13 não use:** o site no ar é o atual, e tudo apareceria como diferença.
