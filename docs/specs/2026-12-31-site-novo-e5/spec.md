# E5: Por perto, com lugar, época e país

**Situação:** validada, pronta para desenvolver
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E3 (PR #19) e a E4 (PR #18), commit `275d5ab`. "Linhas" são de `apps/legacy/`, versão 10.2
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)

## Objetivo

Fazer o app novo usar o lugar que a pessoa escolheu: a lista "Aqui", com o que pode estar cantando ali nesta época; a lista "Por país"; a frase "Em (lugar), é esperada" e o ponto "você" na página da espécie; e "Sapos em (lugar)" na página dos grupos.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`, e a dúvida vira uma linha em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md).

## Fora do escopo

- **Guardar de verdade** com "Guardar tudo daqui para usar sem internet" (E6; o modelo da foto, na E9). O botão aparece, com aviso provisório.
- **O álbum (E7):** a marca de quem já foi encontrado e "Você já encontrou N". A E5 mostra o que o atual mostra com o álbum vazio.
- **O modelo do canto, `body[data-pronto]` e a primeira tela** (E8): "Preparando o ouvido do app…" continua, e "Quantas espécies o app reconhece" segue vazia.
- Bolinha de raridade nas linhas de registro e de álbum (E7 e E8) e a ordem por lugar em "Conferir um nome" (E11).
- Espécies ensinadas no aparelho (E12) e lugar da foto (E9).
- Corrigir defeito do site atual ou mudar texto sobre os bichos.

## Comportamento esperado

### Ao abrir o app

O app abre o modelo de lugar sozinho, com ou sem lugar escolhido, como o atual faz junto com os outros dois. Nada muda na primeira tela. Nesta spec, **modelo aberto** quer dizer: o modelo de lugar abriu e a primeira conta do lugar terminou. É o que `data-pronto` diz no atual.

### Aviso ao mudar o lugar (`mudarLugar`, linhas 394 a 398)

| Situação | Aviso |
| --- | --- |
| Modelo ainda abrindo | "Lugar escolhido: Recife, PE." ou "Sem lugar escolhido.", como hoje |
| Modelo aberto, escolheu um lugar | depois da conta: "Pronto: 53 anuros esperados em Recife, PE." |
| Modelo aberto, tirou o lugar | nenhum |

### Por perto, "Aqui"

1. **Sem lugar:** o convite de hoje, e "Escolher lugar" abre a folha do lugar.
2. **Com lugar e modelo ainda abrindo:** "Preparando a lista da sua região…", em `#conta`, e mais nada. Quem escolhe o lugar já nesta tela, com o modelo abrindo, continua vendo o convite até a conta terminar, como no atual.
3. **Com a lista pronta:** em `#conta`, "Em **Recife, PE**, em dezembro: 53 espécies esperadas e 13 incomuns." ("1 espécie esperada" no singular; "incomuns" nunca muda). Depois:
   - o botão "Guardar tudo daqui para usar sem internet";
   - os filtros "Todos", "Pererecas", "Rãs", "Sapos" e "Faltam no álbum";
   - até três blocos, e só os que têm alguém: "As mais prováveis agora" (as 12 primeiras esperadas), "Também vivem por aqui" (as outras esperadas) e "Incomuns por aqui", com "Podem aparecer, mas desconfie: confirme com mais cuidado."
4. **Cartão:** foto em círculo (ou olhos), nome popular e científico e, nas incomuns, a bolinha laranja com "incomum aqui". Tocar na foto ou no nome abre a espécie. O botão de ouvir só aparece quando há canto conferido e o cartão está chegando à tela.
5. **Filtro sem ninguém:** "Nenhuma espécie deste grupo por aqui."; em "Faltam no álbum", "Você já encontrou todas. Que coleção!". O filtro continua escolhido ao ir para "Todas" e voltar, até recarregar. A linha `#conta` fala sempre do total, não do filtro.
6. **Lugar sem nenhum anuro conhecido** (Nuuk, na Groenlândia): "0 espécies esperadas e 0 incomuns.", os filtros, a frase do item 5 e sem o botão de guardar.

