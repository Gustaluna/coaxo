# Apps do Coaxo

| Pasta | O que é | Endereço |
| --- | --- | --- |
| `legacy/` | o app que as pessoas usam: HTML, CSS e JavaScript puros, sem etapa de montagem | https://gustaluna.github.io/coaxo/ |
| `fabrica/` | os programas de coleta e de treino, que produzem os modelos e dados do app. Não é publicada | — |
| `web/` | o app novo (Next.js, site estático), que vai ocupar o endereço do atual. Por enquanto, uma página só, "em construção". Veja [`web/README.md`](web/README.md) | nenhum ainda: só no computador |

Só o `legacy/` é publicado (`.github/workflows/publicar.yml`); o `web/` passa a ser quando fizer tudo o que o atual faz. Os testes do app atual (`testes/`) continuam na raiz do repositório; os do app novo ficam em `web/`.

Para ligar o app atual no computador, na raiz: `bash iniciar.sh`.
