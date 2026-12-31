# A fábrica do Coaxo

Os programas que juntam dados e treinam o que o app usa. Nada daqui é publicado; o que ela produz vai para `../legacy/`.

| Pasta ou arquivo | O quê |
| --- | --- |
| `dados/` | coleta de gravações e anotações feitas à mão |
| `treino/` | conferência, treino e medidas |
| `testes/` | `testar_conferencia.py` |
| `requirements.txt` | pacotes de Python |

Rode da raiz do projeto, com o caminho inteiro (por exemplo, `python3 apps/fabrica/treino/ensinar.py`). As mensagens e os textos de dentro dos programas falam `dados/` e `treino/` a partir desta pasta.

A base de cantos (`coaxo-base.zip`) se descompacta em `apps/fabrica/dados/`. Ela, as gravações e as fotos ficam só no computador (`.gitignore`).