### Por perto, "Por país"

- Aparece a lista de países, em ordem de nome, com quantos anuros há em cada um: "Brasil (1.217)". Conta quem é nativo e quem foi levado.
- **País de partida:** o último escolhido (`coaxo-pais`); senão, o do lugar; senão, Brasil. Se ele não está na lista, Brasil (é o caso da Islândia). É decidido uma vez, na primeira abertura: mudar o lugar depois não muda o país até recarregar.
- Escolher um país grava `coaxo-pais` e refaz a lista. Só abrir não grava nada.
- `#conta`: "1.217 anuros registrados. O app reconhece 525 pelo canto e 589 pela foto." ("1 anuro registrado").
- Ordem: as que o app reconhece pelo canto, por nome; as que só a foto reconhece; as outras.
- Buscar esconde a lista de países; apagar a busca a traz de volta.

### Quando a lista se refaz

Ao entrar pela aba, ao tocar num filtro, ao escolher país, ao buscar e **quando uma conta do lugar termina com Por perto na tela**, em qualquer dos três filtros e também no meio de uma busca. Ao voltar de uma espécie, não: fica como estava, **mesmo que o lugar tenha mudado lá**. É do atual.

### Página da espécie e página dos grupos

- **Espécie:** "Em Recife, PE, é esperada." (ou as outras três frases), e o ponto "você" no mapa e na legenda. Espécie que o app não reconhece pelo canto não tem a frase, mas tem o ponto. Vale o lugar de quando a página abriu: mudar o lugar com ela aberta não muda nada nela.
- **Grupos:** entre a história e "As famílias", "Sapos em Recife, PE", com até 12 esperadas do grupo, que rolam de lado. Tocar abre a espécie. Sem lugar, com o modelo abrindo ou sem ninguém do grupo, o bloco não aparece.

### Erros

| Caso | O que acontece |
| --- | --- |
| O modelo de lugar não abre, ou um arquivo da conta falta (`fichas`, `registros`, `mapa`) | Com lugar, "Aqui" fica em "Preparando a lista da sua região…". Nas telas da E5 não há outro aviso, como no atual. A frase de erro da primeira tela é da E8. O resto do app funciona |
| `outras.json` falta | Não atrapalha: só é lido quando há espécie que só a foto reconhece (`semCanto`), e hoje não há |
| Troca rápida de lugar | Só vale a última; a resposta antiga não aparece nem avisa |

## Desenho técnico

- **Modelo de lugar:** num Web Worker, com o `ort.mjs` e o `ort.wasm` de `vendor/ort/` e `modelo/lugar.onnx?v=<versao>` (`versao` de `especies.json`), com as opções de `ouvido.js` (linhas 7 a 10 e 44). Os endereços absolutos são montados na página e vão na mensagem. Uma tarefa por vez, na ordem de chegada. A E8 acrescenta as tarefas dela ao mesmo worker.
- **Sem pacote novo.** A spec geral previa `onnxruntime-web` só pelos tipos. Bastam três funções: os tipos são escritos à mão em `src/model/ort-types.ts`. `package.json` e lockfile não mudam.
- **Quando abre:** ao abrir o app, pelo `HeaderActions`, que está sempre montado. Abre uma vez; se falhar, só recarregando, como no atual.
- **A conta do lugar** (`verLugar`, `app.js` 83 a 88): lê o lugar, espera o modelo, pede as chances para a latitude, a longitude e a semana do ano, junta com os arquivos (`situacoesEm`) e guarda. Até terminar, vale a conta anterior. Se o lugar mudou no meio, refaz para o lugar de agora. Nenhum pedido sai do aparelho com o lugar.
- **Marca provisória:** `body[data-place-ready]`, posta quando o modelo fica aberto. Serve aos testes. A E8 a troca por `data-pronto`.
- **`#conta`, listas e cartões são um retrato:** `NearbyScreen` guarda, em cada lista, o lugar e as espécies daquele momento. É isso que faz "voltar" mostrar a lista antiga.
- **Lista refeita é lista nova:** os cartões são montados de novo (`key`), como no atual, que reescreve tudo. O foco sai do filtro tocado.
- **Álbum:** `album: ReadonlySet<string>`, vazio até a E7.

