#!/usr/bin/env python3
"""
preparar_contraste.py - refaz os exemplos do que NÃO é a espécie que se quer ensinar (raro).

Quem aprende uma espécie nova precisa ver o resto do mundo também: aves, grilos, chuva, gente e, principalmente,
cantos de muitos outros anuros. Este programa escolhe esses exemplos na base e grava duas versões:
  - treino/fundo.npz, para treinar no computador;
  - apps/legacy/modelo/contraste.bin e contraste.json, menores, para ensinar no celular.
Também grava apps/legacy/modelo/CREDITOS-cantos.txt, com quem gravou cada canto usado no treino do app.

Uso:  python3 treino/preparar_contraste.py            (precisa da base)
"""
import json
from collections import defaultdict
from pathlib import Path
import numpy as np
from cerebro import MODELO, Cerebro, normalizar
from conferir import BASE, conferir, ler_csv, nao_anuros

NO_COMPUTADOR, DIA_NO_CELULAR, BICHOS_NO_CELULAR, ANUROS_NO_CELULAR = 3000, 700, 400, 900          # com menos sons do dia a dia, o que se ensina no celular se engana o dobro das vezes


def variados(grupo, n, semente=5):
    """n linhas, revezando as gravações: primeiro uma de cada, depois a segunda de cada..."""
    r = np.random.default_rng(semente); vez, ordem = defaultdict(int), []
    for k in r.permutation(len(grupo)): ordem.append((vez[grupo[k]], len(ordem), k)); vez[grupo[k]] += 1
    return np.sort([k for *_, k in sorted(ordem)[:n]]).astype(int)


def main(base=BASE):
    r = conferir(Cerebro(com_extra=False), base=base); cerebro, T, bons, x = r["cerebro"], r["trechos"], r["bons"], r["x"]
    # sons sem anuro: os do dia a dia, as aves e os insetos, e um pouco das noites em que os especialistas não marcaram nada
    f, g, onde, certeza = nao_anuros(base); noites = [k for k, t in enumerate(T) if "encosta" in t and not t["encosta"]]; quais = variados([T[k]["gravacao"] for k in noites], 600) if noites else []
    fx = np.vstack([f, x[[noites[k] for k in quais]]]); fg = np.array(list(g) + [f"AnuraSet {T[noites[k]]['gravacao']}" for k in quais], object); k = variados(fg, NO_COMPUTADOR)
    onde = np.array(onde + [[float(r["gravacoes"][T[noites[k]]["gravacao"]][c]) for c in ("latitude", "longitude")] for k in quais], "f8").reshape(-1, 2); certeza = np.array(certeza + [True] * len(quais))
    # anuros: um trecho de cada espécie, o mais parecido com o centro das gravações dela
    por = defaultdict(list); u = normalizar(x, cerebro.media)
    for i, t in enumerate(T):
        if bons[i] and "canta" not in t: por[r["especie"][i]].append(i)
    escolhidos = {e: ix[int((u[ix] @ u[ix].mean(0)).argmax())] for e, ix in sorted(por.items())}; nomes = np.array(list(escolhidos)); s = x[list(escolhidos.values())]
    np.savez_compressed(Path(__file__).with_name("fundo.npz"), x=fx[k].astype("f2"), g=fg[k].astype(str), onde=onde[k], certeza=certeza[k], sapos=s.astype("f2"), de=nomes)
    bicho = np.array([g.startswith(("iNaturalist ", "AnuraSet ")) for g in fg[k]]); q = np.sort(np.concatenate([np.flatnonzero(m)[variados(fg[k][m], n)] for m, n in ((~bicho, DIA_NO_CELULAR), (bicho, BICHOS_NO_CELULAR))])); a = np.sort(np.random.default_rng(6).permutation(len(nomes))[:ANUROS_NO_CELULAR]); m = np.vstack([fx[k][q], s[a]]).astype("<f2")
    (MODELO / "contraste.bin").write_bytes(np.array([len(q), len(a)], "<u4").tobytes() + m.tobytes()); (MODELO / "contraste.json").write_text(json.dumps(nomes[a].tolist(), ensure_ascii=False), encoding="utf-8")
    usadas = {t["gravacao"] for i, t in enumerate(T) if bons[i] or r["talvez"][i]}; fichas = [r["gravacoes"][q] for q in usadas if q in r["gravacoes"]] + (ler_csv(base / "nao_anuros.csv") if (base / "nao_anuros.csv").exists() else [])
    linhas = sorted({" - ".join(filter(None, (f.get("especie"), f["autor"], f["licenca"], f["pagina"]))) for f in fichas if f.get("pagina")})
    (MODELO / "CREDITOS-cantos.txt").write_text("Gravações que ajudaram a treinar o app, com autor e licença. As licenças Creative Commons pedem este crédito.\n\nSons do dia a dia (ESC-50) - Karol J. Piczak - CC BY-NC - https://github.com/karolpiczak/ESC-50\n" + "\n".join(linhas) + "\n", encoding="utf-8")
    print(f"{len(k)} sons sem anuro e {len(nomes)} espécies de anuro em fundo.npz; {len(q)} e {len(a)} em contraste.bin ({(m.nbytes + 8) / 1e6:.1f} MB); {len(linhas)} créditos")


if __name__ == "__main__": main()
