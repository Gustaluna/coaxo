# E4: todas as espécies e a página de cada uma

**Situação:** validada, pronta para desenvolver depois da base comum (BC)
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E2 (PR #15, `368ca09`) e com a **BC**, que está na [spec da E3](../2026-12-31-site-novo-e3/spec.md). "Linhas" são de `apps/legacy/`, versão 10.2
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)

## Objetivo

Trazer para o app novo a lista e a busca de todas as espécies, na tela Por perto, e a página de cada espécie: fotos, cantos, mapa, tamanho em 3D, macho e fêmea, comida, veneno, filhotes, situação e fontes.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`, e a dúvida vira uma linha em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md).

**Corre junto com a E3.** Nenhum arquivo de código é das duas. A ordem e os três textos comuns estão em "Ordem com a E4", na spec da E3.

## Fora do escopo

- "Aqui" com a lista do lugar, "Por país", filtros por grupo, bolinhas de raridade e "Guardar tudo daqui" (E5 e E6).
- Na página da espécie: "Em (lugar), é esperada" e o ponto "você" no mapa (E5); a contagem do álbum (E7); "Ensinar este canto" e o que foi ensinado no aparelho (E12).
- Ler o cache `coaxo-fotos`, onde o site atual guarda as fotos da região (E6). A E4 não abre banco nem cache.
- A figurinha, que abre pelo botão do álbum: fica com a tela provisória (E7).
- Porcentagem e aro de confiança nas linhas (E7 e E8).
- Corrigir defeito do site atual ou mudar texto sobre os bichos.

## Comportamento esperado

### Por perto

1. **Ao abrir, em "Aqui":** o que o site atual mostra sem lugar: "Diga onde você está para ver os sapos, as rãs e as pererecas da sua região." e "Escolher lugar". Fica assim até a E5, mesmo que a pessoa já tenha escolhido um lugar pela E3; o botão dá o aviso provisório.
2. **"Por país":** só a frase provisória "Esta parte ainda está sendo feita.", até a E5.
3. **"Todas":** "O app reconhece 3.061 anuros do mundo: 2.027 pelo canto e 2.521 pela foto." (números calculados dos arquivos, nunca escritos no código). Primeiro as do canto, em ordem de nome; depois as que só a foto reconhece.
4. **Busca:** 160 ms depois da última letra, em todas as espécies do mundo, também pelas que o app não reconhece. Apaga a marca dos três filtros ("Aqui", "Por país" e "Todas"). "3 encontradas", "1 encontrada" ou "Nenhum anuro com esse nome." Tocar num filtro limpa a busca.
5. **Ao voltar de uma espécie,** a lista, a busca e a rolagem continuam como estavam. Ao entrar de novo pela aba, a lista é refeita.

### A página da espécie

6. Abre do alto, com "‹ Voltar", e o resto chega quando os dados chegam. Ao voltar para ela, retoma a rolagem.
7. Tudo o que `abrirPagina` escreve, na mesma ordem, com a fonte ao lado de cada informação.
8. "Cantos parecidos" abre a página da outra espécie; "voltar" retorna à anterior.
9. **Sem internet:** fotos, cantos, mapa e textos que vêm no app funcionam. O resto diz "Sem internet para buscar a foto agora." ou "Os outros exemplos precisam de internet."
10. **Dados da espécie não abriram:** "Não consegui abrir os dados desta espécie. Confira a internet e tente de novo.", abaixo do "‹ Voltar".
11. **Botão do álbum:** sempre "Ainda falta no seu álbum", o texto do atual com o álbum vazio, até a E7. **"Ensinar este canto":** aparece nas mesmas espécies do atual e dá o aviso provisório.

## Desenho técnico

- **Situação e lugar já têm vaga.** `SpeciesPage` recebe `situation` e `place`; a E4 passa `null` nos dois, que é também o estado do atual sem lugar. A E5 passa os de verdade, sem mexer no resto.
- **Lista antes dos dados:** o atual, se a pessoa abrir "Todas" antes de `especies.json` chegar, mostra zero por um instante. Aqui a lista espera o arquivo, como a página dos grupos na E2.
- **Ordem das fontes em "Referências completas":** é a ordem em que `abrirPagina` as usa, não a da tela: `amphibiaweb`, canto, texto de abertura, tamanho, macho e fêmea, comida, veneno, vida, e `geomodelo` no fim. Calcule antes de desenhar.
- **Textos com `<b>` e `<i>`** saem por elementos ou `RichText`; o que vem dos arquivos entra como texto, sem interpretar etiquetas.
- **iNaturalist:** mesmos endereços, campos e limites: pedidos juntados por 80 ms, até 30 espécies por vez, no máximo um por 1,1 s, 9 s de espera. A ordem dos números no pedido é a ordem em que as linhas chegam perto da tela. O que sai é só o número ou o nome da espécie. A parte que lê o cache fica numa função só, `readSavedPhotos(id)`, que devolve `null` até a E6.
- **Fotos do app:** os `.pac` são baixados uma vez e fatiados, e o endereço criado para cada fatia não é descartado, como no atual.
- **Mapa:** desenho em canvas, com as cores em constantes comentadas. Não é refeito quando a janela muda de tamanho: igual ao atual.
- **Tamanho em 3D:** `Viewer3d` da E2, com `mark="escala"`, `scale`, `turn={0.12}`, `tilt={0.42}`, `size` `scale` ou `pair`, `whenNear={500}`. `sings` é do macho.
- **Duas colunas:** de 900 px para cima, a página tem as fotos paradas de um lado (`estilo.css` 263 a 267).
- **Marcas do roteiro** que ficam: `data-sci`, `data-filtro`, `data-fotos`, `data-foto`, `data-mapa`, `data-mundo`, `data-legenda`, `data-canto-app`, `data-canto`, `data-cantos`, `data-ouvir`, `data-tipos-de-canto`, `data-fig`, `data-ensinar`, `data-grupos`; os `id` de `index.html` 47 a 60; e as classes `linha`, `mini`, `sem-canto`, `nome`, `sub`, `fotos`, `legenda`, `bloco`, `fim`, `vazio`.

## Partes e contratos

**Ordem:** P1 → P2 a P6 ao mesmo tempo → P7. A P1 cria todos os arquivos de fronteira, com a assinatura final e um miolo simples que funciona; depois cada pasta tem um dono. Se um contrato precisar mudar, a parte para e pede ao coordenador.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | Dados, linhas de espécie e contratos | `src/frame/screens.ts` (linhas `perto` e `especie`), `src/species/` (menos `page/`), `tests/species/` (menos `page/`); primeira versão das outras pastas | BC juntada |
| P2 | Lista e busca | `src/nearby/`, `tests/nearby/`, `e2e/nearby.spec.ts` | P1 |
| P3 | Página da espécie: textos, tamanho, fontes | `src/species/page/`, `tests/species/page/`, `e2e/species-page.spec.ts` | P1 |
| P4 | Mapa | `src/map/`, `tests/map/`, `e2e/map.spec.ts` | P1 |
| P5 | Fotos e iNaturalist | `src/photos/`, `tests/photos/`, `e2e/photos.spec.ts` | P1 |
| P6 | Cantos da página e desenho do som | `src/songs/`, `tests/songs/`, `e2e/songs.spec.ts`, `e2e/species-songs.spec.ts` | P1 |
| P7 | Juntar e provar | `e2e/fidelity/e4.fidelity.ts`, os três textos comuns; e consertos, em qualquer arquivo da E4 | P2 a P6 |

Todas as partes leem esta spec, os contratos da BC (spec da E3), "Modo autônomo e fidelidade" da spec geral, "Regras de porte" da E2 e o `ESTILO.md`. Os testes no navegador usam a internet de mentira de `e2e/fake-internet.ts`.

### P1: dados, linhas e contratos

**Ler:** `catalogo.js` 79 a 89; `app.js` 74 a 78, 137 a 159 e 354 a 359; `estilo.css` 79 a 103; `dados/fichas.json`, `outras.json` e `parecidas.json`; `src/lib/`, `src/frame/screens.ts` e `lazy-screen.tsx`.

```ts
// src/species/dossier.ts. dossie(): everything the files say about a species, known to the app or not
export type Source = [citation: string, link: string];
export type Note = { from: string; text: string; sources: string[] };       // nota(): "s:", "g:", "f:", "*"
export type Dossier = { sci: string; species: AppSpecies | null;            // null: not known by song
  pop?: string; ap?: string; en?: string; fam: string; grupo: string; inat?: number; gbif?: number;
  facts: SpeciesFacts;                                                      // the row of fichas/outras
  countries: string[]; introduced: string[]; countryName(code: string): string;
  iucn: string; amphibiaWeb: number; poison?: Note & { level: number }; food?: Note; sexes?: Note;
  song?: [text: string, source: string]; about?: [text: string, sources: string[]];
  familyText?: [text: string, sources: string[]]; sources: Record<string, Source> };
