# Exportar o álbum (site atual)

Situação: validada
Validada por: Arthur em 31/12/2026 (spec aprovada)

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
- Corrigir o R8 (o `sw.js` atual apaga caches de outros apps da mesma origem). Fica para a entrega do app novo (D4).
- Testar em iPhone e Android antes de publicar (D5).
- Mudar o banco: continua `coaxo`, versão 3.
- Substituir "Baixar o que ensinei" (`app/ensino.js:157`). Ele serve à fábrica, tem outro formato e continua igual.

## Inventário: o que fica no navegador

### Banco IndexedDB `coaxo`, versão 3 (`app/gravacoes.js:5-9`)

| Loja | Chave | Conteúdo | Onde nasce | Entra? |
| --- | --- | --- | --- | --- |
| `fichas` | `id` automático | os registros: data, lugar, origem, duração, achados, dúvidas, conferência, fotos com o olhar do modelo | `app/app.js:246-249`, `app/registro.js:153-158` | sim |
| `sons` | o `id` da ficha | `Blob` WAV, mono, 16 bits | `app/gravacoes.js:20-24`, `app/som.js` (`fazerWav`) | sim |
| `fotos` | número automático, fora do valor | `{ corte, inteira, quadro, de? }`; `corte` e `inteira` são `Blob`; `de` é o crédito de foto do iNaturalist, um objeto `{ id, autor, lic }` | `app/gravacoes.js:33`, `app/foto.js:138-140`, `app/app.js:238`, `app/album.js:179` e `:184` | sim |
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

### Onde fica o botão

"Exportar meu álbum" aparece em dois lugares, e os dois abrem a mesma folha:

1. **Ajustes**, logo abaixo de "O que eu ensinei" (`folhaAjustes`, `app/app.js:402`).
2. **No fim do Álbum**, depois da última família:

```
  …última família do álbum…
  ──────────────────────────────────────
  Seu álbum fica só neste aparelho.
  Guarde uma cópia dele num arquivo.

  ( Exportar meu álbum )
```

- É a última coisa da tela, separada pelo fio (`--veio`). Botão só com contorno (`quieto`), sem ícone nem caixa: o dourado continua com as figurinhas e o botão principal.
- Aparece em todas as vistas e filtros ("Da região", "Do país", "As minhas"), com ou sem lugar escolhido, e também com o álbum vazio: a pessoa pode ter registros sem ter colado nada.
- Entra só **depois** de a última família ser desenhada. As famílias chegam aos poucos (`app/album.js:127-133`), e um botão que já estivesse ali fugiria do dedo.

### Caminho normal

1. A folha abre com as contagens, o tamanho e os avisos:

   > **Exportar meu álbum**
   >
   > Vai tudo o que está guardado neste navegador:
   > 34 encontros no álbum
   > 21 registros
   > 18 gravações
   > 25 fotos
   > 6 cantos ensinados, de 2 espécies
   >
   > Tamanho: cerca de 182 MB.
   >
   > O arquivo diz onde e quando você encontrou cada bicho, e as gravações podem ter vozes. Guarde com você e não publique.
   >
   > Se você usa o Coaxo instalado e também no navegador, exporte nos dois.
   >
   > **[ Preparar o arquivo ]**  Fechar

   Com mais de uma parte, a linha do tamanho diz: "Tamanho: cerca de 1,2 GB, em 3 arquivos."
2. Durante o preparo: "Preparando o arquivo", "Deixe esta tela aberta.", a barra de progresso e "Cancelar". Fechar a folha também cancela.
3. Pronto, com **um arquivo**:

   > **O arquivo está pronto**
   >
   > **[ Salvar o arquivo (182 MB) ]**  ( Compartilhar )

4. Pronto, com **várias partes**. O tamanho de cada uma aparece antes de salvar:

   > **São 3 arquivos, 1,2 GB ao todo**
   >
   > Salve todos: cada um leva uma parte dos sons e das fotos.
   >
   > **[ Salvar a parte 1 de 3 (498 MB) ]**  ( Compartilhar )
   > ( Salvar a parte 2 de 3 (487 MB) )  ( Compartilhar )
   > ( Salvar a parte 3 de 3 (215 MB) )  ( Compartilhar )

5. Depois do toque em Salvar, aparece embaixo: "Confira se o arquivo apareceu nos seus downloads antes de apagar qualquer coisa daqui." O app **não** diz "salvo": o navegador não informa se o download terminou.

