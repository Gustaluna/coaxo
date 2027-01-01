# E3: lugar e Ajustes (e a base comum da E3 e da E4)

**Situação:** validada, pronta para desenvolver
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E2 (PR #15), commit `368ca09`. "Linhas" são de `apps/legacy/`, versão 10.2
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)

## Objetivo

Ligar os dois botões do alto do app novo: escolher o lugar (GPS ou cidade) e Ajustes, com as preferências guardadas como no site atual. E entregar antes, numa parte pequena, o que a E3 e a [E4](../2026-12-31-site-novo-e4/spec.md) usam, para as duas correrem ao mesmo tempo.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`, e a dúvida vira uma linha em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md).

## Ordem com a E4

```
BC (base comum, PR próprio) ──► E3 (P1 → P2 e P3 → P4)
                            └─► E4 (P1 → P2 a P6 → P7)
```

- **A BC vai primeiro, sozinha,** e é juntada em `por-ordem-na-casa`. A E3 e a E4 saem dela em ramos separados.
- **Depois da BC, nenhum arquivo de código é das duas.** A E3 não importa nada da E4, nem o contrário. A E5 liga as duas.
- **Três textos são das duas:** `apps/web/README.md`, a linha de `apps/web/` no `CLAUDE.md` e `revisao-final.md`. Cada entrega só mexe neles na última parte, depois de trazer `por-ordem-na-casa` para o seu ramo. Quem for juntada em segundo lugar resolve o encontro e repete `check`, `test`, `build`, `assemble`, `e2e` e `fidelity`.
- **`package.json` e lockfile:** nenhuma das duas muda. Não há pacote novo.

## Fora do escopo

- Saber que espécies são esperadas no lugar, o aviso "Pronto: N anuros esperados em..." e a tela Por perto (E5).
- O texto da primeira tela que muda com o lugar (`#dica`): só aparece com o modelo aberto (E8).
- "Onde foi tirada?", a mesma folha para o lugar da foto (E9).
- "Pare a escuta antes de trocar de lugar." (E8).
- O que abre em "O que eu ensinei" (E12) e em "Exportar meu álbum" (E10). "Importar um álbum" (E7b). Os dois botões que já existem ficam à vista, com o aviso provisório.
- Usar a sensibilidade e "espécies em teste" para decidir o que foi ouvido (E8). Aqui só se escolhe e guarda.
- Ler ou gravar o banco, criar cache ou service worker.
- Corrigir defeito do site atual.

## Comportamento esperado

1. **Botão do lugar:** mostra o nome guardado ou "Escolher lugar", este aceso em dourado (`data-falta`).
2. **Folha "Onde você está?":** "Usar minha localização", o campo de cidade e, se já há lugar, "Não usar lugar".
3. **Busca de cidade:** a partir de 2 letras, sem ligar para acentos, até 8 cidades: primeiro as que começam com o texto, depois as que o contêm. Nada achado (ou uma letra só): "Não achei. Tente uma cidade maior por perto." Campo vazio: nada.
4. **Escolher:** fecha a folha, troca o nome no alto, guarda e avisa "Lugar escolhido: Recife, PE." Ao tirar o lugar: "Sem lugar escolhido." São os avisos do site atual enquanto o modelo não abriu, que é o estado do app novo até a E8.
5. **GPS:** o botão apaga e diz "Procurando…". Achou: fecha a folha, arredonda o ponto em duas casas e dá o nome da cidade mais perto (menos de 25 km), "Perto de ..." (menos de 120 km) ou as coordenadas, com ponto, como no atual ("3.1° S, 60.0° O"). Não achou: a folha abre de novo, com "Não consegui sua localização. Busque a cidade mais perto."
6. **Ajustes:** tudo o que `folhaAjustes` escreve, na mesma ordem. Trocar a sensibilidade redesenha a folha do alto, com as dobras fechadas.
7. **Luz vermelha:** acende na hora e continua acesa ao recarregar.
8. **"Quantas espécies o app reconhece":** no site atual, os números só aparecem depois que o modelo abre. Aqui a dobra fica vazia até a E8, e a conta já fica pronta e provada.
9. **"Instalar no celular":** só aparece quando o navegador oferece (`beforeinstallprompt`), como no atual.
10. **"Quem gravou os cantos" e "Quem tirou as fotos":** listas que crescem ao rolar. Sem o arquivo: "Não consegui abrir a lista. Tente com internet."

