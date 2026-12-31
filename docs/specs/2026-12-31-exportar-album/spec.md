# Exportar o álbum (site atual)

Situação: aguardando validação
Validada por: (ninguém ainda)

Base: `origin/main` em `afcbce9`, versão 10.1, com o site em `app/`. Os números de linha citados são desse commit. Este documento segue `docs/PROCESSO.md` e `docs/ESTILO.md`, que por enquanto só existem em `por-ordem-na-casa`.

## Objetivo

Dar a quem usa o Coaxo hoje um jeito de salvar num arquivo **tudo o que guardou no navegador**: álbum, registros, áudios, fotos, o que ensinou e as preferências. É o primeiro passo da migração: o app novo, em Next.js, vai importar esse arquivo depois.

Entregas:

1. Uma versão nova do site atual (10.2), com "Exportar meu álbum".
2. O **formato do arquivo**, versionado. É o contrato com o app novo (seção "Formato do arquivo, versão 1").

## Fora do escopo

- Importar no site atual. Por isso o risco R1 do backlog (cópia de segurança) fica resolvido só pela metade.
- As telas e a implementação da importação no app novo. Aqui há só o contrato e as regras que quem importa precisa respeitar.
- Envio para a nuvem. Nada sai do aparelho sem a pessoa salvar ou compartilhar.
- Mudar o banco: continua `coaxo`, versão 3.
- Substituir "Baixar o que ensinei" (`app/ensino.js:157`). Ele serve à fábrica, tem outro formato e continua igual.

## Inventário: o que fica no navegador

### Banco IndexedDB `coaxo`, versão 3 (`app/gravacoes.js:5-9`)

| Loja | Chave | Conteúdo | Onde nasce | Entra? |
| --- | --- | --- | --- | --- |
| `fichas` | `id` automático | os registros: data, lugar, origem, duração, achados, dúvidas, conferência, fotos com o olhar do modelo | `app/app.js:246-249`, `app/registro.js:153-158` | sim |
| `sons` | o `id` da ficha | `Blob` WAV, mono, 16 bits | `app/gravacoes.js:20-24`, `app/som.js` (`fazerWav`) | sim |
| `fotos` | número automático, fora do valor | `{ corte, inteira, quadro, de? }`; `corte` e `inteira` são `Blob`; `de` é o crédito de foto do iNaturalist | `app/gravacoes.js:33`, `app/foto.js:138-140`, `app/app.js:238`, `app/album.js:179` e `:184` | sim |
| `encontros` | `id` automático | o álbum: `{ sci, quando, lugar, como, certeza, situacao, gravacao, foto }` | `app/album.js:43-51`, `app/registro.js` (`colar`) | sim |
| `licoes` | `id` automático | o canto ensinado, resumido em números; `x` é `Float32Array` | `app/ensino.js:95` | sim |
| `ensinadas` | `sci` | o que o app aprendeu; `pesos` é `Float32Array` e só existe no estado `sabe` | `app/ensino.js:111-113`, `app/aprender.js` | sim |

Ligações entre lojas, que o arquivo precisa preservar:

- `sons` (chave) → `fichas.id`
- `fichas.fotos[].id` → `fotos`
- `encontros.gravacao` → `fichas.id`
- `encontros.foto` → `fotos`
- preferência `capas[sci]` → `fotos` (ou o texto `'app'`)

Uma ligação pode estar **quebrada**, e isso é normal:

- Apagar um registro mantém o encontro no álbum (`app/registro.js:111`).
- Quando falta espaço, o número vira um texto `'solta…'`, que só existia na memória (`app/app.js:249`, `app/registro.js:154`).

### `localStorage`, com o prefixo `coaxo-` (`app/app.js:32-34`)