**Fechar.** Toda folha da exportação termina com o botão "Fechar" (`quieto`, o último), como as outras folhas do app: a primeira, "O arquivo está pronto", a das partes, a do álbum vazio e as de erro. A única exceção é a do preparo, que tem "Cancelar". Fechar a folha pronta não interrompe um download já começado; abrir de novo volta à primeira folha.

Rótulos dos botões:

| Momento | Um arquivo | Parte `n` de `t` |
| --- | --- | --- |
| Ainda não tocado | Salvar o arquivo (182 MB) | Salvar a parte `n` de `t` (498 MB) |
| Já tocado | Salvar de novo (182 MB) | Salvar de novo a parte `n` de `t` (498 MB) |

- Só um botão fica cheio: o da primeira parte ainda não tocada. Quando todas foram tocadas, nenhum.
- "Compartilhar" só existe se o aparelho disser que aceita (seção "Android, iPhone e computador"). Ele não muda o rótulo de Salvar.
- Tamanhos em base 1.000, como os celulares mostram: MB sem casas decimais, GB com uma, vírgula decimal; abaixo de 1 MB, "menos de 1 MB".

### O que cada contagem quer dizer

| Linha | Conta |
| --- | --- |
| encontros no álbum | itens de `encontros` |
| registros | itens de `fichas`, com ou sem som |
| gravações | itens de `sons` |
| fotos | itens de `fotos`: as dos registros, as escolhidas para figurinhas e as que nada usa mais |
| cantos ensinados | itens de `licoes` |
| de N espécies | nomes diferentes (`sci`) em `licoes` |

- **"Espécies" conta todas as que a pessoa ensinou, em qualquer estado:** `sabe` (aprendeu), `sabia` (o app já reconhecia), `ainda nao` (tentou e não aprendeu) e as que ainda não têm gravações suficientes. É a mesma lista de "O que eu ensinei" (`resumo`, em `app/ensino.js:137-140`): as espécies saem só de `licoes`, e `ensinadas` só diz o estado de cada uma. A loja `ensinadas` vai inteira no arquivo de qualquer jeito. O texto não diz "aprendidas", porque nem todas foram.
- Linha com zero não aparece. Um só: "1 encontro no álbum", "1 registro", "1 gravação", "1 foto", "1 canto ensinado", "de 1 espécie".
- Se só houver fotos de figurinha escolhidas (`capas`), a folha mostra a linha das fotos; se nem isso, "As fotos escolhidas das suas figurinhas".

Exportar só lê. Nada é alterado nem apagado.

### Casos de erro

| Situação | O que acontece |
| --- | --- |
| Nada guardado nas seis lojas nem em `capas` | "Ainda não há nada para exportar. Grave um canto ou tire uma foto primeiro." Só com o botão "Fechar" |
| Escuta em andamento | recado "Pare a escuta antes de exportar." |
| Um som, uma foto ou um canto ensinado não pôde ser lido | a exportação continua, e o final diz o que faltou: "Não consegui ler 1 gravação, 2 fotos e 1 canto ensinado. O resto está no arquivo." |
| O banco não abre ou a leitura geral falha | "Não consegui ler o que está guardado. Feche as outras abas do Coaxo e tente de novo." Com "Fechar" |
| Outro erro no preparo | "Não consegui preparar o arquivo.", com "Tentar de novo" e "Fechar". Nenhum arquivo incompleto é oferecido |
| A pessoa fecha a folha de compartilhar do sistema (`AbortError`) | nada muda, e o botão continua lá |
| Compartilhar falha por outro motivo | aviso dentro da folha, abaixo do botão tocado e à vista: "Não consegui compartilhar. Use Salvar o arquivo." |
| A tela de exportar não baixa (ela só é carregada no toque) | a folha fecha, com o recado "Não consegui abrir a exportação. Confira a internet, feche o app e abra de novo." O resto do app continua |

Como montar o aviso do que não foi lido, a partir de `missing`:

| Loja | Texto (um; vários) |
| --- | --- |
| `sons` | "1 gravação"; "2 gravações" |
| `fotos` | "1 foto"; "2 fotos". Conta uma vez, mesmo que falhem `corte` e `inteira` |
| `licoes` | "1 canto ensinado"; "2 cantos ensinados" |
| `ensinadas` | "o que o app aprendeu de 1 espécie"; "o que o app aprendeu de 2 espécies" |

