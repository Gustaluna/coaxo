#!/usr/bin/env python3
"""Prova de que a conferência não se deixa enganar por título errado.

Usa o som de exemplo do app, uma Boana boans de verdade, com o nome certo e com nomes errados,
e um chiado que não é bicho nenhum. Uso: python3 testes/testar_conferencia.py   (leva um minuto)
"""
import subprocess, sys, tempfile
from pathlib import Path
RAIZ = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(RAIZ / "treino"))
from cerebro import UMA, Cerebro
from conferir import conferir
from ensinar import nomes_trocados

som = RAIZ.parent / "legacy/modelo/exemplo.mp3"
CASOS = [   # pasta, nome dito, de onde corta o som, veredito esperado, espécie que deve sair
    ("minhas", "Boana_boans", 0, "confirmada", "Boana boans"), ("conferir", "sapo_cururu", 12, "rejeitada", "sapo cururu"), ("conferir", "Boana_faber", 20, "rejeitada", "Boana faber"),
    ("minhas", "XC1008699", 1, "duvidosa", "Boana semilineata"), ("minhas", "XC1162253", 13, "duvidosa", "Dendropsophus branneri"),      # nomes de arquivos do Xeno-canto com outro som dentro
    ("conferir", "Boana_boans", 26, "confirmada", "Boana boans"), ("conferir", "Rhinella_diptycha", None, "rejeitada", "Rhinella diptycha"), ("conferir", "sapo_do_quintal_da_vovo", 5, "duvidosa", "sapo do quintal da vovo"),
    ("minhas", "XC972416", 7, "duvidosa", "Vitreorana parvula")]      # no Xeno-canto, esta gravação tem o nome antigo, Vitreorana uranoscopa
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    for k, (pasta, nome, ini, *_) in enumerate(CASOS):
        arq = t / pasta / nome / (f"{nome} caso{k}.wav" if nome.startswith("XC") else f"caso{k}.wav"); arq.parent.mkdir(parents=True, exist_ok=True)
        entrada = ["-f", "lavfi", "-i", "anoisesrc=d=9:a=0.2:seed=3"] if ini is None else ["-ss", str(ini), "-t", "12", "-i", str(som)]
        subprocess.run(["ffmpeg", "-v", "error", "-y", *entrada, str(arq)], check=True)
    subprocess.run([sys.executable, str(RAIZ / "dados/montar_base_anuros.py"), "--sem-sites", "--minhas", str(t / "minhas"), "--conferir", str(t / "conferir"), "--destino", str(t / "base")], check=True, stdout=subprocess.DEVNULL)
    (t / "conferir" / "autorizacoes.txt").write_text("caso5.wav; Fulana; mensagem de 25/12/2026\n", encoding="utf-8")       # só este tem o sim do autor... mas ainda não foi lido
    antes = {Path(l["arquivo"]).stem.split()[-1]: l for l in conferir(base=t / "base", celular={})["linhas"]}
    subprocess.run([sys.executable, str(RAIZ / "dados/montar_base_anuros.py"), "--sem-sites", "--minhas", str(t / "minhas"), "--conferir", str(t / "conferir"), "--destino", str(t / "base")], check=True, stdout=subprocess.DEVNULL)
    linhas = {Path(l["arquivo"]).stem.split()[-1]: l for l in conferir(base=t / "base", celular={})["linhas"]}
erros = 0
for k, (_, nome, _, espera, especie) in enumerate(CASOS):
    l = linhas[f"caso{k}"]; certo = l["veredito"] == espera and l["especie"] == especie; erros += not certo
    print(f"  {'ok ' if certo else 'ERRO'} dito “{l['nome_dito']}”: {l['veredito']} ({l['motivo']})")
certo = int(antes["caso5"]["trechos_bons"]) == 0 and int(linhas["caso5"]["trechos_bons"]) > 0 and int(linhas["caso0"]["trechos_bons"]) > 0; erros += not certo
print(f"  {'ok ' if certo else 'ERRO'} som de outra pessoa só ensina com a autorização anotada")
so, com = Cerebro(com_extra=False), Cerebro(); trocada = "Adenomera saci"; certo = nomes_trocados(so) == {trocada: UMA} and all(com.teto[k] == (UMA if com.nomes[d] == trocada else 1) for k, d in enumerate(com.dono) if d >= 0 and not com.normal[k]); erros += not certo
print(f"  {'ok ' if certo else 'ERRO'} o que o modelo aberto aprendeu com nome trocado ({trocada}) não passa de “talvez”")
sys.exit(f"{erros} caso(s) fora do esperado" if erros else 0)
