# E11: Conferir um nome

**Situação:** validada, pronta para desenvolver depois da E8 e da base comum
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa` com a E8 e a BC, a base comum descrita na [spec da E9](../2026-12-31-site-novo-e9/spec.md). Escrita sobre a E8 implementada, commit `1ce4fc0`, ainda em revisão: conferir os nomes ao começar. "Linhas" são de `apps/legacy/`, versão 10.4
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md). Valem também "Modo autônomo e fidelidade ao site atual", da spec geral, e "Regras de porte", da [spec da E2](../2026-12-31-site-novo-e2/spec.md)
**Corre junto com:** a E9 e a [E12](../2026-12-31-site-novo-e12/spec.md). Quem mexe em quê está na spec da E9, em "Ordem e divisão"

## Objetivo

"Mais", "Conferir um nome": a pessoa diz o nome que está no título de um vídeo, o app ouve o som e conta se bate, se pode ser ou se não bate.

**A regra que decide tudo:** o site atual é a especificação. Onde esta spec e `apps/legacy/` discordarem, vale `apps/legacy/`, e a dúvida vira uma linha em [`revisao-final.md`](../2026-12-31-site-novo/revisao-final.md).

**A regra do som dos outros:** o som de uma conferência **nunca é gravado no aparelho** e nunca conta no álbum. Nem quando a conferência falha.

## Fora do escopo

| Não entra | Até lá | Fica para |
| --- | --- | --- |
| "Baixar o som" do resultado | aviso provisório | E10 |
| "Ensinar com esta gravação", no resultado | aviso provisório, pela porta da BC | E12 |
| Mudar os cortes de `conferirNome` | | fora da migração |
| Guardar o resultado de uma conferência | o atual não guarda | |

## Comportamento esperado

Os textos são os do código. Aqui ficam os estados que precisam ser cobertos.

### Dizer o nome (`app.js` 281 a 307)

| Momento | O que acontece |
| --- | --- |
| "Conferir um nome" | o conteúdo da folha do "Mais" é trocado, sem fechar, e o cursor já está em `#busca-nome` |
| Menos de 3 letras | lista vazia, sem aviso |
| 3 letras ou mais | até 20 espécies que o app conhece pelo canto. A busca olha o nome popular, os outros nomes e o científico, sem ligar para acento, hífen, ponto e sublinhado |
| Ordem | as esperadas no lugar primeiro, depois raras, longe e fora; no empate, mais amostras antes. Sem lugar, só as amostras |
| Mais de uma espécie com esse nome popular | o primeiro cartão é "Qualquer “…”", "N espécies têm esse nome". Vale para todas, não só as 20 da tela |
| Nada achado | "O app não conhece esse nome. Tente o nome científico." |
| Tocar numa linha | escolhe a espécie; não abre a página dela |

### Dar o som

- Folha "Conferir …", com "Ouvir agora" e "Abrir um arquivo de som".
- **Ouvir:** fecha a folha e ouve, na primeira tela, sem usar o lugar e sem o botão "Foto".
- **Arquivo:** a folha fica aberta até a pessoa escolher. Desistir do seletor deixa tudo como estava. Depois, "Ouvindo o arquivo", com as mesmas recusas da E8. Cancelar não mostra resultado nenhum.
- Microfone negado, gravação curta e fim por 15 minutos são os da E8.

### O resultado (`app.js` `julgar`; `decisao.js` `conferirNome`; `registro.js` 69 a 88 e 109)

| Parte | Regra |
| --- | --- |
| Título | "Bate", "Pode ser" ou "Não bate" |
| Quadro `.veredito[data-bate]` | "O nome dito: …", o motivo e, se houver, "O mais parecido foi …" (`qual`) e "O que ele ouviu com mais força foi …" (`outra`) |
| `qual` | só quando a pessoa disse um nome de várias espécies e não deu "nao" |
| `outra` | só quando não deu "sim" |
| O resto da página | como um registro com canto: desenho do som, "Tocar", achados e dúvidas |
| Aviso | "O som desta conferência não fica guardado." |
| Não aparecem | "Colar no álbum", "No álbum", "Juntar uma foto", "Apagar" |
| Aparecem | "Comparar os cantos", "Baixar o som" e "Ensinar com esta gravação", com o aviso provisório da E10 e da E12 |

- **Como julga:** para cada espécie dita, `checkName` recebe a maior nota do som inteiro, o achado dela e a outra espécie mais forte. Se ela só apareceu como rival de outra, vale como achado `longe` com a maior nota. Entre várias, fica a melhor: "sim", "talvez", "nao"; no empate, a maior nota.
- Se a pessoa está numa tela que não é aba quando a escuta termina, o recado é o da E8, "A escuta terminou. Está em Registros.", embora não esteja: veja a dúvida 1.
- O resultado vive na memória, entre os 3 últimos registros, com `id` `'solta…'`. Recarregar o perde, como no atual.

### "Só conferir o nome" (chamado pela E12)

`openNameCheck(sci)`: se o app conhece o canto, vai direto à folha "Conferir …". Se não, a folha "Ainda não dá" (`app.js` 387).

## Desenho técnico

```ts
// src/name-check/open-name-check.ts. The signature is of the BC; here it gains its body
export function openNameCheck(sci?: string): void;

// src/name-check/find-names.ts. acharNomes()
export function findNames(text: string, species: AppSpecies[], situations: string[] | null):
  { key: string; list: number[]; sameName: number[] };

// src/name-check/judge.ts. julgar(). No access to screen or database
export type Said = { ids: number[]; text: string };
export function judge(said: Said, decider: Decider, species: AppSpecies[]): Verdict;

// src/name-check/finish-check.ts
/** The Finish of a check: describes, judges, keeps in memory and opens. Never stores. */
export function finishCheck(said: Said): Finish;
```