## Partes e contratos

**Ordem:** P1 → P2, P3 e P4 ao mesmo tempo → P5. Um ramo para cada parte, a partir do ramo da E5. A P1 cria os arquivos de fronteira, com a assinatura final e um miolo simples que funciona; depois cada arquivo tem um dono. Mudar contrato passa pelo coordenador.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | Modelo de lugar, conta do lugar, bolinha e a montagem de Por perto | `src/model/`, `src/region/`, `src/nearby/NearbyScreen.tsx`, `src/frame/HeaderActions.tsx`; `tests/model/`, `tests/region/`; `e2e/region.spec.ts`, `e2e/preferences.spec.ts`; **só na P1:** os trechos citados de `src/styles/`, `src/settings/RarityLegend*`, `src/settings/settings.tokens.css`, `src/species/page/SpeciesPage.tsx` e `e2e/fidelity/conditions.ts` | validação |
| P2 | "Aqui": textos, filtros e cartões | `src/nearby/here/`, `tests/nearby/here/`, `e2e/here.spec.ts` | P1 |
| P3 | "Por país" | `src/nearby/country/`, `tests/nearby/country/`, `e2e/country.spec.ts` | P1 |
| P4 | Aviso do lugar, página da espécie e página dos grupos | `src/place/`, `src/species/SpeciesScreen.tsx`, `src/groups/`; `tests/place/`, `tests/groups/`; `e2e/place.spec.ts`, `e2e/species-page.spec.ts`, `e2e/map.spec.ts`, `e2e/groups.spec.ts` | P1 |
| P5 | Juntar e provar | `e2e/fidelity/e5.fidelity.ts`, `e2e/nearby.spec.ts`, `apps/web/README.md`, a linha de `apps/web/` no `CLAUDE.md`, `revisao-final.md`; e consertos, em qualquer arquivo da E5 | P2, P3 e P4 |

P2, P3 e P4 não têm arquivo em comum. Nenhuma delas muda `NearbyScreen.tsx`: se precisar, é contrato. `e2e/nearby.spec.ts` perde na P1 só o teste do provisório e é completado na P5.

Todas as partes leem esta spec, "Modo autônomo e fidelidade" da spec geral, "Regras de porte" da E2 e o `ESTILO.md`. Os testes no navegador usam `e2e/fake-internet.ts`.

### P1: modelo, conta do lugar e montagem

**Ler:** `ouvido.js` 1 a 46, 66 a 71 e 91 a 100; `catalogo.js` 54 a 77; `lugar.js` 1 a 5; `app.js` 39 a 90, 119, 142, 143, 308 a 336, 394 a 398 e 504 a 511; `juntar.js` 13; `estilo.css` 95 a 97; em `apps/web/`, `src/nearby/`, `src/lib/` (`app-species`, `regions`, `app-data`, `site-paths`), `src/preferences/preferences.ts`, `src/frame/HeaderActions.tsx`, `src/settings/RarityLegend*`, `e2e/preferences.spec.ts`, `e2e/fidelity/conditions.ts`, `tests/species/legacy-species.ts`.