export function loadDossier(sci: string): Promise<Dossier>;

// src/species/similar.ts: parecidas.json plus what extra.json adds, without what is taught here
export function loadSimilar(sci: string): Promise<AppSpecies[]>;

// src/species/SpeciesRow.tsx: linha() and linhaDeFora(), without the confidence
export function SpeciesRow(props: { species: AppSpecies }): ReactNode;
export function OtherSpeciesRow(props: { sci: string; family: string; byPhoto: boolean }): ReactNode;
// src/species/Portrait.tsx: retrato() and porFoto(): the eyes, then the photo when near the screen
export function Portrait(props: { sci: string; group?: string; inat?: number }): ReactNode;

// src/species/page/SpeciesPage.tsx (P3)
export type Situation = 'esperada' | 'rara' | 'longe' | 'fora';
export function SpeciesPage(props: { dossier: Dossier; situation: Situation | null;
  place: Place | null }): ReactNode;
// src/map/SpeciesMap.tsx (P4). children: the text of lugares(), between the legend and the source
export function SpeciesMap(props: { dossier: Dossier; place: Place | null;
  children: ReactNode }): ReactNode;

// src/photos/ (P5). Field names are those of the data
export type SpeciesPhoto = { id: number; autor: string; lic: string; mini: string; cartao?: string;
  media: string; grande: string; foco: [number, number]; local?: boolean };
