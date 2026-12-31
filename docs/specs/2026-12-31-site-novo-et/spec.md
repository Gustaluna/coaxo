# ET: preparar o endereço de teste para celular

**Situação:** validada, em desenvolvimento a partir da E1c juntada
**Validada por:** Arthur, em 31/12/2026, pela autorização única das specs de E2 a E12 e da ET (SN-10 da [spec geral](../2026-12-31-site-novo/spec.md))
**Base:** `por-ordem-na-casa`, já com a E1c. Pode correr junto com a E2
**Processo e estilo:** [`PROCESSO.md`](../../PROCESSO.md) e [`ESTILO.md`](../../ESTILO.md)

## Objetivo

Deixar o servidor local, a montagem e o roteiro prontos para o teste final nos dois celulares de Arthur, por um túnel temporário (SN-8). **Esta entrega não instala nada, não abre túnel e não põe nada no ar.**

## Fora do escopo

- Instalar o `cloudflared`, abrir o túnel, criar conta ou gastar. Tudo isso espera o sim de Arthur, no fim.
- Publicar pelo GitHub Pages, mexer em `main` ou no `publicar.yml`.
- `package.json`, o lockfile e tudo em `src/` e `e2e/`: são da E2.
- Compressão, cache ou login no servidor local.

## Comportamento esperado

Para quem usa o Coaxo, nada muda. Para quem testa:

1. Toda resposta do servidor local pede aos buscadores que não a guardem.
2. O canto toca no iPhone pelo servidor local como toca pelo GitHub Pages.
3. A montagem para, com uma mensagem clara, se aparecer qualquer coisa da base de gravações.
4. O README diz, passo a passo, como fazer uma sessão de teste e como encerrá-la.

## Desenho técnico

### `scripts/serve-site.ts`

- **`X-Robots-Tag: noindex` em todas as respostas:** 200, 206, 301, 404, 405 e 416, no novo e no `--site legacy`. Pôr num lugar só, antes de qualquer `writeHead`.
- **Entregar pedaços de arquivo** (`Range`). O Safari do iPhone pede áudio em pedaços e pode recusar um servidor que só manda o arquivo inteiro. O GitHub Pages manda pedaços: em 31/12/2026, um canto pedido com `bytes=0-99` voltou com `206` e `content-range: bytes 0-99/30465`. O servidor da E1c responde sempre `200`. Sem isto, o teste no iPhone acusaria um defeito que não existe no ar.

| Pedido | Resposta |
| --- | --- |
| Arquivo sem `Range` | `200` com `accept-ranges: bytes` |
| `bytes=a-b`, `bytes=a-` ou `bytes=-n` | `206`, com `content-range` e o tamanho do pedaço; `b` além do fim vale o fim, e `n` maior que o arquivo vale o arquivo todo |
| Começo igual ou maior que o tamanho do arquivo, ou `bytes=-0` | `416`, com `content-range: bytes */tamanho` |
| Vários pedaços, outra unidade ou texto malformado, como `bytes=10-5` | `200`, com o arquivo inteiro |
| `HEAD` | os cabeçalhos do `200`, sem corpo; `Range` não conta |

- **Nenhum caminho com `base_anuros` é servido:** resposta `404`, sem olhar maiúsculas, nos dois sites. O `--site legacy` abre `apps/legacy/` direto, sem passar pela montagem.
- `startSiteServer` e `readOptions` continuam com a mesma assinatura: a E2 usa os dois. O servidor continua só em `127.0.0.1`.

### `scripts/assemble-site.ts`

- Recusar qualquer arquivo ou pasta cujo caminho, a partir de `out/` ou de `apps/legacy/`, tenha o trecho `base_anuros`, sem olhar maiúsculas: na saída do app novo e nas pastas compartilhadas, inclusive pasta vazia ou de nome começado por ponto. Conferir **antes** de copiar. A listagem da E1c pula pastas vazias e nomes com ponto, então esta conferência precisa percorrer as pastas por conta própria.
- Mensagem: `Refusing to assemble: base_anuros must never be published`, com os caminhos.
- Se a pasta `_site/` antiga já foi apagada quando a montagem para, está certo: é o comportamento da E1c, para não sobrar uma versão velha.

### `apps/web/README.md`

Uma seção nova, "Testar no celular", logo antes de "O que há aqui". A ET não mexe em mais nada do arquivo. Conteúdo, em português simples:

1. **Antes da primeira vez:** instalar o `cloudflared` e pôr o teste no ar pedem o sim de Arthur. Sem ele, dá para fazer o passo 2 e ensaiar a troca no computador, mas não ligar o túnel (passo 3).
2. **Preparar:** no ramo `por-ordem-na-casa`, dentro de `apps/web/`: `npm ci`, `npm run build`, `npm run assemble`, `npm run serve`.
3. **Ligar o túnel,** em outra janela: `cloudflared tunnel --url http://127.0.0.1:4173`. Ele mostra um endereço novo a cada vez. Abrir nos celulares com `/coaxo/` no fim.
4. **Testar:** o que está em "QA em celular de verdade", na spec geral, e a lista de `revisao-final.md`.
5. **Ensaiar a troca:** parar o servidor (Ctrl+C), ligar o atual com `npm run serve -- --site legacy`, guardar registros, parar de novo e ligar o novo com `npm run serve`, na mesma porta. O túnel fica ligado, para o endereço não mudar.
6. **Encerrar:** desligar o túnel e o servidor, conferir que o endereço não abre mais e anotar no PR os aparelhos, as versões, a data e o que falhou. **Não anotar o endereço nem dados pessoais:** o repositório é público.
7. **Limites:** não pede conta; o endereço muda a cada sessão, então o ícone instalado de um dia não serve no outro; até 200 pedidos ao mesmo tempo; sem garantia de ficar no ar. Se pedir conta, cartão ou senha, parar e perguntar.
8. **Nunca** servir a raiz do repositório nem `apps/fabrica/`: só `_site/` ou `apps/legacy/`, pelo `npm run serve`.

## Partes e contratos

Uma parte só: os três arquivos são pequenos e um agente faz tudo.

| Parte | O que entrega | Arquivos (dono) | Depende de |
| --- | --- | --- | --- |
| P1 | Servidor, montagem e roteiro | `scripts/serve-site.ts`, `scripts/assemble-site.ts`, `tests/serve-site.test.ts`, `tests/assemble-site.test.ts`, a seção "Testar no celular" do `README.md`, uma linha em `revisao-final.md` se houver dúvida nova | E1c juntada |

**Ler:** esta spec; "QA em celular de verdade: o endereço de teste", na spec geral; os dois programas e os testes deles; o `README.md` de `apps/web/`.

**Junto com a E2:** a E2 usa os dois programas e não os edita. No README, a ET só acrescenta a seção dela. Quem juntar por último atualiza o ramo e roda tudo de novo.

## Testes e critérios de aceite

**Pronto quando:**

1. Há um teste de `X-Robots-Tag: noindex` para cada resposta: 200, 206, 301, 404 (com e sem `404.html`), 405 e 416, e para o `--site legacy`.
2. Há um teste para cada linha da tabela de pedaços, conferindo os bytes recebidos. Um pedaço de um arquivo de mais de 1 MB chega certo.
3. A montagem recusa `base_anuros` num arquivo, numa pasta, numa pasta vazia, em `Base_Anuros` e dentro de uma pasta compartilhada, e não copia nada. O servidor responde `404` para um caminho desses, nos dois sites. Com o repositório de hoje, monta como antes.
4. `npm run check`, `test`, `build`, `assemble` e `e2e` passam, com o resultado no PR.
5. No computador: `curl -I` e `curl -r 0-99` num canto, nos dois sites, com a saída no PR; e o canto da página da espécie toca no `--site legacy`.
6. Os passos 2 e 5 do roteiro foram seguidos no computador, sem o túnel. O PR diz que os passos com túnel **não foram testados**.
7. Só mudaram os arquivos da tabela.

## Riscos e cuidados

| Risco | Cuidado |
| --- | --- |
| Expor a base de gravações, que é de uso não comercial | A montagem e o servidor recusam o nome; o servidor só abre `_site/` ou `apps/legacy/` |
| Alguém ligar o túnel antes da hora | O README começa dizendo o que pede o sim de Arthur |
| O pedido de pedaços ainda falhar no iPhone | Só dá para confirmar no aparelho, no teste final. Se falhar, corrige-se antes da E13 |
| O endereço vazar enquanto o túnel está ligado | Ligar só durante o teste. O código e os dados do app já são públicos |

## Dúvidas e respostas

Nada em aberto para fazer a ET. No fim, Arthur autoriza instalar o `cloudflared` e pôr o teste no ar.