| Chave | O que é | Entra? |
| --- | --- | --- |
| `coaxo-capas` | a foto escolhida para cada figurinha (`app/album.js:38` e `:181`) | sim: é parte do álbum |
| `coaxo-lugar` | lugar escolhido: nome, `lat`, `lon` | sim |
| `coaxo-pais`, `coaxo-escopo`, `coaxo-sensibilidade`, `coaxo-teste`, `coaxo-vermelha` | preferências | sim |
| `coaxo-fotos` | o nome do lugar baixado para usar sem internet (`app/perto.js:33-34`) | **não**: descreve o cache deste aparelho |

### O que não entra

| Onde | O que é | Por quê |
| --- | --- | --- |
| Cache `coaxo-10-1` (`app/sw.js:3`) | o próprio app | baixa de novo |
| Cache `coaxo-fotos` (`app/fotos.js:4`) | fotos do iNaturalist guardadas para uso sem internet | baixa de novo. As que a pessoa pôs numa figurinha já estão na loja `fotos` |
| `soltas`, na memória (`app/registro.js`) | registros que não couberam e sons de terceiros | o app já avisa que somem ao fechar |

## Comportamento esperado

### Caminho normal

1. **Ajustes** ganha o botão "Exportar meu álbum", logo abaixo de "O que eu ensinei" (`folhaAjustes`, `app/app.js:402`).
2. A folha mostra as contagens e avisa:
   > **Exportar meu álbum**
   > Vai tudo o que está guardado neste navegador: 34 encontros, 21 registros, 18 gravações, 25 fotos e 2 espécies ensinadas.
   > O arquivo diz onde e quando você encontrou cada bicho, e as gravações podem ter vozes. Guarde com você e não publique.
   > Se você usa o Coaxo instalado e também no navegador, exporte nos dois.

   Botão principal: "Preparar o arquivo". Linhas com zero não aparecem.
3. Durante o preparo, há uma barra de progresso e "Cancelar". Fechar a folha também cancela.
4. Pronto: "O arquivo está pronto (182 MB)", com o botão "Salvar o arquivo". Se o aparelho aceitar compartilhar o arquivo, aparece também "Compartilhar".
5. Com mais de uma parte: "São 3 arquivos. Salve todos.", e um botão para cada um. Botão já tocado muda para "Salvar a parte 1 de novo".
6. Depois do toque: "Confira se o arquivo apareceu nos seus downloads antes de apagar qualquer coisa daqui." O app **não** diz "salvo": o navegador não informa se o download terminou.

Exportar só lê. Nada é alterado nem apagado.

### Casos de erro

| Situação | O que acontece |
| --- | --- |
| Nada guardado nas seis lojas nem em `capas` | "Ainda não há nada para exportar." Sem botão de preparar |
| Escuta em andamento | recado "Pare a escuta antes de exportar." |
| Um som ou foto não pôde ser lido | a exportação continua, e o final diz "Não consegui ler 1 gravação e 2 fotos. O resto está no arquivo." |
| O banco não abre ou a leitura geral falha | "Não consegui ler o que está guardado. Feche as outras abas do Coaxo e tente de novo." |
| Outro erro no preparo | "Não consegui preparar o arquivo." e "Tentar de novo". Nenhum arquivo incompleto é oferecido |
| A pessoa fecha a folha de compartilhar do sistema (`AbortError`) | nada muda, e o botão continua lá |
| Compartilhar falha por outro motivo | recado "Não consegui compartilhar. Use Salvar o arquivo." |

## Formato do arquivo, versão 1

**Este é o contrato.** Depois de publicado, a versão 1 não muda de sentido: já haverá arquivos nas mãos das pessoas.

### Recipiente

- ZIP comum, **sem compressão** (método 0) e sem senha. Áudio e JPEG quase não comprimem ou custariam processamento, e assim os `Blob` entram por referência, sem passar pela memória.
- Nome: `coaxo-album-AAAA-MM-DD.zip`; em partes, `coaxo-album-AAAA-MM-DD-parte-1-de-3.zip`. Data local.
- Tipo MIME: `application/zip`. Quem importa reconhece o arquivo pelo `backup.json`, nunca pelo nome.
- Caminhos só em ASCII, com `/`, sem `..` e sem `/` no início.
- Sem ZIP64 e sem "data descriptor": o tamanho e o CRC-32 vão no cabeçalho de cada entrada.