Só entram as lojas em que algo faltou, nesta ordem, com vírgulas e "e" antes da última. As duas últimas devem ser raras: os números de `licoes` e `ensinadas` vêm junto com o registro, então uma falha ali costuma derrubar a leitura inteira e mostrar o aviso de "Não consegui ler o que está guardado".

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

### `README.txt`

Texto completo, igual em todas as partes, menos o que está entre `{}`. UTF-8, fim de linha `CRLF` (para abrir bem em qualquer computador). `{data}` é a data local por extenso. O trecho entre `[[` e `]]` só entra quando há mais de uma parte.

```text
COAXO: CÓPIA DO SEU ÁLBUM

Feita em {data}, pela versão {versao} do Coaxo.
[[Este é o arquivo {n} de {t}. Guarde todos juntos: cada um leva uma parte
dos sons e das fotos.
]]
O QUE É
Uma cópia do que o Coaxo guardava no navegador em que você a fez: o álbum,
os registros, as gravações, as fotos, os cantos que você ensinou e os seus
ajustes.

COMO GUARDAR
Guarde o arquivo .zip inteiro, sem mudar nada dentro dele, num lugar seguro.
Se o computador abriu o .zip sozinho e deixou só uma pasta, baixe de novo ou
guarde a pasta inteira. É o .zip que o Coaxo vai saber ler.

COMO USAR
O Coaxo atual ainda não abre este arquivo. A nova versão do app, que está
sendo feita, vai poder trazer tudo de volta a partir dele. Até lá, não apague
o que está no app.

O QUE TEM DENTRO
sons/         suas gravações, em WAV. Abrem em qualquer tocador.
fotos/        suas fotos. "corte" é o quadro com o bicho; "inteira", a foto
              toda, já reduzida pelo app.
licoes/       os cantos que você ensinou, resumidos em números. Não são sons.
ensinadas/    o que o app aprendeu com eles.
backup.json   as datas, os lugares, as espécies e as ligações entre tudo.
Uma pasta só aparece se houver algo nela.

CUIDADO AO COMPARTILHAR
O arquivo diz onde e quando você encontrou cada bicho, e as gravações podem
ter vozes. Não publique. Lugares de espécies ameaçadas não devem circular.

FOTOS DE OUTRAS PESSOAS
Se você escolheu uma foto do iNaturalist para uma figurinha, ela também está
aqui. O nome do autor e a licença estão em backup.json, junto da foto, no
campo "de". Respeite a licença.

As espécies que o app indicou são palpites, não identificações confirmadas.

https://gustaluna.github.io/coaxo/
```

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

- O preparo cria uma parte nova quando a próxima mídia passaria de **500 MB** (`MAX_PART_BYTES`), ou de 60 mil entradas. O valor foi escolhido, não medido. A T5 confere no computador; em celular, fica sem conferir (D5).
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

- `counts` é o número de itens de cada loja, para conferir a leitura. Não é o texto da folha: lá, "espécies" são os nomes diferentes em `licoes`, e não o número de itens de `ensinadas`.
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
| `app/app.js` | botão nos Ajustes, ligação do toque nos dois lugares, `VERSAO` | jeito do arquivo |
| `app/album.js` | o convite e o botão no fim do Álbum | jeito do arquivo |
| `app/estilo.css` | o espaço e o fio do convite, uma regra | jeito do arquivo |
| `app/sw.js` | `CACHE` e os três arquivos em `BASICO` | jeito do arquivo |
| `testes/testar_zip.mjs`, `testar_exportar.mjs`, `testar_exportar_tela.mjs` | **novos**: o ZIP; os dados; a tela, no navegador | inglês |
| `CLAUDE.md` | os arquivos novos no mapa | — |

Sem biblioteca nova: o ZIP sem compressão é pequeno o bastante para escrever à mão, e o projeto não usa CDN.

### O botão nos dois lugares

- Os dois botões levam `data-exportar`. O dos Ajustes está na folha e é tratado em `$('conteudo-folha').onclick` (`app/app.js:442`); o do Álbum, no `click` do documento (`app/app.js:485`). Os dois chamam `open()`.
- No Álbum, o convite é um `<div class="guardar-copia">` acrescentado por `mais()` (`app/album.js:127-133`) quando a fila acaba: depois da última família, ou logo, se não houver nenhuma. Entra depois de `prender`, que usa o último elemento da tela.
- A tela do Álbum é reaproveitada quando nada mudou, e o convite fica junto. Não pode aparecer duas vezes.
- Ao sair e voltar com a lista ainda chegando, o Álbum de hoje já pode parar no meio (`vez` muda e a tela é reaproveitada). Nesse caso raro o convite também falta; o botão dos Ajustes continua lá. Corrigir isso está fora do escopo.