**O que usa da E8 e da BC,** sem mudar nada lá:

| Contrato | Uso |
| --- | --- |
| `startListening({ withPlace: false, withPhoto: false, finish })` | ouvir |
| `pickSoundFile(receive)` e `analyzeFile(file, { withPlace: false, finish })` | arquivo |
| `describeRecording(ended)` | a ficha e o WAV, sem gravar |
| `keepLoose`, `showRecord` | memória e resultado |
| `checkName`, `certainty`, `decider.list()`, `decider.maxima` | julgar |
| `SpeciesRow` com `pick`; `verdictOf`, `VerdictBlock.tsx`, `isOwn` | lista e resultado |

- **`lugar` da ficha** continua o da preferência, como no atual. Só a decisão não o usa.
- **Nenhum arquivo da E11 importa `storage/write`.** A lista `WRITERS` de `boundaries.test.ts` não muda, e isso é parte da prova.
- **Se julgar falhar,** o erro vai para o `console`, sem som nem nome, e nada é gravado. Não cair no `saveRecording` padrão.
- **Números de espécie:** `said.ids` são posições da lista de `loadAppSpecies()`. Ensinar um canto (E12) só acrescenta no fim, então os números continuam valendo. Ainda assim, pegar a lista uma vez por conferência.

## Partes e contratos

**Ordem:** P1 → P2. É pequena: um implementador basta.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | Busca, folhas, julgamento e resultado | `src/name-check/`; `src/records/VerdictBlock.tsx` e `verdict.ts`; estilo do veredito, em arquivo próprio; `tests/name-check/`, `tests/records/verdict.test.ts` | BC |
| P2 | Juntar e provar | `e2e/name-check.spec.ts`, `e2e/fidelity/e11.fidelity.ts`; os arquivos de todas; consertos na E11 | P1 |

**Ler:** `app.js` 124 a 128, 182 a 184, 242 a 307, 384 a 392, 455 a 490; `decisao.js`, `conferirNome` e `certeza`; `registro.js` 14, 60 a 110; `estilo.css` 234; em `apps/web/`, `src/listening/`, `src/records/`, `src/certainty/decider.ts`, `tests/certainty/legacy-rules.ts`.

**P1 pronta quando:** `findNames` e `judge` dão o mesmo que o código do atual, rodado como está, com "sapo cururu", "boana boans", "pererequinha-do-brejo", nome com acento, hífen e ponto, e um nome que não existe, com e sem lugar; cada saída de `checkName` aparece num teste de `judge`; rival, várias espécies com o mesmo nome e empate também; cada linha das tabelas acima tem teste.

**P2, cenas de `e11.fidelity.ts`,** em 390×844 e 1280×800: folha vazia, com lista, com "Qualquer “…”", sem nada achado; "Conferir …" de uma e de várias espécies; "Ainda não dá"; resultado "Bate", "Pode ser" e "Não bate", com `qual` e `outra`. A folha com lista e um resultado também em 320×568 e com luz vermelha. O som é `modelo/exemplo.mp3` e sons gerados na hora: **nenhuma gravação nova no repositório.**

## Testes e critérios de aceite

1. `npm run check`, `test`, `build`, `assemble`, `e2e` e `fidelity` (todas as entregas já juntadas) passam, com o resultado no PR. `testar_regras.mjs` e `testar_app.mjs` também.
2. O trecho "conferir o nome que está no título" de `testar_app.mjs` (linhas 89 a 93) passa no app novo.
3. **O banco não muda.** Byte por byte igual antes e depois de conferir por microfone e por arquivo, com "sim", "talvez", "nao", cancelando e falhando.
4. O mesmo som e o mesmo nome dão o mesmo veredito nos dois apps, com e sem lugar escolhido.
5. Uma conferência seguida de uma escuta comum: a segunda é guardada e conta no álbum. Depois de desistir do seletor, "Abrir uma gravação" guarda.
6. Nenhum pedido sai com som, nome ou lugar. Funciona sem internet.
7. Os revisores percorreram as linhas de "Ler" procurando estado sem teste.
8. Nenhuma cena com tolerância maior ou pedaço escondido. O PR só mexe em arquivos da E11 e nos de todas.

**No encontro com a E12,** por quem juntar depois: "Só conferir o nome" abre a folha certa, para espécie conhecida e desconhecida; "Ensinar com esta gravação" leva a espécie do veredito, e nenhuma se não bateu; uma espécie ensinada no aparelho aparece na busca e pode dar "Bate".

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Guardar o som de outra pessoa | critério 3; sem `storage/write` |
| A conferência "vazar" para a escuta seguinte | o destino vai em `finish`, por sessão, não numa variável solta; critério 5 |
| O resultado parecer uma certeza | textos do atual, sem mudar nada |

## Dúvidas e respostas

Nada trava a E11. Resolvido copiando o atual, para a P2 passar a `revisao-final.md`:

1. **"A escuta terminou. Está em Registros."** depois de uma conferência terminada noutra tela: o texto não é verdade, porque nada foi guardado. Defeito copiado.
2. **Ao abrir o quarto registro, o resultado mais antigo some da memória,** e voltar a ele diz "Este registro não está mais no aparelho." Igual ao atual.