```
backup.json                 tudo o que é texto ou número, e o índice
README.txt                  em português: o que é o arquivo e como usar
sons/<id>.wav
fotos/<id>-corte.jpg        a extensão segue o tipo do Blob (jpg, png, webp; senão, bin)
fotos/<id>-inteira.jpg
licoes/<id>-x.f32
ensinadas/<n>-pesos.f32     n: a posição na lista, porque a chave é um nome
```

`backup.json` é a primeira entrada. Por ser ZIP, a pessoa também abre no computador e aproveita os áudios e as fotos.

### `backup.json`

```json
{
  "format": "coaxo-backup",
  "version": 1,
  "exportId": "3f0c…",
  "createdAt": 1798700000000,
  "source": { "app": "legacy", "appVersion": "10.2", "databaseVersion": 3 },
  "part": { "number": 1, "total": 1 },
  "counts": { "fichas": 21, "sons": 18, "fotos": 25, "encontros": 34, "licoes": 6, "ensinadas": 2 },
  "stores": {
    "fichas": [{ "key": 12, "value": { "id": 12, "quando": 1798600000000, "origem": "microfone" } }],
    "sons": [{ "key": 12, "value": { "$file": "sons/12.wav" } }],
    "fotos": [{ "key": 7, "value": {
      "corte": { "$file": "fotos/7-corte.jpg" },
      "inteira": { "$file": "fotos/7-inteira.jpg" },
      "quadro": { "x": 0.5, "y": 0.5, "z": 1 } } }],
    "encontros": [], "licoes": [], "ensinadas": []
  },
  "preferences": { "lugar": null, "capas": { "Boana boans": 7 } },
  "files": {
    "sons/12.wav": { "part": 1, "bytes": 1920044, "crc32": "9ae0daaf", "type": "audio/wav" }
  },
  "missing": [{ "store": "sons", "key": 9, "path": "", "reason": "NotReadableError" }]
}
```

(Os valores são ilustrativos.)

Regras:

1. **Registros sem tradução.** `key` é a chave no banco; `value` é o registro como estava, com os nomes de campo de hoje. Só o envelope novo está em inglês.
2. **`Blob`** vira `{ "$file": caminho }`.
3. **Lista numérica** (`Float32Array`) vira `{ "$file": caminho, "array": "float32", "length": n }`. Bytes em little-endian, precisão inteira. O `para16` de `app/licoes.js` **não** serve: ele perde precisão.
4. As duas trocas valem em qualquer profundidade do registro. Campo `undefined` é omitido.
5. **`files`** lista todos os arquivos de todas as partes, menos `backup.json` e `README.txt`. `crc32` tem 8 dígitos hexadecimais minúsculos e é o mesmo valor do cabeçalho do ZIP.
6. Dois campos podem apontar para o mesmo arquivo. O exportador da versão 1 não precisa fazer isso.
7. **`missing`:** o campo que não pôde ser lido fica `null`, e aqui se diz qual foi. `path` é o caminho dentro do registro (`"corte"`), vazio quando é o valor inteiro.
8. **`preferences`** usa os nomes sem o prefixo `coaxo-`. Chave ausente quer dizer que a pessoa nunca mexeu nela.
9. Valor de tipo desconhecido (`Map`, `Date`, outra lista numérica): a exportação falha com erro claro, em vez de perder o dado calada. Nenhum aparece no código atual.

### Partes