```ts
// src/model/model-client.ts. The page side of worker.ts
export function openModel(): Promise<void>;                     // once; a failure lasts until reload
export function placeChances(at: { lat: number; lon: number; week: number }):
  Promise<(number | null)[]>;                                   // one per species; null: not in the map

// src/region/week.ts
export function weekOfYear(date?: Date): number;                // semanaDoAno(): 48 weeks, 4 a month

// src/region/situations.ts
export type Situation = 'esperada' | 'rara' | 'longe' | 'fora'; // moves from SpeciesPage.tsx
export function situationsAt(species: AppSpecies[], place: Place,
  chances: (number | null)[] | null): Promise<Situation[]>;     // situacoesEm()

// src/region/region.ts. verLugar(), daqui() and situacoes[i]
export type Here = { species: AppSpecies; situation: 'esperada' | 'rara' };
export type Region = { place: Place; here: Here[];              // the most likely first
  situations: ReadonlyMap<string, Situation> };
export function startRegion(): void;                            // opens the model, then the first count
export function isRegionReady(): boolean;                       // the "pronto" of the current app
export function readRegion(): Region | null;
export function updateRegion(): Promise<Region | null>;         // null: no place, or a newer choice won
export function onRegionChange(listener: () => void): () => void; // also when it becomes null

// src/region/RarityMark.tsx. raro() of app.js and the same mark of the cards; nothing for "esperada"
export function RarityMark(props: { situation: Situation | null; as?: 'em' | 'span' }): ReactNode;

// src/nearby/here/ (P2)
type HereProps = { place: Place; here: Here[]; album: ReadonlySet<string> };
export type GroupFilter = 'todos' | 'Perereca' | 'Rã' | 'Sapo' | 'faltam';
export function HereCount(props: HereProps): ReactNode;         // what goes inside #conta
export function HereList(props: HereProps & { group: GroupFilter;
  onGroup(group: GroupFilter): void }): ReactNode;              // what goes inside #perto
export function KeepRegion(props: { place: Place; here: Here[] }): ReactNode; // #guardar-fotos

// src/nearby/country/ (P3)
export type CountryOption = { code: string; name: string; count: number };
export function countryOptions(world: World): CountryOption[];
export function firstCountry(options: CountryOption[]): Promise<string>;
export function listCountry(code: string, lists: NearbyLists): { items: NearbyItem[]; text: string };
export function CountryPicker(props: { options: CountryOption[]; value: string;
  onChange(code: string): void }): ReactNode;                   // <select id="pais">
```

- **`NearbyScreen` já sai da P1 com tudo ligado:** quando refazer a lista, o retrato, o filtro de grupo, o país escolhido, "Escolher lugar" com `usePlaceSheet()` e "Preparando a lista da sua região…". As partes P2 e P3 só trocam o miolo das peças.
- **Ordem de `here`** (`daqui`, `app.js` 90): a chance mais 1 se é esperada, da maior para a menor; empate fica na ordem de `loadAppSpecies()`.
- **Bolinha:** `.dot` e as duas cores saem de `src/settings/` para `controls.module.css` e `tokens.css`, sem mudar valor. `RarityLegend` passa a usá-las.
- **`conditions.ts`:** com `model: 'ready'`, espera `body[data-pronto], body[data-place-ready]`. É a única mudança no comando.
- **Cuidado com `e2e/preferences.spec.ts`:** ele segura `lugar.onnx` sem responder e espera `networkidle`. O app novo agora pede esse arquivo ao abrir, e a espera pode não acabar. Espere o React ligar, como `openApp` faz em `conditions.ts`.

**Pronto quando:**

- `weekOfYear` dá o mesmo que `semanaDoAno` para os 366 dias de um ano bissexto.
- `situationsAt` e a ordem de `here` são iguais às do atual, espécie por espécie, nos 15 casos da tabela abaixo, com as chances do `lugar.onnx` de verdade. O modelo abre no Vitest com o `ort.mjs` do atual e o `ort.wasm` em `wasmBinary` (conferido). E também sem chances (`null`) e com 200 pontos sorteados com semente fixa.
- No navegador, `placeChances` dá os mesmos números do teste acima para Recife; nenhum pedido sai da própria origem.
- Trocar de lugar duas vezes seguidas deixa a conta do segundo; escolher outro enquanto o modelo abre, também.
- Com `lugar.onnx` falhando: nenhuma tela quebra, e "Aqui" mostra "Preparando…".
- Escolher lugar com Por perto aberta refaz a lista; numa espécie, não, e "voltar" mostra a antiga.
- O `fidelity` da E2, da E3 e da E4 passa sem mudar cena.

