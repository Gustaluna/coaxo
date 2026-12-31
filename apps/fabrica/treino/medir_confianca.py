#!/usr/bin/env python3
"""
medir_confianca.py - acha a conta que transforma o que o app ouviu na porcentagem que ele mostra (apps/legacy/dados/regua.json, parte "canto").

Lê treino/provas_canto.json: uma linha para cada espécie que o app disse ter ouvido nas gravações de prova, com um treino feito sem elas.
  m: a nota; v: em quantas escutas; s: situação da espécie no lugar; r: quantas parecidas disputavam; am: amostras de treino;
  uma: aprendida com uma gravação só; ok: estava certa; tem_certa: o app também ouviu a espécie anotada; conj: de que prova veio.
Numa gravação solta só se sabe o nome do bicho principal: um achado a mais, quando o principal também foi ouvido, pode ser outro bicho de
verdade ao fundo. Esses não contam nem a favor nem contra. Nas noites de campo, em que tudo foi anotado, tudo conta.

Os descontos de rara, longe e fora não saem daqui: quase não há gravação de prova assim. Foram escolhidos, e estão em DESCONTOS.
Uso: python3 treino/medir_confianca.py          (mostra; com --gravar, muda o app)
"""
import json, sys
from pathlib import Path
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent; REGUA = RAIZ.parent / "legacy/dados/regua.json"
PESO = {"anuraset": .28, "silencio": .07, "inat_br": .20, "inat_ou": .15, "novas": .20, "sem_lugar": .10}      # quanto cada prova pesa: a do AnuraSet é grande, mas são só quatro lugares
DESCONTOS = {"esperada": 0, "rara": -.9, "longe": -2, "fora": -3.2}; TESTE, TETO_UMA = -.2, .65
FRASES = [(.9, "muito provável"), (.7, "provável"), (.4, "talvez"), (0, "pouco provável")]


def main():
    tudo = json.loads((RAIZ / "treino/provas_canto.json").read_text()); L = [l for l in tudo if "m" in l and l["s"] in ("esperada", "rara", "semLugar") and (l["ok"] or not l["tem_certa"] or l["conj"] in ("anuraset", "silencio"))]
    logito = lambda p: np.log(p / (1 - p)); X = np.array([[1, logito(np.clip(l["m"], .02, .995)), np.log(np.clip(l["v"], 1, 30)), l["s"] == "semLugar", l["r"] > 0] for l in L], float); y = np.array([l["ok"] for l in L], float)
    c = np.array([l["conj"] for l in L]); w = np.array([PESO[k] for k in c]) * len(L) / np.array([(c == k).sum() for k in c]); b = np.zeros(5); freio = np.diag([0, 4., 4., 4., 4.])
    for _ in range(60):                      # regressão logística, com um freio leve para nenhum número fugir
        p = 1 / (1 + np.exp(-X @ b)); g = X.T @ (w * (p - y)) + freio @ b; H = (X * (w * p * (1 - p))[:, None]).T @ X + freio; b -= np.linalg.solve(H, g)
    p = 1 / (1 + np.exp(-X @ b)); print("base %.3f, nota %.3f, vezes %.3f, sem lugar %.3f, rival %.3f" % tuple(b)); ate = 1.01
    for corte, frase in FRASES:
        q = (p >= corte) & (p < ate); ate = corte
        if q.any(): print(f"  {frase}: acertou {int(y[q].sum())} de {q.sum()} ({y[q].mean():.0%}); o app diria {p[q].mean():.0%}, em média")
    pal = [l["palpites"] for l in tudo if "palpites" in l and l["todas"]]; cand = [round(float(np.mean([q[k] for q in pal if len(q) > k])), 2) for k in range(3)]; print("  palpites, quando o app não tem certeza:", cand)
    if "--gravar" in sys.argv:
        r = json.loads(REGUA.read_text(encoding="utf-8")); r["canto"] = {"base": round(b[0], 3), "nota": round(b[1], 3), "vezes": round(b[2], 3), "situacao": {**DESCONTOS, "semLugar": round(b[3], 3)}, "teste": TESTE, "rival": round(b[4], 3), "tetoUma": TETO_UMA}; r["candidatas"] = cand
        REGUA.write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding="utf-8"); print("Gravado em", REGUA)


if __name__ == "__main__": main()