- O preparo cria uma parte nova quando a próxima mídia passaria de **500 MB** (`MAX_PART_BYTES`), ou de 60 mil entradas. O valor foi escolhido, não medido; a tarefa T5 confere no aparelho.
- Uma mídia nunca é dividida entre partes.
- **Cada parte leva o `backup.json` completo**; só `part.number` muda. As partes têm o mesmo `exportId`. Assim, qualquer uma traz o álbum inteiro em texto, e a ordem de importar não importa.

### Evolução

- Mudança incompatível: `version` sobe. Quem importa recusa versão maior que a que conhece, com "Este arquivo é de uma versão mais nova do Coaxo".
- Campo novo e opcional não sobe a versão. Quem importa ignora campo que não conhece.

### Obrigações de quem importa

Para o app novo. Não descreve telas.

**Não duplicar, não apagar.** Os números (`key`) só valem no aparelho de origem: em outro, `12` é outro registro. Quem importa dá números novos, refaz as cinco ligações e reconhece o que já existe assim:

| Loja | É o mesmo quando batem |
| --- | --- |
| `fichas` | `quando`, `origem`, `duracao` e `titulo` |
| `sons` | acompanha a ficha |
| `encontros` | `sci` e `quando` |
| `licoes` | `sci` e `quando` |
| `ensinadas` | `sci` |
| `fotos` | tamanho e CRC-32 de `corte` e de `inteira`; se a ficha dona já existe, a foto dela não entra outra vez |

- O que já existe no aparelho vence; a importação completa o que falta, como um som que estava em outra parte.
- `ensinadas` é um resultado calculado a partir das `licoes`. Se a espécie já existe e entraram lições novas, o certo é treinar de novo.
- Preferência só entra se estiver vazia no destino. `capas` se junta por espécie.
- Ligação quebrada não é erro: o encontro entra sem o registro.
- **Mesma origem:** `/coaxo/` e `/coaxo/novo/` têm o mesmo endereço base e veem o mesmo banco `coaxo`. Importar no mesmo navegador de onde saiu tem de resultar em **zero itens novos**. O app novo não pode subir a versão do banco enquanto o site atual existir: o atual pede a versão 3 e deixaria de abrir.

**Desconfiar do arquivo.** Ele pode vir de qualquer pessoa:

- Recusar se `format` não for `coaxo-backup`, se faltar `backup.json` ou se houver entrada comprimida.
- Só ler entradas listadas em `files`, conferindo `bytes` e `crc32`.
- Validar tipos e limites antes de gravar, e tratar todo texto como texto, nunca como HTML.
- Gravar numa transação, ou de um jeito que permita repetir: falha no meio não deixa dados pela metade.

## Desenho técnico

### Arquivos

| Arquivo | Mudança | Estilo |
| --- | --- | --- |
| `app/zip-writer.js` | **novo**: CRC-32 e montagem do ZIP | código novo: inglês, 100 colunas, um comando por linha |
| `app/album-export.js` | **novo**: retrato do banco, `backup.json`, partes | idem |
| `app/album-export-ui.js` | **novo**: a folha, o progresso, salvar e compartilhar | idem; textos em português |
| `app/gravacoes.js` | função `retrato()` | jeito do arquivo |
| `app/app.js` | botão nos Ajustes, ligação do toque, `VERSAO` | jeito do arquivo |
| `app/sw.js` | `CACHE` e os três arquivos em `BASICO` | jeito do arquivo |
| `testes/testar_exportar.mjs` | **novo**: unidade e navegador | inglês |
| `CLAUDE.md` | os arquivos novos no mapa | — |

Sem biblioteca nova: o ZIP sem compressão é pequeno o bastante para escrever à mão, e o projeto não usa CDN.

### Ler sem encher a memória

O tamanho vem dos sons. WAV mono de 16 bits a 32 kHz (`TAXA`, `app/som.js:2`) dá 3,84 MB por minuto, e uma gravação vai até 15 minutos (`LIMITE`, `app/app.js:27`): **57,6 MB**. Se o aparelho não aceitar 32 kHz, vale a taxa dele (`app/som.js:18-20`): a 48 kHz, 86,4 MB. Vinte gravações longas passam de 1 GB, então montar tudo na memória derrubaria a aba.