### Ler sem encher a memória

O tamanho vem dos sons. WAV mono de 16 bits a 32 kHz (`TAXA`, `app/som.js:2`) dá 3,84 MB por minuto, e uma gravação vai até 15 minutos (`LIMITE`, `app/app.js:27`): **57,6 MB**. Se o aparelho não aceitar 32 kHz, vale a taxa dele (`app/som.js:18-20`): a 48 kHz, 86,4 MB. Vinte gravações longas passam de 1 GB, então montar tudo na memória derrubaria a aba.

1. `retrato()` abre **uma** transação de leitura nas seis lojas e devolve chaves e valores (`getAllKeys` e `getAll`). Uma só transação evita ficha sem som, se algo for gravado no meio. Os `Blob` vêm como referência, e `blob.size` já dá o tamanho e o número de partes da primeira folha, sem ler nada.
2. Cada mídia é lida em pedaços de 4 MB (`blob.slice(...).arrayBuffer()`) só para calcular o CRC-32. A barra anda por bytes lidos, e o cancelamento é conferido a cada pedaço.
3. As partes são divididas, e o `backup.json` é montado. O tamanho mostrado nos botões é o final, com cabeçalhos.
4. O ZIP é `new Blob([cabeçalho, blob, cabeçalho, blob, …, índice])`: os sons e fotos entram por referência. A parte só é criada quando a pessoa toca no botão dela.

Se um `Blob` falhar na leitura, vai para `missing`. Proibido: base64, `JSON.stringify` de áudio ou `arrayBuffer()` de uma gravação inteira.

### Android, iPhone e computador

| Caminho | Como | Cuidado |
| --- | --- | --- |
| Salvar | link com `download`, como `baixar` (`app/app.js:381`) | `baixar` solta o endereço em 60 s, o que pode ser pouco para arquivo grande. A tela nova guarda o endereço até preparar outro arquivo ou sair da página |
| Compartilhar | `navigator.share({ files })`, só se `navigator.canShare({ files })` disser que sim | exige um toque na hora: por isso preparar e salvar são dois toques |

- **Android (Chrome):** o caminho é Salvar. O Chromium só compartilha tipos de uma lista, e `.zip` não está nela ([código](https://raw.githubusercontent.com/chromium/chromium/main/chrome/browser/webshare/share_service_impl.cc)). `canShare` pode não avisar, então falha ao compartilhar sempre aponta para Salvar.
- **iPhone, no Safari:** Salvar vai para os Downloads do app Arquivos.
- **iPhone, instalado na tela de início:** o download é o ponto mais incerto; Compartilhar, com "Salvar em Arquivos", é a alternativa.
- **iPhone, dados separados:** esperamos que o app instalado e o Safari não dividam o que guardam, mas não achamos isso confirmado nas páginas lidas. O texto da folha já manda exportar nos dois.
- **Não verificado (D5):** nada do comportamento em iPhone e Android foi testado em aparelho, nem será antes de publicar. O que está acima vem da documentação e do código dos navegadores.
- **Pressa no Safari:** ele pode apagar os dados de um site depois de sete dias de uso sem nenhum toque nele ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)).
- **Mac:** o Safari pode abrir o ZIP sozinho e deixar uma pasta. A `README.txt` pede para guardar o `.zip`.

### CACHE e VERSAO

- `CACHE`: `coaxo-10-1` → `coaxo-10-2` (`app/sw.js:3`). `VERSAO`: `10.2, de <data da publicação>` (`app/app.js:31`). Sempre juntos.
- Os três arquivos novos entram em `BASICO`, para exportar sem internet.
- O nome novo casa com `/^coaxo-\d/`, então `reaproveitar` traz os modelos já baixados (`app/sw.js:12-17`).
- **O `activate` de `sw.js` não muda** (D4). A 10.2 continua apagando todo cache que não seja `coaxo-10-2` ou `coaxo-fotos` (`app/sw.js:24`). Hoje isso não atinge ninguém, porque o app novo ainda não existe.
- Não mudam: `versao` de `especies.json` e de `olho.json`, e o cache `coaxo-fotos`.
- `appVersion` do arquivo é o número de `VERSAO`, sem a data, passado por `app.js`: nada de terceiro lugar para a versão.

