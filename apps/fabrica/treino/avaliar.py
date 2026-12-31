#!/usr/bin/env python3
"""
avaliar.py - vê quanto o app acerta nas gravações da base, espécie por espécie.

Usa as mesmas regras do app (apps/legacy/decisao.js) e só gravações de fonte revisada ou suas.
Cuidado ao ler: muitas gravações do iNaturalist e do Xeno-canto já foram usadas para treinar
o modelo aberto, então o resultado aqui sai melhor do que na vida real. O teste de verdade é
com gravações novas, suas ou de um laboratório: python3 treino/avaliar.py --so-minhas
"""
import argparse, csv
from collections import Counter, defaultdict
import numpy as np
from cerebro import POUCAS, Cerebro
from conferir import BASE, FONTE_BOA, conferir

ap = argparse.ArgumentParser(description="Mede o acerto do app na base."); ap.add_argument("--so-minhas", action="store_true", help="só as gravações próprias"); a = ap.parse_args()
r = conferir(Cerebro()); cerebro, N, juntos = r["cerebro"], r["notas"], defaultdict(list)
for k, t in enumerate(r["trechos"]): juntos[t["gravacao"]].append(k)
placar, confianca = defaultdict(lambda: [0, 0, 0, 0, Counter()]), {n: [0, 0] for n in ("muito provável", "provável", "talvez")}; fora = 0
for l in r["linhas"]:
    if l["acervo"] not in (("próprio",) if a.so_minhas else FONTE_BOA) or l["veredito"] == "rejeitada" or l["sua_decisao"].startswith("n"): fora += 1; continue
    ouvidas = cerebro.decidir(N[juntos[l["gravacao"]]]); nomes = [cerebro.nomes[i] for i in ouvidas]; p = placar[l["especie"]]; p[0] += 1
    if l["especie"] in nomes: p[1] += 1; p[2] += nomes[0] == l["especie"]
    elif nomes: p[4][nomes[0]] += 1
    else: p[3] += 1
    if nomes:                        # o primeiro palpite, com a certeza que o app mostraria
        i, (nota, vezes) = next(iter(ouvidas.items())); c = "muito provável" if nota >= .75 and vezes >= 3 and cerebro.am[i] >= POUCAS else "provável" if nota >= .5 else "talvez"; confianca[c][0] += nomes[0] == l["especie"]; confianca[c][1] += 1
if not placar: raise SystemExit("Nenhuma gravação que sirva para avaliar.")
linhas = [dict(especie=e, gravacoes=p[0], ouviu=p[1], primeiro_palpite_certo=p[2], ficou_calado=p[3], so_ouviu_outras="; ".join(f"{k} ({v})" for k, v in p[4].most_common(3))) for e, p in sorted(placar.items())]
with open(BASE / "avaliacao.csv", "w", newline="", encoding="utf-8-sig") as f: w = csv.DictWriter(f, list(linhas[0])); w.writeheader(); w.writerows(linhas)
for l in linhas: print(f"{l['especie']:32} ouvida em {l['ouviu']:3} de {l['gravacoes']:3}   calado em {l['ficou_calado']:3}   {'só ouviu ' + l['so_ouviu_outras'] if l['so_ouviu_outras'] else ''}")
s = lambda c: sum(l[c] for l in linhas); print(f"\nNo total: ouviu a espécie certa em {s('ouviu')} de {s('gravacoes')} gravações e ficou calado em {s('ficou_calado')}. {fora} ficaram de fora da conta.")
for c, (certo, n) in confianca.items():
    if n: print(f"  quando diz “{c}”, o primeiro palpite está certo em {certo} de {n} ({certo / n:.0%})")
print(f"Tabela em {BASE / 'avaliacao.csv'}")