1. `retrato()` abre **uma** transação de leitura nas seis lojas e devolve chaves e valores (`getAllKeys` e `getAll`). Uma só transação evita ficha sem som, se algo for gravado no meio. Os `Blob` vêm como referência.
2. Cada mídia é lida em pedaços de 4 MB (`blob.slice(...).arrayBuffer()`) só para calcular o CRC-32. A barra anda por bytes lidos, e o cancelamento é conferido a cada pedaço.
3. As partes são divididas, e o `backup.json` é montado.
4. O ZIP é `new Blob([cabeçalho, blob, cabeçalho, blob, …, índice])`: os sons e fotos entram por referência. A parte só é criada quando a pessoa toca no botão dela.

Se um `Blob` falhar na leitura, vai para `missing`. Proibido: base64, `JSON.stringify` de áudio ou `arrayBuffer()` de uma gravação inteira.

### Android, iPhone e computador

| Caminho | Como | Cuidado |
| --- | --- | --- |
| Salvar | link com `download`, como `baixar` (`app/app.js:381`) | `baixar` solta o endereço em 60 s, o que pode ser pouco para arquivo grande. A tela nova guarda o endereço até preparar outro arquivo ou sair da página |
| Compartilhar | `navigator.share({ files })`, só se `navigator.canShare({ files })` disser que sim | exige um toque na hora: por isso preparar e salvar são dois toques |

- **Android (Chrome):** o caminho é Salvar. O Chromium só compartilha tipos de uma lista, e `.zip` não está nela ([código](https://raw.githubusercontent.com/chromium/chromium/main/chrome/browser/webshare/share_service_impl.cc)). `canShare` pode não avisar, então falha ao compartilhar sempre aponta para Salvar.
- **iPhone, no Safari:** Salvar vai para os Downloads do app Arquivos.
- **iPhone, instalado na tela de início:** o download é o ponto mais incerto; Compartilhar, com "Salvar em Arquivos", é a alternativa. **Conferir no aparelho (T5).**
- **iPhone, dados separados:** esperamos que o app instalado e o Safari não dividam o que guardam. Não achamos isso confirmado nas páginas lidas; conferir na T5. O texto da folha já manda exportar nos dois.
- **Pressa no Safari:** ele pode apagar os dados de um site depois de sete dias de uso sem nenhum toque nele ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)).
- **Mac:** o Safari pode abrir o ZIP sozinho e deixar uma pasta. A `README.txt` pede para guardar o `.zip`.

### CACHE e VERSAO

- `CACHE`: `coaxo-10-1` → `coaxo-10-2` (`app/sw.js:3`). `VERSAO`: `10.2, de <data da publicação>` (`app/app.js:31`). Sempre juntos.
- Os três arquivos novos entram em `BASICO`, para exportar sem internet.
- O nome novo casa com `/^coaxo-\d/`, então `reaproveitar` traz os modelos já baixados (`app/sw.js:12-17`).
- Não mudam: `versao` de `especies.json` e de `olho.json`, e o cache `coaxo-fotos`.
- `appVersion` do arquivo é o número de `VERSAO`, sem a data, passado por `app.js`: nada de terceiro lugar para a versão.

## Partes e contratos