## Partes e contratos

| Parte | O que entrega | Contrato | Depende de |
| --- | --- | --- | --- |
| T1 ZIP | `app/zip-writer.js` e testes | `crc32OfBlob(blob, { onBytes, signal }): Promise<number>`; `buildZip(entries): Blob`, com `entries: [{ path, blob, crc32, modifiedAt }]`. Não lê os `Blob` em `buildZip` | — |
| T2 Dados | `retrato()` em `gravacoes.js`, `app/album-export.js` e testes | `retrato(): Promise<{ [loja]: [{ key, value }] }>`; `readPreferences(storage)`; `summarize(snapshot, preferences): { encontros, registros, gravacoes, fotos, cantosEnsinados, especiesEnsinadas, capas, estimatedBytes, estimatedParts, isEmpty }`; `prepareExport({ snapshot, preferences, appVersion, now, onProgress, signal }): Promise<{ parts: [{ name, bytes, build(): Blob }], counts, missing }>`. `onProgress` recebe de 0 a 1. Cancelar rejeita com `AbortError` | contrato da T1 |
| T3 Tela | `app/album-export-ui.js`, os dois botões (`app.js`, `album.js`, `estilo.css`), textos e erros | `createAlbumExport({ $, folha, recado, isListening, appVersion })` devolve `{ open }`, que os dois botões chamam. Usa só o que a T2 devolve; até lá, um objeto de mentira | contrato da T2 |
| T4 Exemplo | `testes/exemplos/backup-v1.zip`, com dados inventados | segue a seção do formato; tem as seis lojas, uma ligação quebrada, um item em `missing` e textos com `<b>` e acentos. Serve de prova para o app novo | T1 e T2 |
| T5 Integração | `sw.js`, `VERSAO`, `CLAUDE.md`, teste no navegador e exportação grande no computador | versão 10.2 pronta para o QA. Não mexe no `activate` de `sw.js` | T1 a T4 |

Detalhes do contrato da T1:

- `onBytes(n)` recebe o **incremento**: os bytes do pedaço recém-lido, uma vez por pedaço, depois da leitura. A soma das chamadas dá `blob.size`; com um `Blob` vazio, não há chamada. Quem soma tudo e faz a conta de 0 a 1 é a T2.
- `crc32` é **número inteiro sem sinal** (de 0 a 4.294.967.295), tanto no que `crc32OfBlob` devolve como no que `buildZip` recebe. O texto de 8 dígitos hexadecimais existe só no `backup.json`, e quem converte é a T2.
- `modifiedAt` aceita milissegundos ou `Date`. No ZIP vai a hora local, com precisão de 2 segundos, que é o limite do formato.

T1, T2 e T3 andam ao mesmo tempo. Só a T3 mexe em `app.js`, menos na linha `VERSAO`, que é da T5.

## Testes e critérios de aceite

### Automáticos

Cada tarefa tem o seu arquivo, para ninguém mexer no do outro:

| Arquivo | Dono | O que testa |
| --- | --- | --- |
| `testes/testar_zip.mjs` | T1 | CRC-32 e ZIP, sem navegador |
| `testes/testar_exportar.mjs` | T2 | retrato, contagens, `backup.json`, `README.txt`, partes e `missing`, sem navegador |
| `testes/testar_exportar_tela.mjs` | T3; passa para a T5 quando a T3 terminar | os botões, a folha, os textos e os erros, no navegador. Enquanto a T2 não chega, com dados de mentira |

A T5 troca os dados de mentira pelos de verdade e acrescenta, no mesmo arquivo da tela, o que precisa do conjunto: conteúdo do download, sem internet e passagem da 10.1 para a 10.2. Cada arquivo roda sozinho com `node`. O da tela usa uma porta diferente da 8123, que é de `testar_app.mjs`.


Cada programa procura `apps/legacy` e, se não existir, usa `app`: assim serve nos dois ramos sem mudança.

Sem navegador (T1 e T2):