type Wanted = { sci: string; inat?: number };
export function loadThumbnail(species: Wanted): Promise<SpeciesPhoto | null>;            // miniatura()
export function loadPhotos(species: Wanted): Promise<{ photos: SpeciesPhoto[];
  failed: boolean }>;                                                                   // fotosDe()
export type InternetSong = { url: string; lic: string; autor: string; onde: string; link: string };
export function loadInternetSongs(species: Wanted): Promise<InternetSong[]>;             // cantosDe()
export function PhotoStrip(props: { species: Wanted & { pop?: string }; group: string }): ReactNode;

// src/songs/ (P6)
export function SongTypeButtons(props: { sci: string }): ReactNode;                      // data-ouvir
export function SpeciesSongs(props: { sci: string; onCount(count: number): void }): ReactNode;
export function InternetSongs(props: { species: Wanted; appSongs: number | null }): ReactNode;
```

- `facts` guarda a linha do arquivo com os nomes que ela tem (`tam`, `macho`, `femea`, `n_sexo`, `come`, `onde`, `hora`, `nasce`, `ovos`, `vida`, `uf`, `ufa`, `fonte_sexo`, `fonte_tam`).
- `appSongs` é `null` enquanto não se sabe; falha nos cantos do app conta como 0.
- `SpeciesScreen` (`src/species/`) busca o dossiê a cada visita, monta `SpeciesPage` e cuida da rolagem e do erro. Resposta de uma visita antiga não aparece na nova.

**Pronto quando:** `loadDossier` dá o mesmo que `dossie` para todas as espécies do modelo e 200 de fora dele; `loadSimilar`, o mesmo que `parecidas` de `montarEspecies`; as linhas têm o mesmo HTML do atual, fora os nomes de classe de estilo, para uma amostra com e sem nome popular, em teste e não; abrir, voltar e recarregar na tela `especie` funcionam.

### P2: lista e busca

**Ler:** `app.js` 308 a 336, 489 e 508; `index.html` 47 a 60; `estilo.css` 102, 117 a 119, 181 e 182; `testes/testar_app.mjs` 69, 70 e 78.

**Entrega:** `NearbyScreen()` e `searchSpecies(key, lists)`, pura. `#por-pais`, `#guardar-fotos` e `#perto` existem, vazios ou escondidos, como em `index.html`: a E5 os preenche.

**Cuidados:** o nome de fora do modelo é comparado sem tirar hífen nem ponto, e as do modelo, tirando (linha 324): é do atual. Ordem de nomes com `localeCompare(…, 'pt')`.

**Pronto quando:** para 50 buscas (acento, hífen, nome antigo, inglês, família, grupo, nada), a lista é a do atual, na mesma ordem; a lista cresce ao rolar sem pular; voltar de uma espécie mantém busca e rolagem; passam no app novo os trechos 69 (a partir de "todas"), 70 e a parte de busca do 78.