**Medido no site atual** em 01/01/2027, com o modelo de verdade e a semana 48 (fim de dezembro):

| Lugar | Esperadas | Raras | O que cobre |
| --- | --- | --- | --- |
| Recife (-8.05, -34.9) | 53 | 13 | o caso comum |
| Recife, em 15 de junho (semana 23) | 52 | 14 | a época muda a lista |
| Manaus (-3.1, -60.02) | 37 | 44 | mais raras que esperadas; 26 sem canto no app |
| São Paulo (-23.55, -46.63) | 98 | 60 | lugar bem estudado; todos os blocos |
| Campinas (-22.9, -47.06) | 95 | 60 | outro ponto bem estudado |
| Bogotá (4.61, -74.08) | 13 | 5 | fora do Brasil |
| Lisboa (38.72, -9.14) | 8 | 3 | lista com menos de 12 esperadas |
| Nairóbi (-1.29, 36.82) | 13 | 5 | África |
| Tóquio (35.68, 139.69) | 4 | 2 | longitude leste, lista curta |
| Townsville (-19.26, 146.8) | 21 | 10 | Austrália |
| Honolulu (21.3, -157.85) | 6 | 0 | só espécies levadas, sem bloco de incomuns |
| Reykjavik (64.15, -21.94) | 0 | 0 | país sem anuro em `mundo.json` |
| Nuuk (64.17, -51.73) | 0 | 0 | lista vazia |
| Meio do Atlântico (-30, -20) | 13 | 0 | nenhum país: defeito do atual, copiado |
| Antártida (-77.8, 166.7) | 13 | 0 | o mesmo |

### P2: "Aqui"

**Ler:** `perto.js` inteiro; `app.js` 153 a 159, 362 a 369, 500 e 504; `cantos.js` 23 e 24; `estilo.css` 116 a 124, 180 a 188, 260 e 262; `testes/testar_app.mjs` 67 e 136; em `apps/web/`, `src/species/Portrait.tsx` e `use-near-in-order.ts`, `src/songs/SongButton.tsx` e `song-data.ts`, `src/nearby/nearby.module.css`, `src/styles/controls.module.css`.

- **Filtro por grupo é igualdade exata:** "Sapos" não mostra quem é "Sapinho", nem "Rãs" quem é "Rãzinha". É do atual.
- **Botão de ouvir:** antes, fica no lugar dele o `<span data-ouvir-de>`, com largura zero. `loadMainSong`; sem canto, nada aparece.
- **Ordem de chegada das fotos:** use `useNearInOrder`, como `Portrait`, para o pedido ao iNaturalist sair na mesma ordem. O cartão leva a classe `bicho`, que faz `Portrait` usar a foto maior.
- **`KeepRegion`:** escondido se não há espécie ou se o navegador não tem `caches`. Diz "Guardado para usar sem internet" se `coaxo-fotos` tem o nome do lugar (só lê), senão "Guardar tudo daqui para usar sem internet". Tocar mostra `NOT_MIGRATED_MESSAGE`. Fica em arquivo próprio: a E6 só mexe nele, e a E7, nos outros.
- **Marca `tem` e "Você já encontrou N.":** escritas já, com `album`, e provadas por teste de unidade com um álbum de mentira.

**Pronto quando:** para os 15 casos e os 5 filtros, com álbum vazio e com 3 espécies, o HTML é o de `perto.js`, fora os nomes de classe de estilo; os 12 meses saem com o nome certo; tocar na foto e no nome abre a espécie; o canto toca e para; passa no app novo o trecho 67 do roteiro.

### P3: "Por país"

