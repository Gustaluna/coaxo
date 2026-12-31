# Coaxo, app novo

O app novo, em Next.js, exportado como site estático e publicado em `/coaxo/novo/`, ao lado do atual (`apps/legacy/`, em `/coaxo/`). Plano e regras: [spec do site novo](../../docs/specs/2026-12-31-site-novo/spec.md). Processo e estilo: [`PROCESSO.md`](../../docs/PROCESSO.md) e [`ESTILO.md`](../../docs/ESTILO.md).

**Hoje (entrega E1):** uma página só, em português, que diz que o novo Coaxo está em construção e leva ao app atual. Não pede microfone, câmera nem lugar, não guarda nada no aparelho, não registra service worker e não aparece em buscadores.

## Como rodar

Precisa do Node 24, versão 24.15 ou mais (`.nvmrc`). Os comandos rodam dentro desta pasta, `apps/web/`.

```
npm ci
npm run check
npm test
npm run build
npm run assemble
npm run e2e
```

| Comando            | Faz                                                                                |
| ------------------ | ---------------------------------------------------------------------------------- |
| `npm ci`           | instala os pacotes nas versões anotadas                                            |
| `npm run dev`      | desenvolvimento em `/coaxo/novo/`; antes, `bash iniciar.sh` na raiz, na porta 8000 |
| `npm run check`    | gera os tipos das rotas, roda o Biome (formato e lint) e confere os tipos          |
| `npm test`         | testes de unidade (Vitest), em `tests/`                                            |
| `npm run build`    | exporta o site para `out/`                                                         |
| `npm run assemble` | junta `apps/legacy/` e `out/` em `_site/`, na raiz                                 |
| `npm run serve`    | serve `_site/` em http://127.0.0.1:4173/coaxo/                                     |
| `npm run e2e`      | testes no navegador (Playwright), em `e2e/`, sobre `_site/` já montado             |

Na primeira vez, `npx playwright install chromium` baixa o navegador dos testes. Para usar um já instalado: `CANAL=chrome npm run e2e`. Se a porta 4173 estiver ocupada: `E2E_PORT=4180 npm run e2e`.

## O que há aqui

| Onde                         | O quê                                                         |
| ---------------------------- | ------------------------------------------------------------- |
| `src/app/`                   | a página e o esqueleto (`layout.tsx`), com CSS Modules        |
| `src/styles/`                | cores e fontes (`tokens.css`) e regras gerais (`base.css`)    |
| `src/lib/site-paths.ts`      | o endereço do app novo e o do que é compartilhado com o atual |
| `scripts/assemble-site.ts`   | monta `_site/`                                                |
| `scripts/serve-site.ts`      | o servidor local, que imita os endereços do GitHub Pages      |
| `scripts/check-live-site.ts` | compara o site no ar com `_site/`                             |

## Regras

- **Modelos, fotos e cantos são de `apps/legacy/`.** O app novo usa os endereços de lá (`sharedUrl`), sem importar nem copiar. A montagem recusa, na saída do app novo, `.onnx`, `.wasm`, `.bin`, `.pac`, `.mp3`, arquivo com mais de 1 MB ou total acima de 10 MB.
- **A montagem também recusa** qualquer diferença entre `apps/legacy/` e o que vai para `/coaxo/`.
- **Para sair do app novo rumo a `/coaxo/`,** use `<a>`, não `<Link>`.
- **Nada de service worker nem de cache no app novo** antes de a correção do `sw.js` atual (entrega E1b) estar publicada.
- **Dados da pessoa:** os dois apps têm a mesma origem. Siga "Dados guardados no navegador", na spec, antes de tocar neles.

## Publicação e conferência

Um envio para `main` que mude `apps/legacy/`, `apps/web/` ou o `publicar.yml` publica os dois. A publicação roda `npm ci`, `check`, `test`, `build` e `assemble`; se algo falhar, nada é publicado. Os testes de navegador não rodam nela.

Depois de publicar, com `_site/` montado do mesmo commit:

```
node scripts/check-live-site.ts
```

Sem `--full`, compara o conteúdo dos arquivos de texto e só o tamanho dos outros. Com `--full`, compara tudo e gasta uns 150 MB do tráfego do mês. `--base` troca o endereço, por exemplo para o servidor local: `--base http://127.0.0.1:4173/coaxo/`. Arquivo que só existe no site no ar não é percebido. Falha de rede, 429 e 5xx são tentados mais duas vezes antes de virar diferença.

A "Versão de construção" no rodapé são os 7 primeiros caracteres do commit; montado no computador, aparece `local`. Para o `_site/` local ficar igual ao publicado: `NEXT_PUBLIC_BUILD_ID=$(git rev-parse HEAD) npm run build`.

**Limitação conhecida:** `/coaxo/novo` **sem a barra no fim** não abre para quem já usou o app atual, até a E1b. Divulgue sempre com a barra.