### P3: página da espécie

**Ler:** `pagina.js` inteiro; `app.js` 354 a 359; `estilo.css` 127 a 147, 263 a 267; `src/viewer3d/Viewer3d.tsx`; `src/groups/group-of.ts`; `testes/testar_app.mjs` 73 a 79 e 101.

**Entrega:** `SpeciesPage`, com um arquivo por bloco (`Size`, `Sexes`, `Food`, `Life`, `Poison`, `Places`, `SongBlock`, `Status`, `References`) e as contas em funções puras.

**Cuidados:** espaço que não quebra entre número e "mm"; `faixa`, `juntar` e os arredondamentos iguais; os avisos do bloco Canto na mesma ordem de preferência. O aviso de nome trocado (`trocado`) não aparece com os dados de hoje, porque a única espécie, *Adenomera saci*, cai antes em "aprendida com uma gravação só": copiar e provar só por teste de unidade.

**Pronto quando:** para **todas** as espécies do modelo e 200 de fora, os textos de cada bloco são os do atual, letra por letra (o teste roda as funções de `pagina.js`); as fontes ao lado de cada bloco e a lista completa são as mesmas, na mesma ordem; "Sapo", "Rã" ou "Perereca" na frase abre a página dos grupos na parte certa; erro ao baixar `fichas.json` mostra a mensagem, e a visita seguinte funciona.

### P4: mapa

**Ler:** `mapa.js` inteiro; `pagina.js` 120 a 129; `catalogo.js` 9 a 22; `estilo.css` 142, 143 e 267; `src/lib/regions.ts`.

**Entrega:** `SpeciesMap` e `drawMap(canvas, options)`, que já aceita `place` e `found` (os encontros da pessoa, `meus`), porque a E5 e a E7 usam o mesmo desenho. O enquadramento (`enquadrar`) e as áreas (`celulas`) ficam em arquivos sem React.

**Pronto quando:** o enquadramento e as áreas dão os mesmos números do atual para todas as espécies de `areas.json`, em duas proporções de tela; "Ver o mundo" e "Ver de perto" trocam; sem internet, não há pedido ao GBIF nem legenda dele; trocar de espécie ou de visão no meio não deixa pintar o desenho antigo.

### P5: fotos e iNaturalist

**Ler:** `fotos.js` 1 a 77; `app.js` 153 a 159 e 360; `pagina.js` 105 e 132 a 139; `estilo.css` 129 a 134, 151, 265 e 266; `src/frame/sheet.tsx`.

**Entrega:** os contratos acima e a foto ampliada na folha, com crédito e licença.

**Cuidados:** foto que falha perde primeiro o `srcset` e só depois sai da faixa; `data-n` acompanha; a foto aparece na linha só depois de carregada; autoria e licença ao lado de cada foto, e só as licenças de `LICENSES`.

**Pronto quando:** com as mesmas respostas de mentira, os pedidos, a ordem e a lista de fotos são os de `fotos.js` nos casos: foto no app, só no pacote, só na internet, número antigo, nada livre, sem internet; nenhum cache é criado.

### P6: cantos da página

**Ler:** `cantos.js` 27 a 40; `pagina.js` 99 a 100 e 141 a 149; `espectrograma.js` 1 a 28 e 64 a 77; `som.js` 1 a 3, 62 a 66, 94 a 97 e 107 a 111; `estilo.css` 125 e 147 a 150; `src/songs/`.

**Entrega:** os três componentes; `decodeSound(data): Promise<Int16Array>` e `drawStillSpectrogram(canvas, sound, rate)` (`desenharParado`), que a E7 e a E8 usam. A tabela de cores, a transformada e as contas são copiadas sem mudar número.

**Cuidados:** a folha dos tipos e o tocador são os da E2, sem mudança. Cada desenho só é feito quando chega a 400 px da tela. Se falhar, a marca `vazia`.

**Pronto quando:** `drawStillSpectrogram` dá os mesmos pontos de `desenharParado` para o mesmo som; botões por tipo, "exemplo 1" e "exemplo 2", notas, "Outros N cantos já descritos" e exemplos da internet são os do atual para todas as espécies de `cantos.json` e de `tipos.json`; tocar um para o outro; sair da tela para o som.

### P7: juntar e provar

**Ler:** esta spec, os relatos das partes, `e2e/fidelity/harness.ts` e `e2.fidelity.ts`.