- CRC-32 de `123456789` é `cbf43926`; vazio é `00000000`; o resultado não depende do tamanho do pedaço.
- `unzip -t` e o `zipfile` do Python abrem o ZIP, e os bytes de cada entrada são iguais aos originais.
- `Float32Array` vai e volta sem mudar um bit; as cinco ligações, a chave `'solta…'` e a ligação quebrada são preservadas.
- Com um limite pequeno, as partes se dividem, cada uma leva o `backup.json` completo e nenhuma mídia falta ou se repete.
- As contagens: cantos vêm de `licoes`; espécies são os nomes diferentes em `licoes`, sem repetir, com `sabe`, `sabia`, `ainda nao` ou sem estado, e batem com a lista de "O que eu ensinei"; o singular sai certo.
- A `README.txt` sai igual ao texto da spec, com e sem o trecho das partes.
- `Blob` que falha vai para `missing`, e o resto sai. O aviso sai certo para cada loja, no singular, no plural e com várias juntas. Cancelar rejeita e não entrega arquivo.

No navegador (Playwright), com um banco preparado (T3 e T5):

- As contagens da folha batem com o banco; o download abre; o conteúdo bate com o banco, inclusive `capas`; a chave `coaxo-fotos` não aparece.
- Os botões dos Ajustes e do fim do Álbum abrem a mesma folha.
- No Álbum, o convite é o último elemento, aparece uma vez só e continua assim ao trocar de vista, filtrar, sair e voltar; aparece também com o álbum vazio e sem lugar escolhido.
- Com partes, os botões mostram `n de t` e o tamanho **antes** do primeiro toque; depois, só o da parte tocada muda para "Salvar de novo". O tamanho mostrado bate com o do arquivo baixado.
- O banco e o `localStorage` ficam idênticos antes e depois.
- Banco vazio, escuta em andamento, cancelar e falha de leitura mostram os textos certos.
- Funciona sem internet, depois de a versão nova estar instalada.
- Quem tinha a 10.1 com dados passa para a 10.2 sem perder nada.

`testes/testar_regras.mjs` e `testes/testar_app.mjs` continuam passando. Na `main` não se sabe por que `testar_app.mjs` falha no microfone sem `CANAL=chromium`; rodar com ele.

### No computador, antes de publicar

- Uma exportação de umas 500 MB e uma de mais de uma parte, com sons inventados, no Chrome: a aba não fecha, e os arquivos abrem com o número certo de sons e fotos. Anotar o tempo e o tamanho.
- Se der, o mesmo teste do navegador no WebKit do Playwright, o motor do Safari. Ajuda a achar defeitos, mas **não** substitui um iPhone. Falha ali é anotada e levada ao Arthur.

#### Resultado (31/12/2026)

Chrome 159 sem janela, num Mac com M1 Pro e 16 GB, perfil novo em disco. Sons inventados de 15 minutos (57,6 MB cada) e 40 fotos (80 arquivos, 20 MB).

| Caso | Arquivos | Preparar | Salvar cada um | Conferido |
| --- | --- | --- | --- | --- |
| 8 gravações | 1, de 481 MB | 6 s | 1 s | 8 sons e 80 arquivos de foto |
| 20 gravações | 3, de 461, 461 e 250 MB | 14 s | 1 s | 20 sons e 80 arquivos de foto |

A aba não fechou, e `unzip -t` e o `zipfile` do Python abriram todos. Como sobra, por um erro no gerador (sons com o dobro do tamanho), 2,3 GB em 5 arquivos também passaram, preparados em 29 s. O tempo de salvar é o de um download local no computador; não diz nada sobre celular.

O teste do navegador passou também no WebKit do Playwright, menos a escuta em andamento, que ele não simula. Lá o banco só guarda `Blob` com perfil em disco.

### Não verificado, por decisão (D5)

A versão sai **sem teste em iPhone e Android**. Fica sem confirmação:

- salvar e compartilhar no iPhone, no Safari e com o app instalado;
- se o app instalado e o Safari guardam dados separados;
- se um arquivo de 500 MB cabe na memória de um celular;
- salvar no Android, no navegador e instalado.

Onde fica anotado:

- **No PR do ramo da implementação para a `main`**, cuja junção é a publicação. Quem abre o PR põe na descrição: "iPhone e Android não verificados, por decisão do Arthur (D5)", com a lista acima.
- **Nesta seção**, que é o registro permanente. O PR posterior para `por-ordem-na-casa` só aponta para cá.

Não se diz a ninguém que funciona no iPhone até alguém testar. O que as pessoas relatarem depois entra aqui.

### Está pronto quando