**Ler:** `app.js` 308 a 349; `index.html` 47 a 60; `estilo.css` 115; `testes/testar_app.mjs` 68; em `apps/web/`, `src/nearby/search.ts`, `src/lib/world.ts`, `src/lib/regions.ts`, `src/preferences/preferences.ts`.

- **Conta do país:** `mundo.json`, nativas e levadas, sem contar duas vezes a mesma espécie.
- **Ordem:** nomes com `localeCompare(…, 'pt')`; nas que o canto não reconhece, primeiro as da foto, sem mudar a ordem do arquivo dentro de cada parte.
- `firstCountry` lê `coaxo-pais`, depois `findRegion` do lugar, depois `BR`. Falha de `findRegion`: o atual para e deixa a lista sem conteúdo. Aqui, vale `BR`.

**Pronto quando:** `countryOptions` e `listCountry` dão o mesmo que o atual para os 204 países; o país de partida está certo com país guardado, só com lugar, sem nada e com lugar na Islândia; escolher grava, recarregar mantém e **o site atual, na mesma porta, abre com esse país, e o contrário também**; a lista cresce ao rolar; passa no app novo o trecho 68.

### P4: aviso, página da espécie e página dos grupos

**Ler:** `app.js` 354 a 358 e 393 a 398; `pagina.js` 91, 108 e 125; `mapa.js` 15 a 24 e 59; `grupos.js` 98 a 113; `estilo.css` 136 e 175; em `apps/web/`, `src/place/PlaceSheet.tsx`, `src/species/SpeciesScreen.tsx`, `src/species/page/SpeciesPage.tsx`, `src/groups/OneGroup.tsx`, `GroupsScreen.tsx` e `group-of.ts`, `e2e/place.spec.ts`.

- **Lugar:** `PlaceSheet` segue a tabela "Aviso ao mudar o lugar". Ordem do atual: guardar, trocar o nome, fechar a folha, avisar. Com o modelo aberto, o aviso sai depois de `updateRegion()`, e só se ela devolver uma conta. Com o modelo abrindo, não chama nada: `startRegion` lê o lugar de agora quando chegar a vez.
- **Espécie:** `SpeciesScreen` guarda o lugar e a situação junto com a visita (`setBuilt`) e passa os dois a `SpeciesPage`, que já os mostra. Não espera a conta: se ela não terminou, a frase não aparece nessa visita.
- **Grupos:** `OneGroup` lê a conta uma vez, ao ser montado. Só esperadas, com `groupOf`, que junta "Sapinho" a "Sapo", ao contrário do filtro de Por perto. Nome popular, ou o científico em itálico. Foto de 88 px.
- **`e2e/place.spec.ts`** espera hoje "Lugar escolhido: ...". Segure `lugar.onnx` nesses testes e acrescente os do modelo aberto.

**Pronto quando:** os três casos da tabela de avisos têm teste, e também por GPS; as quatro frases de situação aparecem, cada uma numa espécie, com o lugar em Recife; "você" aparece no mapa e na legenda; mudar o lugar com a espécie aberta não muda a página, e a visita seguinte muda; "Sapos", "Rãs" e "Pererecas em (lugar)" têm as mesmas espécies do atual, na mesma ordem, em Recife e em Lisboa; sem lugar, a página dos grupos é a de hoje.

### P5: juntar e provar

**Ler:** esta spec, os relatos das partes, `e2e/fidelity/harness.ts`, `conditions.ts` e `e4.fidelity.ts`, e "Como as cenas da E4 são medidas", em `revisao-final.md`.

**Cenas de `e5.fidelity.ts`,** em 390×844 e 1280×800. O lugar é escolhido pela folha, nos dois lados.

*Com o modelo pronto (`model: 'ready'`):*