**Espécies de prova,** escolhidas para cobrir os casos (conferidas nos dados em 31/12/2026):

| Espécie | O que cobre |
| --- | --- |
| *Dendropsophus elegans* | dois exemplos do mesmo canto, só no Brasil, levantamentos da Mata Atlântica |
| *Phyllomedusa bicolor* | macho e fêmea lado a lado, "Perigosa: não toque" |
| *Boana faber* | "Outros 3 cantos já descritos", o que o app aprendeu, sem "Ensinar" |
| *Bufo bufo* | dois tipos de canto, foto só do pacote |
| *Leptodactylus luctator* | três cantos, dois tipos, dez estados |
| *Rhinella marina* | levada por pessoas, muitos países |
| *Boana atlantica* | uma gravação só; sem área provável no mapa |
| *Adenomera saci* | sem foto no app, sem medida, só pelo canto |
| *Scinax pachycrus* | só pela foto |
| *Hylodes pipilans* | não reconhecida; sem canto |

**Cenas de `e4.fidelity.ts`,** em 390×844 e 1280×800, com o modelo carregando:

- Por perto ao abrir; "Todas" no alto e rolada; buscas por "cururu", "uranoscopa", "hylodes pipilans", "scinax pachycrus" e algo que não existe; foco e mouse nos filtros, no campo e numa linha;
- as dez espécies, do alto até o fim, com todas as dobras abertas;
- mapa do mundo; foto ampliada; canto do app e da internet tocando; página sem WebGL;
- página e busca sem internet; falha de `fichas.json`;
- voltar da espécie para a lista rolada, e de uma parecida para a anterior;
- uma lista e uma espécie em 320×568, 700×900, 844×390 e com luz vermelha;
- animações ao abrir a espécie (a luz que se abre a partir do toque) e a lista.

**Não se compara:** "Por país", provisório até a E5.

**Pronto quando:** o aceite abaixo passa inteiro, inclusive os trechos do roteiro citados em P2 e P3, com tudo de verdade.

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` passam num clone limpo, com o resultado no PR. `testar_regras.mjs` e `testar_app.mjs` também; se este falhar, a saída inteira vai para o PR antes de repetir.
2. Nenhuma cena com tolerância maior ou pedaço escondido. Os revisores abriram todos os pares.
3. O revisor de funcionalidade percorreu `pagina.js`, `mapa.js`, `fotos.js`, `cantos.js` e os trechos citados de `app.js`, `catalogo.js` e `espectrograma.js`, procurando estado sem teste.
4. Nada fica guardado no aparelho: nem banco, nem `localStorage`, nem cache. Só saem pedidos para o iNaturalist e o GBIF, com a espécie e o pedaço do mapa.
5. Cada foto, canto e informação tem autor, licença ou fonte ao lado, como no atual.
6. O PR da E4 não muda `apps/legacy/`, `testes/`, `.github/`, `apps/web/scripts/`, `package.json`, `src/lib/`, `src/frame/` (fora `screens.ts`) nem nenhum arquivo da E3.
7. Depois da E4, o provisório aparece em `src/nearby/` ("Escolher lugar" e "Por país"), em `src/species/page/` ("Ensinar este canto") e onde a E2 e a E3 disseram. `screens.ts` só usa `NotMigrated` em `foto`, `album`, `figurinha`, `gravacoes` e `gravacao`.

**Arquivos baixados:** a E4 não baixa nenhum arquivo para a pessoa. O `fidelity` passa a comparar arquivos baixados na **E10** (spec da E3, "Arquivos baixados no `fidelity`").

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Texto ou número sobre um bicho mudar sem querer | Comparação letra por letra, em todas as espécies, contra as funções do atual |
| A ordem dos pedidos ao iNaturalist variar e a comparação falhar às vezes | Mesma espera de 80 ms e mesma ordem de chegada das linhas. Se variar, achar a causa: não afrouxar |
| O desenho do mapa ou do som diferir em poucos pontos | Contas copiadas e conferidas por número antes da imagem |
| Lista de milhares de linhas travar | `GrowingList`, 60 por vez, como no atual |
| Foto sem licença aberta ou sem crédito | Só `LICENSES`; crédito montado pela mesma função |
| A E4 precisar de algo da E3 | Não precisa: o que depende do lugar recebe `null` até a E5 |

## Dúvidas e respostas

Nada em aberto. O que o site atual resolveu está em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md), nas linhas da E4.