| Parte | O que entrega | Contrato | Depende de |
| --- | --- | --- | --- |
| T1 ZIP | `app/zip-writer.js` e testes | `crc32OfBlob(blob, { onBytes, signal }): Promise<number>`; `buildZip(entries): Blob`, com `entries: [{ path, blob, crc32, modifiedAt }]`. Não lê os `Blob` em `buildZip` | — |
| T2 Dados | `retrato()` em `gravacoes.js`, `app/album-export.js` e testes | `retrato(): Promise<{ [loja]: [{ key, value }] }>`; `readPreferences(storage)`; `summarize(snapshot, preferences): counts & { isEmpty }`; `prepareExport({ snapshot, preferences, appVersion, now, onProgress, signal }): Promise<{ parts: [{ name, bytes, build(): Blob }], counts, missing }>`. `onProgress` recebe de 0 a 1. Cancelar rejeita com `AbortError` | contrato da T1 |
| T3 Tela | `app/album-export-ui.js`, botão nos Ajustes, textos e erros | `createAlbumExport({ $, folha, recado, isListening, appVersion })` devolve `{ open }`. Usa só o que a T2 devolve; até lá, um objeto de mentira | contrato da T2 |
| T4 Exemplo | `testes/exemplos/backup-v1.zip`, com dados inventados | segue a seção do formato; tem as seis lojas, uma ligação quebrada, um item em `missing` e textos com `<b>` e acentos. Serve de prova para o app novo | T1 e T2 |
| T5 Integração | `sw.js`, `VERSAO`, `CLAUDE.md`, teste no navegador e roteiro nos aparelhos | versão 10.2 pronta para o QA | T1 a T4 |

T1, T2 e T3 andam ao mesmo tempo. Só a T3 mexe em `app.js`, menos na linha `VERSAO`, que é da T5.

## Testes e critérios de aceite

### Automáticos, em `testes/testar_exportar.mjs`

O programa procura `apps/legacy` e, se não existir, usa `app`: assim serve nos dois ramos sem mudança.

Sem navegador:

- CRC-32 de `123456789` é `cbf43926`; vazio é `00000000`; o resultado não depende do tamanho do pedaço.
- `unzip -t` e o `zipfile` do Python abrem o ZIP, e os bytes de cada entrada são iguais aos originais.
- `Float32Array` vai e volta sem mudar um bit; as cinco ligações, a chave `'solta…'` e a ligação quebrada são preservadas.
- Com um limite pequeno, as partes se dividem, cada uma leva o `backup.json` completo e nenhuma mídia falta ou se repete.
- `Blob` que falha vai para `missing`, e o resto sai. Cancelar rejeita e não entrega arquivo.

No navegador (Playwright), com um banco preparado:

- As contagens da folha batem com o banco; o download abre; o conteúdo bate com o banco, inclusive `capas`; a chave `coaxo-fotos` não aparece.
- O banco e o `localStorage` ficam idênticos antes e depois.
- Banco vazio, escuta em andamento, cancelar e falha de leitura mostram os textos certos.
- Funciona sem internet, depois de a versão nova estar instalada.
- Quem tinha a 10.1 com dados passa para a 10.2 sem perder nada.

`testes/testar_regras.mjs` e `testes/testar_app.mjs` continuam passando. Na `main` não se sabe por que `testar_app.mjs` falha no microfone sem `CANAL=chromium`; rodar com ele.

### Em aparelhos de verdade

| Aparelho | Conferir |
| --- | --- |
| Android, Chrome, no navegador e instalado | salvar arquivo pequeno e de umas 500 MB, e abri-lo no computador |
| iPhone, Safari e instalado | o mesmo; Salvar, Compartilhar e se os dados são separados |
| Computador, Chrome e Safari | salvar e abrir |

Em cada um: a aba não fecha sozinha, e o arquivo abre com o número certo de sons e fotos. Anotar o tempo e o tamanho.

### Está pronto quando

1. Os testes automáticos passam e a tabela de aparelhos está preenchida.
2. Um álbum real, com som, foto, capa e espécie ensinada, foi exportado e conferido item por item.
3. `CACHE` e `VERSAO` dizem 10.2, e os arquivos novos estão em `BASICO`.
4. `backup-v1.zip` está no repositório.
5. Há 2 OKs da revisão, como pede o processo.
6. Depois de publicado: a versão 10.2 aparece nos Ajustes de um celular que tinha a 10.1.