## Desenho técnico

- **Preferências:** `localStorage`, chaves `coaxo-lugar`, `coaxo-sensibilidade`, `coaxo-vermelha`, `coaxo-teste` e `coaxo-pais`, em JSON, com os mesmos valores e a mesma ordem de campos (`{"nome","lat","lon"}`). Lidas uma vez, ao abrir; gravadas só quando a pessoa muda. Valor ausente, `null` ou estragado vale o padrão: lugar e país `null`, `"normal"`, vermelha `false`, teste `true`. Se o navegador não deixar gravar, a escolha vale até fechar, sem aviso. Tirar o lugar grava `null`, não apaga a chave. `pais` aqui só é lida; quem grava é a E5.
- **Página exportada:** sai com os padrões ("Escolher lugar" aceso). O nome guardado entra quando o código liga, como no atual. Use `useSyncExternalStore` com os padrões no lado do servidor, para o React não reclamar de diferença.
- **Modelo aberto:** `whenModelReady()` espera `body[data-pronto]`, a marca que o site atual já usa. A E8 só precisa pôr a marca. Nada nesta entrega a põe.
- **Versão:** `APP_VERSION = '11.0, em construção'`. É o primeiro número acima do 10.2 do site no ar; a E13 confirma o número e troca "em construção" pela data. Aparece como "Versão 11.0, em construção".
- **Avisos provisórios:** "O que eu ensinei" e "Exportar meu álbum" fecham a folha e mostram `NOT_MIGRATED_MESSAGE`.
- **Recado por trás da folha:** a folha aberta cobre o recado, no atual e aqui. Não mudar.

## BC: a base comum da E3 e da E4

**Um implementador, um PR próprio para `por-ordem-na-casa`, com os 2 OKs.** O que aparece na tela não muda.

**Ler:** esta spec; "Partes" da E4; `catalogo.js` 1 a 54; `app.js` 23 a 37, 67 a 80, 137, 280, 310 a 315; `foto.js` (`asDaFoto`); `fotos.js` 5, 13 e 14; `decisao.js` (`poucasAmostras`); em `apps/web/`, `src/lib/`, `src/groups/page-data.ts`, `src/songs/SongCredit.tsx`, `tests/lib/`, `e2e/frame.spec.ts`, `e2e/viewer3d.spec.ts` e `e2e/home.spec.ts`.

**Arquivos (dono):** `src/lib/`, `tests/lib/`, `src/styles/tokens.css`; e, só nesta parte, os trechos citados abaixo de `src/groups/`, `src/songs/SongCredit.tsx`, `src/home/home.tokens.css` e `e2e/`.

**Contrato:**

```ts
// src/lib/text.ts
export function withoutAccents(text: string): string;      // semAcento()
export function toSearchKey(text: string): string;         // chaveNome()
export function formatCount(count: number): string;        // milhar(); moves from groups/page-data.ts

// src/lib/place.ts. The fields are those of "coaxo-lugar": not translated
export type Place = { nome: string; lat: number; lon: number };

// src/lib/world.ts. dados/mundo.json; replaces the smaller World of groups/page-data.ts
export type WorldSpecies = [sci: string, family: number, status: number, countries: string,
  introduced: string, amphibiaWeb: number];
export type World = { familias: string[]; situacoes: string[]; paises: Record<string, string>;
  especies: WorldSpecies[] };
export function loadWorld(): Promise<World>;

// src/lib/regions.ts. abrirContornos(), ondeFica() and km()
export type Outline = { points: Float32Array; box: [west: number, south: number, east: number,
  north: number] };
export function loadOutlines(): Promise<{ countries: Map<string, Outline[]>;
  states: Map<string, Outline[]> }>;
export function findRegion(lat: number, lon: number): Promise<{ country: string | null;
  state: string | null }>;
export function distanceKm(latA: number, lonA: number, latB: number, lonB: number): number;

// src/lib/app-species.ts: the same list and order as today, with the rest of montarEspecies()
export type Taught = { aqui: boolean; am: number; gravacoes: number; noites: number; antes: number;
  uma: boolean; teste?: { acertou: number; de: number }; creditos: string[] };
export type AppSpecies = { /* the fields of E2, plus */ inat?: number; gbif?: number; pa?: string;
  intro?: string; pontos?: [number, number][]; gravada?: [number, number][]; trocado: boolean;
  ensinada?: Taught };
export function isInTesting(species: AppSpecies): boolean; // emTeste(): fewer than 10 samples

// src/lib/photo-species.ts. asDaFoto(): modelo/olho.json; a failure gives an empty set, retried later
export function loadPhotoSpecies(): Promise<Set<string>>;

// src/lib/photo-credits.ts. LICENCAS, credito() and paginaDaFoto() of fotos.js
export const LICENSES: Record<string, string>;
export function photoCredit(photo: { autor: string; lic: string }): string;
export function photoPage(id: number): string;

// src/lib/GrowingList.tsx. encher(): 60 at a time, with the empty <li class="fim"> 2400 px ahead
export function GrowingList<T>(props: { items: T[]; itemKey(item: T): string;
  renderItem(item: T): ReactNode } & HTMLAttributes<HTMLUListElement>): ReactNode;
```

