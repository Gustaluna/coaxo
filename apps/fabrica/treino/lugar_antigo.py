"""A fábrica mudou de lugar: de dados/ e treino/, na raiz, para apps/fabrica/. O git leva os arquivos dele,
mas não o que ele ignora (a base de cantos, as gravações de quem usa este computador, o que foi baixado).
Se algo ficou no lugar antigo, é melhor parar: sem a base, ensinar.py esquece o que as gravações antigas ensinaram."""
import sys
from pathlib import Path

FABRICA = Path(__file__).resolve().parents[1]; RAIZ_DO_PROJETO = FABRICA.parents[1]
LOCAIS = ("dados/base_anuros", "dados/baixados", "dados/minhas_gravacoes", "dados/para_conferir", "dados/aprendido", "dados/fotos", "treino/baixados")


def conferir_lugar_antigo():
    velhas = [p for p in LOCAIS if (RAIZ_DO_PROJETO / p).is_dir() and any((RAIZ_DO_PROJETO / p).iterdir())]
    if not velhas: return
    passos = [f"  já existe apps/fabrica/{p}: junte à mão o que está em {p}, sem passar por cima" if (FABRICA / p).exists() else f"  mv {p} apps/fabrica/{p}" for p in velhas]
    sys.exit("Há arquivos seus no lugar antigo, e a fábrica agora fica em apps/fabrica.\nNada foi mudado. Na pasta do projeto, faça:\n" + "\n".join(passos))