## Publicar e levar para `por-ordem-na-casa`

**Juntar na `main` publica na hora:** `publicar.yml` dispara com mudança em `app/**`. Só com autorização do Arthur, depois do QA.

1. Implementar num ramo criado da `main` e passar por testes, revisão e QA.
2. Com a autorização, juntar na `main` e conferir o site.
3. Logo depois, num ramo criado de `por-ordem-na-casa`: `git merge origin/main`. **Não** copiar à mão nem usar `cherry-pick`: o merge registra que a mudança já entrou.
4. Resolver a pasta. Um ensaio desse merge, com o Git 2.55 e mudanças de mentira, deu isto:
   - `app.js` e `sw.js` foram sozinhos para `apps/legacy/`.
   - Arquivo novo em `app/` dá `CONFLICT (file location)`, mas o Git já o põe em `apps/legacy/`. Basta conferir e fazer `git add`.
   - `CLAUDE.md` também mudou nos dois ramos: revisar e trocar `app/` por `apps/legacy/`.
5. Conferir: `git rev-parse origin/main:app` e `git rev-parse HEAD:apps/legacy` dão **o mesmo código**, e a pasta `app/` não existe. Rodar os testes.
6. Abrir o PR para `por-ordem-na-casa`.

Se der errado depois de publicar: `git revert` na `main` **com um `CACHE` novo** (`coaxo-10-3`), nunca voltando ao nome antigo. Exportar só lê, então desfazer não afeta os dados.

## Riscos e cuidados

| Risco | O que fazer |
| --- | --- |
| `por-ordem-na-casa` chegar à `main` antes do passo 3 | a versão com exportação se perderia ou daria conflito grande. Fazer o passo 3 assim que publicar |
| Mudança no formato depois de publicado | a T4 fixa um exemplo; mudar exige `version` 2 |
| A pessoa achar que salvou, e não salvou | o texto pede para conferir; o app nunca sugere apagar os dados |
| Pouco espaço: o arquivo ocupa de novo o tamanho de tudo | mostrar o tamanho antes de salvar e dividir em partes |
| Pessoa que não abre o site antes da troca | os dados continuam no banco, que o app novo enxerga por ter a mesma origem. O arquivo é a segunda garantia, não a única |
| Lugar de espécie ameaçada num arquivo que circula | aviso na folha e na `README.txt`; ver D3 |
| O `sw.js` atual apaga os caches de outros apps da mesma origem (R8, `app/sw.js:24`) | não atinge a exportação, mas atinge o app novo; ver D4 |

## Dúvidas e respostas

Decisões de produto, todas do Arthur. O texto acima já segue a opção recomendada, menos no D4, que só entra se ele disser sim.

| Nº | Pergunta | Opções | Resposta |
| --- | --- | --- | --- |
| D1 | O que a pessoa exporta? | **A) sempre tudo, em partes se for grande (recomendada)**; B) deixar escolher sem os sons, menor, mas incompleto | |
| D2 | Onde fica o botão? | **A) só em Ajustes (recomendada)**; B) em Ajustes e no fim do Álbum, mais fácil de achar | |
| D3 | O lugar vai como está guardado? | **A) sim, com aviso (recomendada)**: é a cópia da própria pessoa; B) arredondar para uns 10 km, o que perde dado | |
| D4 | Corrigir já o R8, para o site atual parar de apagar caches alheios? | **A) sim, em commit separado nesta versão (recomendada)**: a correção precisa estar nos celulares antes do app novo; B) deixar para a entrega do app novo | |
| D5 | Quem testa num iPhone e num Android antes de publicar? | **A) Arthur indica as pessoas (recomendada)**; B) publicar sem esse teste, com risco maior no iPhone | |

Se o D4 for aprovado, a T5 muda só o filtro do `activate` em `sw.js`: apagar apenas nomes que casem com `/^coaxo-\d/` e não sejam o `CACHE` atual.
