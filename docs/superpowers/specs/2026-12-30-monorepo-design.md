# Monorepo: `apps/legacy` e `apps/fabrica`

Resumo curto, escrito junto com a implementação (Arthur pediu para implementar sem esperar um desenho completo).

## Intenção

Preparar o repositório para um app novo, lado a lado com o atual, sem mudar nada para quem usa. O requisito principal: o site publicado continua idêntico e no mesmo endereço `/coaxo/`.

## Decisões de Arthur

- Caminho lado a lado: o site atual é o legado; o app novo (Next.js estático) virá em `apps/web`, uma funcionalidade por vez; no fim ele ocupa o endereço do atual. (O plano de publicar os dois lado a lado foi trocado em 31/12/2026: veja a [spec do site novo](../../specs/2026-12-31-site-novo/spec.md).)
- Nome da pasta: `apps/legacy`.
- Passo 1: o site atual vira `apps/legacy`. Passo 2: a fábrica (`dados/` e `treino/`) entra ao lado.
- Descartado: reescrever tudo e trocar de uma vez; substituir tela por tela no mesmo endereço.

## Caminhos considerados para o passo 1

| Caminho | Troca | Situação |
| --- | --- | --- |
| Mover só `app/` para `apps/legacy/` | Menor mudança; a estrutura ainda fica pela metade | **Escolhido** (é o que o pedido do passo 1 descreve) |
| Mover também `dados/`, `treino/` e `testes/` | Estrutura completa de uma vez; mexe em muito mais caminhos | Feito no passo 2, à parte |
| Já criar `package.json` de workspaces na raiz | Sem uso enquanto não houver o app Next | Não feito |

## O que mudou no passo 1

- `app/` virou `apps/legacy/`, sem alterar o conteúdo de nenhum arquivo.
- `publicar.yml`: dispara com `apps/legacy/**` e envia `apps/legacy`.
- Caminhos em `iniciar.sh`, `testes/`, `treino/` e `dados/montar_fichas.py`.
- `CLAUDE.md`, `LEIA-ME.md`, `docs/BACKLOG.md` e `apps/README.md`.

## O que não muda

- O endereço, o conteúdo publicado e o `sw.js`: os caminhos dele são relativos à pasta publicada.
- O `CACHE` e a `VERSAO`: nenhum arquivo publicado mudou, então não há versão nova.
- Alguns textos dentro de `apps/legacy/` ainda dizem `app/` (por exemplo `dados/LEIA.txt`). Ficam assim de propósito, para o site continuar idêntico; acertar na próxima versão do app.

## Passo 2: a fábrica em `apps/fabrica`

Confirmado por Arthur: a fábrica é `dados/` e `treino/`. Ficou como **app** (e não infraestrutura) porque tem código, testes e dependências próprios.

- `dados/`, `treino/`, `requirements.txt` e `testes/testar_conferencia.py` foram para `apps/fabrica/`. Os testes do app continuam em `testes/`.
- Os programas acham a fábrica pela própria posição; o app é `../legacy` a partir dela. Podem ser chamados da raiz.
- `.gitignore` ignora os arquivos locais no lugar novo **e no antigo**: as gravações têm licença não comercial e não podem subir sem querer.
- **Arquivos locais não se movem sozinhos.** A base (`coaxo-base.zip` descompactado), as gravações e as fotos que estavam em `dados/` e `treino/` na raiz continuam lá depois do `git pull`. `apps/fabrica/treino/lugar_antigo.py` faz os programas principais pararem, sem mexer em nada, e mostrar como mover. Sem isso, `ensinar.py` esqueceria o que as gravações antigas ensinaram.
- A guarda cobre `cerebro.py` (e quem o usa), `montar_base_anuros.py` e `juntar_anuraset.py`. Os programas de foto que não passam por ela baixariam as fotos de novo (cerca de 8 GB).
- Uma base antiga pode ter em `gravacoes.csv` o caminho completo das gravações próprias; rodar `montar_base_anuros.py` com `--minhas` de novo acerta.

## Como conferir que a produção não muda

1. `git rev-parse origin/main:app` e `git rev-parse HEAD:apps/legacy` dão o mesmo código: é a mesma árvore, arquivo por arquivo.
2. Ligar o app com `bash iniciar.sh` e rodar os testes.
3. Depois de publicar (só quando chegar à `main`): abrir o site, conferir a versão no fim dos Ajustes e comparar alguns arquivos.

## Cuidados para depois

- Chegar à `main` dispara o `publicar.yml`, que publica de novo o mesmo conteúdo.
- Outros ramos que mexam em `app/` precisam ser conferidos ao juntar.
- App novo: vai usar o mesmo endereço do atual, então o banco IndexedDB `coaxo` (versão 3) precisa ser preservado, e o service worker novo substitui o `sw.js` atual na troca. Ver o item 1 do backlog.
- Rodar testes antes de publicar não entrou neste passo (backlog, F3).
