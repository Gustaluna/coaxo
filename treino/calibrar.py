#!/usr/bin/env python3
"""
calibrar.py - acerta a régua de cada espécie do modelo aberto.

As notas do modelo aberto não se comparam entre si: numa espécie, 0,05 já é quase certeza; em outra, um
grilo tira 0,30. Com um corte só para todas, o app ficava mudo com a primeira e se enganava com a segunda.
Este programa mede, para cada espécie, até onde vai a nota de sons em que ela NÃO está (os limites ficam
em cerebro.py, em corte_seguro): barulhos e noites anotadas por especialistas, anuros de longe e anuros da
região dela. O corte fica acima disso, com uma folga.
O que muda é só a régua (o "ajuste" em apps/legacy/modelo/especies.json): depois dela, nota 0,20 quer dizer
"passou do que o barulho e as outras espécies alcançam", seja qual for a espécie.

Também ensina uma pergunta mais simples, "tem algum anuro cantando?" (o "anuro" do mesmo arquivo). É ela
que deixa o app dizer "ouvi um anuro, mas não sei qual" em vez de chutar um nome.

Você NÃO precisa rodar isto: a régua já vem acertada no app. Com menos gravações que as usadas aqui, ela ficaria
pior, e por isso o programa se recusa. Só vale refazer com a base inteira: os sites do mundo todo e o AnuraSet.

Uso:  python3 treino/calibrar.py
"""
import base64, json, sys, zlib
from collections import defaultdict
import numpy as np
from cerebro import CERTO, LONGE, MESMO, MODELO, PERTO, POUCAS, Cerebro, corte_seguro, ler, logito, normalizar, sigmoide
from conferir import BASE, do_anuraset, ler_csv, nao_anuros

FOLGA, FOLGA_POUCAS = 0.5, 1.5           # em logito: a nota ainda precisa ter 1,6 vez a chance do pior engano; 4,5 vezes se o modelo teve menos de 10 amostras
PISO = .02                               # nota crua abaixo disto nunca vale como certeza
CORTE_APP = .20                          # a menor nota que o app aceita de uma espécie esperada no lugar


def segunda_por_gravacao(notas, gravacao):
    """A segunda melhor janela de cada gravação, para cada espécie: um segundo solto não conta, como no app."""
    gs, de = np.unique(np.asarray(gravacao, str), return_inverse=True); o = np.argsort(de, kind="stable"); fim = np.searchsorted(de[o], np.arange(len(gs)), side="right"); ini = np.searchsorted(de[o], np.arange(len(gs)))
    return gs, np.stack([np.partition(notas[o[a:b]], -2, axis=0)[-2] if b - a > 1 else notas[o[a]] for a, b in zip(ini, fim)]), o[ini]


def ajustes(cerebro, notas, gravacao, donas, pontos, marcadas):
    """donas: em cada janela, o conjunto de espécies que cantam ali. marcadas: em cada janela, um especialista anotou tudo o que canta?
    Devolve quanto somar ao logito de cada espécie."""
    gs, s, um = segunda_por_gravacao(logito(notas), gravacao); de = {g: k for k, g in enumerate(gs)}; tem = defaultdict(set); mapa = cerebro.mapa(np.asarray(pontos, "f8")[um]); certas = np.asarray(marcadas, bool)[um]; corte = np.empty(len(cerebro.nomes)); ponto = np.array([str(q) for q in np.round(np.asarray(pontos, "f8")[um], 1)])
    for g, d in zip(np.asarray(gravacao, str), donas):
        for e in d: tem[e].add(de[g])
    for i, e in enumerate(cerebro.nomes):
        tipo = np.where(certas, CERTO, np.where(mapa[:, i] < .003, LONGE, PERTO)); ela = np.array(sorted(tem.get(e, ())), int); tipo[certas & np.isin(ponto, ponto[ela[certas[ela]]])] = MESMO; tipo[ela] = -1; corte[i], _ = corte_seguro(s[:, i], tipo)
    return logito(CORTE_APP) - np.maximum(corte + np.where(cerebro.am < POUCAS, FOLGA_POUCAS, FOLGA), logito(PISO))


def logistica(x, y, freio=333., passos=12):
    """Regressão logística com freio, em que o "sim" e o "não" pesam o mesmo no total. Devolve (pesos, viés)."""
    X = np.c_[x * 20, np.ones(len(x), "f4")].astype("f4"); peso = np.where(y, .5 / y.sum(), .5 / (~y).sum()) * len(y); w = np.zeros(X.shape[1]); trava = np.full(len(w), freio); trava[-1] = 1e-6
    for _ in range(passos):
        p = sigmoide(X @ w); f = X.T @ (peso * (p - y)) + trava * w; r = (peso * p * (1 - p)).astype("f4"); H = (X.T @ (X * r[:, None])).astype("f8"); H[np.diag_indices(len(H))] += trava; d = np.linalg.solve(H, f); w -= d
        if np.abs(d).max() < 1e-4: break
    return w[:-1] * 20, float(w[-1])