- "Aqui" em Recife até o fim, em Manaus e em Lisboa; cada filtro em Recife; "Sapos" em Honolulu e em Nuuk (GPS de mentira);
- o aviso "Pronto: ..." ao escolher; tirar o lugar, sem aviso, com a lista voltando ao convite;
- um cartão com canto tocando; foco e mouse em cartão, botão de ouvir, filtro e "Guardar tudo daqui";
- mudar o lugar com "Todas" e com uma busca na tela; mudar o lugar numa espécie e voltar para a lista;
- uma espécie de cada situação, em Recife, até o fim; uma que só a foto reconhece; o mapa do mundo com "você";
- as três páginas de grupo em Recife, até o fim;
- "Aqui" em 320×568, 700×900, 844×390, com luz vermelha, sem internet e com animações.

*Com o modelo carregando:*

- escolher o lugar em Por perto (o convite fica); sair e voltar ("Preparando a lista da sua região…"); espécie e grupo com lugar escolhido;
- "Por país" no Brasil, em Portugal, num país com 1 anuro (Mônaco) e com o lugar em Bogotá; buscar e apagar a busca; foco na lista de países; rolada.

**Medidas:** use as mesmas condições da E4 (opções do navegador, janela de 1 s, `fotos.json` antes). Se precisar das funções dela, passe-as para um arquivo ao lado, sem mudar cena. Não aumente a tolerância nem esconda pedaço. O `fidelity` não abre o `<select>`, que é desenhado pelo sistema: as opções são comparadas por texto.

**Não se compara:** tocar em "Guardar tudo daqui", provisório até a E6; a primeira tela com o modelo pronto, que é da E8.

**Pronto quando:** o aceite abaixo passa inteiro, com tudo de verdade.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` (E2 a E5) passam, com o resultado no PR. `testar_regras.mjs` e `testar_app.mjs` também; se este falhar, a saída inteira vai para o PR antes de repetir.
2. Passam no app novo os trechos 67 e 68 do roteiro, inteiros.
3. Nenhuma cena com tolerância maior ou pedaço escondido. Os revisores abriram todos os pares.
4. O revisor de funcionalidade percorreu `perto.js`, `situacoesEm` e os trechos citados de `app.js`, `ouvido.js` e `grupos.js`, procurando estado sem teste.
5. No aparelho, a E5 só grava `coaxo-pais`, e só quando a pessoa escolhe um país. Nenhum banco nem cache é criado.
6. O lugar não sai do aparelho: os únicos pedidos para fora são os que a E4 já faz ao iNaturalist e ao GBIF, sem o ponto da pessoa.
7. O PR não muda `apps/legacy/`, `testes/`, `.github/`, `apps/web/scripts/`, `package.json`, o lockfile, `src/frame/` (fora `HeaderActions.tsx`) nem `harness.ts`.
8. Depois da E5, em `src/nearby/` o provisório aparece só em `KeepRegion`.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| A lista dizer que um bicho vive onde não vive, ou o contrário | Contas copiadas, comparadas espécie por espécie com o modelo de verdade |
| O app novo baixar uns 20 MB ao abrir (modelo de lugar e o programa que o roda) | O atual já baixa isso e mais o modelo do canto. Nada é publicado até a E13 |
| Testes antigos ficarem lentos ou falharem às vezes, porque agora há um modelo abrindo | P1 roda todos os testes no navegador. Quem depende do estado segura `lugar.onnx` ou espera `data-place-ready`; nunca uma espera por relógio |
| P2, P3 e P4 precisarem mudar `NearbyScreen` | A P1 já liga tudo. Mudar contrato passa pelo coordenador |
| E6 e E7, que correm juntas depois, disputarem Por perto | `KeepRegion` é da E6; `album` e os cartões, da E7 |
| Muitas cenas com os três modelos do atual abrindo | Só as que precisam usam `model: 'ready'` |
| Mostrar o ponto exato de espécie ameaçada | Nada novo é mostrado: os lugares do modelo já vêm arredondados, e a lista não diz onde foi a gravação |

## Dúvidas e respostas

Nada em aberto. O que o site atual resolveu está em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md), nas linhas da E5.