1. Os testes automáticos passam, e a exportação grande no computador foi feita e anotada.
2. Um álbum de teste, com som, foto, capa e espécies ensinadas em mais de um estado, foi exportado e conferido item por item.
3. Os dois botões funcionam.
4. `CACHE` e `VERSAO` dizem 10.2, e os arquivos novos estão em `BASICO`.
5. `backup-v1.zip` está no repositório.
6. Há 2 OKs da revisão, como pede o processo.
7. O PR do ramo da implementação para a `main` diz que iPhone e Android não foram verificados.
8. Depois de publicado, o site mostra a versão 10.2 num navegador que tinha a 10.1.

## Publicar e levar para `por-ordem-na-casa`

**Juntar na `main` publica na hora:** `publicar.yml` dispara com mudança em `app/**`. Só com autorização do Arthur, depois do QA.

1. Implementar num ramo criado da `main` e passar por testes, revisão e QA.
2. Abrir o PR desse ramo para a `main`, com a nota do que não foi verificado (D5). Com a autorização, juntar, o que publica, e conferir o site.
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
| **A exportação falhar no iPhone ou no Android**, sem ninguém ter testado (D5) | há dois caminhos, Salvar e Compartilhar; exportar só lê, então uma falha não estraga dados; as partes limitam o tamanho; corrigir em versão seguinte |
| Mudança no formato depois de publicado | a T4 fixa um exemplo; mudar exige `version` 2 |
| A pessoa achar que salvou, e não salvou | o texto pede para conferir; o app nunca sugere apagar os dados |
| Pouco espaço: o arquivo ocupa de novo o tamanho de tudo | mostrar o tamanho antes de salvar e dividir em partes |
| Pessoa que não abre o site antes da troca | os dados continuam no banco, que o app novo enxerga por ter a mesma origem. O arquivo é a segunda garantia, não a única |
| Lugar de espécie ameaçada num arquivo que circula | aviso na folha e na `README.txt`; a pessoa decide com quem divide (D3) |
| O `sw.js` atual, também na 10.2, apaga os caches de outros apps da mesma origem (R8, `app/sw.js:24`) | não atinge a exportação. **A entrega do app novo precisa corrigir antes de ele guardar qualquer cache**, com outra versão do site atual (D4) |

## Dúvidas e respostas

Decisões de produto, respondidas pelo Arthur em 31/12/2026, por meio do coordenador.

| Nº | Pergunta | Resposta |
| --- | --- | --- |
| D1 | O que a pessoa exporta? | Sempre tudo, em partes se for grande |
| D2 | Onde fica o botão? | Em Ajustes **e** no fim do Álbum |
| D3 | O lugar vai como está guardado? | Sim, com aviso |
| D4 | Corrigir já o R8, para o site atual parar de apagar caches alheios? | Não nesta versão. Fica para a entrega do app novo |
| D5 | Testar em iPhone e Android antes de publicar? | Não. Publicar sem esse teste; o comportamento no iPhone fica registrado como não verificado |

Dúvidas técnicas da implementação, respondidas pelo autor da spec em 31/12/2026. Não mudam comportamento nem escopo.

| De | Pergunta | Resposta |
| --- | --- | --- |
| T1 | `onBytes` recebe o incremento ou o total já lido? | O incremento |
| T1 | T1, T2 e T3 escrevem no mesmo arquivo de testes? | Não: um arquivo para cada uma, na seção "Automáticos" |
| T1 | De que tipo são `modifiedAt` e `crc32`? | Milissegundos ou `Date`; número sem sinal |
| T3 | "O arquivo está pronto" e as folhas de erro têm "Fechar"? | Sim, em todas, menos na do preparo, que tem "Cancelar" |

### Observações da implementação (T4 e T5, 31/12/2026)

Sem mudança de comportamento; ficam registradas.

- **`NaN` e `Infinity`:** um número assim dentro de um registro vira `null` no `backup.json`, sem aviso e sem entrar em `missing`. A regra 9 não cobre esse caso. Não achamos caminho no app atual que grave um.
- **Primeira visita:** os modelos só ficam guardados a partir da segunda visita (já era assim na 10.1). Logo depois de instalar, sem internet, o app avisa que não abriu o modelo, mas exportar funciona.
- **Tela estreita:** com 390 px de largura, "Compartilhar" fica embaixo de "Salvar", e não ao lado, como no desenho.
- **`VERSAO`** diz 31 de dezembro de 2026. Se a publicação for em outro dia, ajustar a data.