def tem_anuro(cerebro, x, notas, gravacao, donas, marcadas):
    """Uma linha de pesos que responde se há algum anuro cantando. Aprende com cantos que o modelo já ouve, de um lado, e com noites e sons do
    dia a dia em que ninguém marcou anuro, do outro. A nota 0,5 fica no ponto em que passam 1 em 100 sons do dia a dia, 3 em 100 trechos de noite
    sem marca (sempre escapa algum canto que ninguém anotou) e 5 em 100 trechos de ave, grilo ou cigarra. Estas gravações soltas não ensinam, só
    acertam o corte: um anuro pode estar cantando atrás do pássaro."""
    com, marcadas, g = np.array([bool(d) for d in donas]), np.asarray(marcadas, bool), np.asarray(gravacao, str); nosso = np.char.startswith(g, "não "); noite, dia, solta = marcadas & ~com & ~nosso, marcadas & nosso, nosso & ~marcadas
    sim = ~nosso & np.where(marcadas, com & (notas.max(1) >= .02), notas.max(1) >= .05); nao = noite | dia; u = normalizar(x, cerebro.media); parte = np.array([zlib.crc32(v.encode()) % 4 for v in g]); s = np.empty(len(u))
    def ensinar(fica): i = np.flatnonzero((sim | nao) & fica); return logistica(u[i], sim[i])
    for k in range(4): w, b = ensinar(parte != k); s[parte == k] = u[parte == k] @ w + b
    corte = max(np.quantile(s[m], q) for m, q in ((dia, .99), (noite, .97), (solta, .95)) if m.any()); w, b = ensinar(parte >= 0); f = 3 / max(np.median(s[sim]) - corte, .1)
    print(f"“Tem anuro?”: ouve {np.mean(s[sim] > corte):.0%} dos trechos com canto; passa em " + ", ".join(f"{np.mean(s[m] > corte):.1%} {n}" for m, n in ((dia, "dos sons do dia a dia"), (noite, "dos trechos de noite sem marca"), (solta, "dos de aves e insetos")) if m.any())); return w * f, float((b - corte) * f)


def juntar(base=BASE):
    """Tudo o que já foi ouvido: a base dos sites, as noites do AnuraSet e os sons sem anuro."""
    x, gravacao, donas, pontos, marcadas = [], [], [], [], []
    if (base / "trechos.csv").exists():
        z = np.load(base / "resumos.npz"); onde = dict(zip(z["nomes"], range(len(z["nomes"])))); ficha = {g["gbif"]: g for g in ler_csv(base / "gravacoes.csv")}; t = [t for t in ler_csv(base / "trechos.csv") if t["arquivo"] in onde]
        pode = {l["gravacao"]: l["outra_ouvida"] for l in ler_csv(base / "conferencia.csv") if l["veredito"] in ("duvidosa", "rejeitada") and float(l["nota_da_outra"] or 0) >= .5} if (base / "conferencia.csv").exists() else {}          # o nome não foi confirmado e soa como outra que vive ali: não é prova contra essa outra
        x.append(z["x"][[onde[q["arquivo"]] for q in t]]); gravacao += [q["gravacao"] for q in t]; donas += [{q["especie"], *filter(None, [pode.get(q["gravacao"])])} for q in t]; marcadas += [False] * len(t); pontos += [tuple(float(ficha[q["gravacao"]].get(c) or "nan") for c in ("latitude", "longitude")) for q in t]
    t, ficha, r = do_anuraset(base); x.append(r); gravacao += [q["gravacao"] for q in t]; donas += [set(filter(None, q["encosta"].split(";"))) for q in t]; pontos += [(ficha[q["gravacao"]]["latitude"], ficha[q["gravacao"]]["longitude"]) for q in t]; marcadas += [True] * len(t)
    f, g, p, c = nao_anuros(base); x.append(f); gravacao += [f"não {q}" for q in g]; donas += [set()] * len(f); pontos += p; marcadas += c
    return np.vstack(x).astype("f4"), gravacao, donas, pontos, marcadas


def main():
    if not (BASE / "trechos.csv").exists(): sys.exit("Falta a base. Rode antes: python3 dados/montar_base_anuros.py --contato seu@email.com")
    cerebro = Cerebro(com_extra=False, cru=True); x, *resto = juntar(); tem, antes = len(set(resto[0])), ler(MODELO / "especies.json").get("medidas", 0)
    if tem < .8 * antes: sys.exit(f"A régua de hoje foi acertada com {antes} gravações, e a sua base tem {tem}. Com menos, o app se enganaria mais. Nada mudou.")
    gravar(cerebro, x, resto)


def gravar(cerebro, x, resto):
    notas = cerebro.notas(x); a = ajustes(cerebro, notas, *resto); w, b = tem_anuro(cerebro, x, notas, resto[0], resto[1], resto[3]); arq = MODELO / "especies.json"; info = json.loads(arq.read_text(encoding="utf-8")); info["ajuste"] = [round(float(v), 2) for v in a]; info["anuro"] = {"pesos": base64.b64encode(w.astype("<f2").tobytes()).decode(), "vies": round(b, 4)}; info["medidas"] = len(set(resto[0]))
    arq.write_text(json.dumps(info, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"); print(f"Régua acertada com {len(set(resto[0]))} gravações: {np.sum(a > .5)} espécies passam a ser ouvidas com nota menor, e {np.sum(a < -.5)} ficam mais exigentes. Recarregue o app.")


if __name__ == "__main__": main()