Lista nova (`items` diferente) recomeça dos primeiros 60. `SongCredit` e a página dos grupos passam a usar o que foi para `src/lib/`.

**Pendências da E2 (PR #15) resolvidas aqui:**

| Pendência | O que fazer |
| --- | --- |
| Prazo de dois testes de `viewer3d.spec.ts` (o de arrastar e o de "menos movimento") | Esperar a cena pronta com prazo de 30 s, como `settled` já faz, e não com os 5 s do padrão |
| Nome de "with less motion, a drag does not keep spinning", que não arrasta nada | Fazer o teste arrastar e conferir que, ao soltar, o modelo não continua girando |
| Sem teste do intervalo de redesenho da mata | Com o relógio do Playwright: nada redesenhado antes dos 140 ms da última mudança, uma vez depois |
| `--sapo`, `--ra` e `--perereca` definidas três vezes | Uma vez, em `tokens.css`; saem de `home.tokens.css`, `groups.tokens.css` e `figures.tokens.css` |
| `fidelity` não compara arquivos baixados | Não é aqui: entra na **E10** (veja abaixo) |

**E para a E3 e a E4 não disputarem testes:** a internet de mentira (`fakeAnswer`, em `e2e/fidelity/conditions.ts`) vai para `e2e/fake-internet.ts`, igual, para os testes da E4 também usarem. O que `e2e/frame.spec.ts` confere com `#abrir-lugar` e `#abrir-ajustes` passa para `e2e/header.spec.ts`, que fica da E3. O teste do tempo do aviso passa a usar só "Mais".

**Pronto quando:**

- `check`, `test`, `build`, `assemble`, `e2e` e `fidelity` passam, sem mudar nenhuma cena de `e2.fidelity.ts`.
- `loadAppSpecies` dá a mesma lista que `montarEspecies`, comparada por inteiro, com os campos novos.
- `findRegion` dá o mesmo que `ondeFica` para todas as cidades de `cidades.json`; `loadOutlines`, os mesmos números que `abrirContornos`.
- `GrowingList` sai com os primeiros 60 itens e o `<li class="fim">` no HTML (Vitest); com 60 ou menos, sem o `fim`. Crescer ao rolar é provado no navegador por quem a usa: E3-P3 e E4-P2.
- As três cores aparecem definidas uma vez só.

## Partes e contratos da E3

**Ordem:** P1 → P2 e P3 ao mesmo tempo → P4. A P1 cria os arquivos de fronteira, com a assinatura final e um miolo simples; depois cada pasta tem um dono.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | Preferências, botões do alto, luz vermelha | `src/preferences/`, `src/frame/HeaderActions.tsx`, `src/lib/model-ready.ts`, `src/lib/app-version.ts`, `tests/preferences/`, `e2e/header.spec.ts`, `e2e/preferences.spec.ts`; primeira versão de `src/place/` e `src/settings/` | BC juntada |
| P2 | Folha do lugar | `src/place/`, `tests/place/`, `e2e/place.spec.ts` | P1 |
| P3 | Folha de Ajustes, contagem e créditos | `src/settings/`, `tests/settings/`, `e2e/settings.spec.ts` | P1 |
| P4 | Juntar e provar | `e2e/fidelity/e3.fidelity.ts`, os três textos comuns; e consertos, em qualquer arquivo da E3 | P2 e P3 |

Todas as partes leem esta spec, "Modo autônomo e fidelidade" da spec geral, "Regras de porte" da E2 e o `ESTILO.md`.

### P1: preferências e botões do alto

**Ler:** `app.js` 30 a 34, 393 a 398, 474, 475, 488 e 516; `estilo.css` 30, 31 e 249; `src/frame/HeaderActions.tsx`, `red-light.css`, `sheet.tsx` e `toast.tsx`.

```ts
// src/preferences/preferences.ts. The names are those of the "coaxo-..." keys
export type Preferences = { lugar: Place | null; sensibilidade: 'baixa' | 'normal' | 'alta';
  vermelha: boolean; teste: boolean; pais: string | null };
export function usePreferences(): Preferences;
export function readPreferences(): Preferences;
export function savePreference<K extends keyof Preferences>(name: K, value: Preferences[K]): void;

// src/preferences/install-offer.ts: keeps the "beforeinstallprompt" event until it is used
export function useInstallOffer(): (() => void) | null;

// src/lib/model-ready.ts
export function whenModelReady(): Promise<void>;
// src/lib/app-version.ts
export const APP_VERSION: string;

// src/place/use-place-sheet.tsx and src/settings/use-settings-sheet.tsx
export function usePlaceSheet(): () => void;
export function useSettingsSheet(): () => void;
```

`HeaderActions` fica sempre montado: é ele que liga e desliga `data-vermelha` em `<html>` e que começa a ouvir `beforeinstallprompt`. Deixa de usar `NOT_MIGRATED_MESSAGE`.

**Pronto quando:** cada valor padrão, `null`, texto estragado e `localStorage` proibido têm teste; abrir o app não grava nada (`new-app.spec.ts` continua igual); **nos dois sentidos, na mesma porta** (com `startSiteServer`, como em `root-swap.spec.ts`): o atual grava lugar, sensibilidade, teste e luz vermelha e o novo mostra; o novo grava e o atual mostra, com os textos do `localStorage` idênticos.

### P2: folha do lugar

**Ler:** `lugar.js`; `app.js` 393 a 409 e 468 a 472; `estilo.css` 238 a 242; `testes/testar_app.mjs` 48 e 51.

```ts
// src/place/cities.ts
export function searchCities(text: string): Promise<Place[]>;            // buscarCidade()
export function placeName(lat: number, lon: number): Promise<string>;    // nomeDoPonto()
```

- Resposta de uma busca antiga não cobre a nova. Falha ao baixar `cidades.json` na busca conta como nada achado; no GPS, dá as coordenadas.
- O campo de busca é redesenhado junto com a folha: abrir de novo começa vazio.
- GPS com `{ timeout: 15000, maximumAge: 3600000 }`. **Comportamento a copiar:** se a pessoa fechar a folha enquanto o GPS procura, a resposta ainda vale; se ele falhar, a folha abre de novo.

**Pronto quando:** `searchCities` e `placeName` dão o mesmo que as do atual para uma lista de textos (com acento, maiúscula, uma letra, parte do nome, cidade repetida em países diferentes) e de pontos (perto, a menos de 120 km, no mar, nos quatro hemisférios); GPS aceito, recusado e folha fechada no meio têm teste no navegador; passam no app novo os trechos 48 e 51 do roteiro.

### P3: Ajustes

**Ler:** `app.js` 31, 143, 410 a 449, 459, 463 a 467 e 475; `juntar.js` (`RARIDADE`); `estilo.css` 96, 97, 116 a 121, 139 a 141; `testes/testar_app.mjs` 80 e 81; `modelo/CREDITOS-cantos.txt`, começo.

```ts
// src/settings/species-count.ts. contarEspecies(), without the DOM
export type SpeciesCounts = { countryName: string;
  song: { total: number; country: number; wellKnown: number; single: number };
  photo: { total: number; country: number };
  either: { total: number; world: number; country: number; countryWorld: number } };
export function countSpecies(country: string): Promise<SpeciesCounts>;
// src/settings/RarityLegend.tsx: legendaBolinhas, which E5, E7 and E8 also use
export function RarityLegend(): ReactNode;
```

- País da conta: o do lugar (`findRegion`), senão `pais`, senão `BR`.
- A conta espera `whenModelReady()`; se a folha fechar antes, nada acontece. Falha: a dobra fica vazia, sem aviso.
- As linhas de crédito dos cantos saem do `.txt` como em `quemGravou`: pula 2 linhas, separa por " - ", o último pedaço é o endereço.
- A lista de créditos leva a marca `creditos`: é ela que rola, e `useNearViewport` a procura.
- Textos copiados letra por letra, com teste contra `app.js`.

**Pronto quando:** `countSpecies` dá os mesmos números da função do atual para BR, CO, PT e US; sensibilidade, teste e luz vermelha guardam e sobrevivem a recarregar; um evento `beforeinstallprompt` de mentira mostra o botão, e tocar nele chama `prompt()` e fecha a folha; as duas listas passam de 60 para mais de 180 linhas ao rolar; passam no app novo os trechos 80 (só a sensibilidade) e 81.

### P4: juntar e provar

**Ler:** esta spec, os relatos das partes, `e2e/fidelity/harness.ts` e `e2.fidelity.ts`.

**Cenas de `e3.fidelity.ts`,** em 390×844 e 1280×800, com o modelo carregando:

- alto da tela com lugar, com nome comprido e sem lugar; com foco e com o mouse em cima;
- folha do lugar sem e com lugar guardado, com cidades, sem resultado e depois de apagar a busca; aviso de lugar escolhido e de "Sem lugar escolhido."; GPS aceito e recusado (permissão e posição se dão em `steps`, por `page.context()`);
- Ajustes até o fim, com cada sensibilidade, com cada dobra aberta e com "Instalar no celular";
- as duas listas de créditos, no começo e roladas; falha ao baixar cada uma;
- lugar e Ajustes com luz vermelha ligada pelo próprio botão, e em 320×568, 700×900 e 844×390.

**Versão:** é a única diferença permitida. Nos dois lados, `steps` troca o texto da linha "Versão ..." por um mesmo texto antes da captura. Um teste à parte confere a linha verdadeira.

**Contagem:** um `test()` comum, no mesmo arquivo, abre o atual com o modelo pronto e o novo com a marca `data-pronto` posta à mão (`openApp`, de `conditions.ts`) e compara o texto da dobra, com e sem lugar. `harness.ts` não muda.

**Não se compara:** tocar em "O que eu ensinei" e "Exportar meu álbum", provisórios até a E12 e a E10.

## Arquivos baixados no `fidelity`

**O `fidelity` passa a comparar arquivos baixados na E10.** É a primeira entrega em que o app novo baixa um arquivo para a pessoa: o som ou a foto de um registro (`registro.js` 110) e a exportação do álbum. A E12 usa o mesmo para "Baixar o que ensinei". A E3 e a E4 não baixam nenhum: todo o resto é leitura de dados do app.

A spec da E10 põe a mudança do `harness.ts` na primeira parte dela: guardar os downloads de cada lado e comparar nome, tamanho e conteúdo, fora datas, números automáticos e versão. Com a prova de que apanha um byte trocado, em `harness.fidelity.ts`.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` passam num clone limpo, com o resultado no PR. `testar_regras.mjs` e `testar_app.mjs` também. Se este falhar (falhou uma vez na revisão da E2, sem causa achada), a saída inteira vai para o PR antes de repetir.
2. Nenhuma cena com tolerância maior ou pedaço escondido. Os revisores abriram todos os pares.
3. O revisor de funcionalidade percorreu `lugar.js` e os trechos citados de `app.js`, procurando estado sem teste.
4. Só `coaxo-lugar`, `coaxo-sensibilidade`, `coaxo-vermelha` e `coaxo-teste` são gravadas. Nenhum pedido sai da própria origem, e o lugar não sai do aparelho.
5. O PR da E3 não muda `apps/legacy/`, `testes/`, `.github/`, `apps/web/scripts/`, `package.json`, `src/frame/screens.ts` nem nenhum arquivo da E4.
6. Depois da E3, `NOT_MIGRATED_MESSAGE` aparece só em `NotMigrated.tsx` e em `src/settings/` (e onde a E4 disser).

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Estragar a preferência de quem já usa o Coaxo | Mesmas chaves e textos; teste nos dois sentidos, na mesma porta |
| A BC demorar e segurar as duas | É pequena e não muda tela; os contratos já estão aqui |
| E3 e E4 mudarem `src/lib/` ao mesmo tempo | Depois da BC, só se criam arquivos novos lá: a E3, `model-ready.ts` e `app-version.ts`; a E4, nenhum. Mudar contrato passa pelo coordenador |
| A contagem ficar vazia até a E8 parecer defeito | Está dito aqui, no README e em `revisao-final.md` |
| O teste de GPS depender do computador | Posição de mentira do Playwright |

## Dúvidas e respostas

Nada em aberto. O que o site atual resolveu está em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md), nas linhas "Base E3 e E4" e E3.
