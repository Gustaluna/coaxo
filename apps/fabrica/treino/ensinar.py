#!/usr/bin/env python3
"""
ensinar.py - ensina espécies ao app com as gravações aprovadas da base.

Como funciona: o "ouvido" do app já sabe resumir 3 segundos de som em 1.280 números.
Aqui a gente mostra a ele exemplos da espécie e exemplos do que não é ela, e guarda o que ele
aprendeu em apps/legacy/modelo/extra.json. O app lê esse arquivo ao abrir.

Cuidados para o app não aprender errado:
  - só entram gravações que passaram por treino/conferir.py (ele roda sozinho no começo). Nas espécies que o app
    conhece mal, uma duvidosa também pode entrar, se for reconhecida por um modelo treinado com as das outras pessoas;
  - cada espécie é testada com gravações que ficaram de fora do treino, de outras pessoas (ou de
    outras noites, quando são poucas as pessoas). Se há só duas noites, cada uma precisa reconhecer a outra;
  - com uma noite só não há como testar: se a gravação é de fonte revisada, a espécie entra com o corte alto, e o app
    nunca passa de "talvez". Medido em 70 espécies que têm várias: aprendendo com uma noite, ele reconhece umas 46% das
    gravações de outras pessoas nas que conhecia mal; com duas, umas 68%;
  - entre os contraexemplos há cantos de muitos outros anuros: só com barulhos, o app aprenderia
    "isto é um anuro" em vez de "isto é esta espécie". Mas, se o modelo aberto ouve a espécie cantando ao fundo de uma
    gravação de outra, essa gravação não conta: seria ensinar que o canto dela não é dela;
  - cada espécie ganha o próprio corte, acima da nota que os outros sons alcançam (os limites ficam em
    cerebro.py, em corte_seguro); e o app ainda pede que duas escutas seguidas concordem;
  - se outra espécie canta quase igual e vive longe, o lugar desempata. Se vive na mesma região, as duas
    viram "gêmeas": o app diz uma e sempre avisa que pode ser a outra. Com mais de duas assim, não aprende;
  - só vai para o app a espécie que, assim, é ouvida em pelo menos metade das gravações de teste; com muitas
    gravações de campo, em que ela às vezes canta de longe, basta um quarto, se forem 8 ou mais. O corte é o
    mesmo: o app a ouve menos vezes, mas quando diz o nome dela a confiança é igual;
  - se o app já conhecia a espécie, a versão nova só entra se for melhor que a antiga.

Antes, monte a base:   python3 dados/montar_base_anuros.py --contato seu@email.com
(ou ponha em dados/aprendido/ o arquivo que o app baixa em "O que eu ensinei")
Depois:                python3 treino/ensinar.py
Tentar melhorar também as que o app já conhece bem:
                       python3 treino/ensinar.py --reforcar todas
                       python3 treino/ensinar.py --reforcar "Scinax x-signatus"
Desfazer tudo:         python3 treino/ensinar.py --esquecer
"""
import argparse, base64, csv, json, math, zlib
from collections import Counter
from pathlib import Path
import numpy as np
from cerebro import CERTA, CERTO, LONGE, MESMO, MODELO, PERTO, POUCAS, RAIZ, SEM_ANURO, TEM_ANURO, UMA, Cerebro, abrir_pesos, corte_seguro, ler, normalizar, sigmoide
from conferir import BASE, FONTE_BOA, SITES, conferir, ler_csv, nao_anuros, pessoa

EXTRA = MODELO / "extra.json"
GEMEAS = 2            # com quantas espécies da região o canto pode se confundir, no máximo
MINIMO = 2            # gravações de noites ou pessoas diferentes, para poder testar. Com só duas, as duas precisam se reconhecer
PESSOAS = 3           # com menos pessoas que isto, o teste é com outras noites
TIPICA = .6           # com uma noite só não há teste: supõe que outra gravação da espécie chega a esta nota. Medido em 70 espécies (dá .37 na mediana), é uma aposta cautelosa: o corte fica alto. E o app só diz "talvez" (UMA, em cerebro.py)
MESMO_SOM = .78       # gravações mais parecidas que isto são o mesmo vídeo ou a mesma noite, e contam uma vez só...
MESMO_AUDIO = .95     # ...a não ser que o site diga que são de dias ou lugares diferentes: aí, só se forem o mesmo áudio. Entre pessoas diferentes, o mais parecido que já vi foi 0,92
PARTES = 5            # os contraexemplos são testados em 5 partes, cada uma com um modelo que não a ouviu
FOLGA = .2            # quanto o corte sobe além disso, no caminho até a nota de um canto típico
DOBRAS = 8            # e as pessoas (ou noites) da espécie, em até 8 grupos
FREIO = 0.3           # quanto maior, mais simples o que ele aprende
CONFIA = 20           # com quantas gravações a variação da própria espécie passa a contar pela metade
JUNTO = .5            # numa gravação de outra espécie da região, o modelo aberto ouve esta com nota acima disto: deve estar cantando ao fundo, e a gravação não serve de contraexemplo
MELHORA = .04         # quanto o acerto precisa subir para valer a pena mexer numa espécie que o app já conhecia
CORTE_APP = .20       # a menor nota que o app aceita de uma espécie esperada no lugar (apps/legacy/decisao.js)
PERTO_KM = 300        # a menos que isto de uma gravação dela, a espécie pode estar
SEM_AUTOR = (None, "", "você", "acervo próprio", "sem autor confirmado")


class Resto:
    """Tudo o que não é a espécie, em cinco partes, com as somas já feitas: assim cada espécie leva poucos segundos.

    O jeito de aprender é a análise discriminante linear com freio, sobre resumos normalizados: acha a direção que melhor
    separa o centro da espécie do resto, levando em conta como o resto varia e, conforme há mais gravações, como a própria
    espécie varia de uma gravação para outra."""

    def __init__(self, u, grupo):
        gs = list(dict.fromkeys(grupo)); np.random.default_rng(7).shuffle(gs); de = {g: k % PARTES for k, g in enumerate(gs)}; self.u, self.parte = u, np.array([de[g] for g in grupo]); self.somas = [self.somar(np.flatnonzero(self.parte == k)) for k in range(PARTES)]

    def somar(self, ix):
        n, s, q = len(ix), np.zeros(self.u.shape[1]), np.zeros((self.u.shape[1],) * 2)
        for i in range(0, n, 8192): x = self.u[ix[i:i + 8192]]; s += x.sum(0, dtype="f8"); q += x.T @ x
        return n, s, q

    def sem(self, tirar, menos=None):
        """A média e a variação do resto, sem as linhas `tirar` e sem a parte `menos`."""
        n, m, q = 0, 0, 0
        for k in range(PARTES):
            if k != menos: a, b, c = self.somas[k]; r, t, v = self.somar(tirar[self.parte[tirar] == k]); n, m, q = n + a - r, m + b - t, q + c - v
        media = m / n; return media, q / n - np.outer(media, media)

    def modelo(self, resto, alvo, minhas, pesos):
        """alvo: o centro da espécie menos o som comum; minhas: as linhas dela, com pesos que somam 1. Devolve (w, b): nota 0 é um som comum, nota 1 é o centro."""
        media, S = resto; meu = pesos @ self.u[minhas].astype("f8"); z = (self.u[minhas] - meu) * np.sqrt(pesos)[:, None]; quantas = 1 / np.sum(pesos ** 2); a = quantas / (quantas + CONFIA) / 2
        C = (1 - a) * S + a * (z.T @ z); C[np.diag_indices(len(C))] += FREIO * np.trace(S) / len(S); w = np.linalg.solve(C, alvo); w /= w @ alvo; return w, -w @ media


def basta(certo, acertos): return certo >= .5 or (certo >= .25 and acertos >= 8)          # ouviu o bastante para ir para o app?


def segunda(notas): return np.sort(notas)[-min(2, len(notas))]          # a nota de uma gravação é a segunda melhor janela: um segundo solto não basta


def mediana(v, peso): o = np.argsort(v); p = np.cumsum(np.array(peso)[o]); return float(np.array(v)[o][np.searchsorted(p, p[-1] / 2)])


def segundas(notas, de, n):
    """A segunda melhor janela de cada gravação (de: o número da gravação de cada janela)."""
    o = np.lexsort((notas, de)); fim = np.searchsorted(de[o], np.arange(n), side="right") - 1; ini = np.searchsorted(de[o], np.arange(n)); return notas[o[np.maximum(fim - 1, ini)]]


def ajustar(resto, meus, tirar, d, tipo):
    """Ensina, testa cada grupo de pessoas (ou noites) com um modelo que não o ouviu e acerta o corte. meus: as linhas da espécie; tirar: essas e as que têm um pouco dela.
    d: as colunas da base; tipo: o de cada gravação que não é dela (CERTO, LONGE ou PERTO).
    Devolve um dicionário com pesos, viés, {gravação: passou no teste}, alarmes falsos, contraexemplos, espécies de canto parecido, gêmeas e as que atrapalham."""
    u = resto.u; linhas = {g: meus[d["gravacao"][meus] == g] for g in dict.fromkeys(d["gravacao"][meus])}; de = {g: d["prova"][l[0]] for g, l in linhas.items()}; folhas = {p: k % DOBRAS for k, p in enumerate(dict.fromkeys(de.values()))}; de = {g: folhas[p] for g, p in de.items()}
    # o centro de cada gravação, menos o som comum da fonte dela: num gravador fixo, o que se repete toda noite (grilo, água, chiado) não é da espécie
    comum = {}
    for f in {d["fonte"][l[0]] for l in linhas.values()}: n, soma = d["somas"][f]; fora = tirar[d["fonte"][tirar] == f]; comum[f] = (soma - u[fora].sum(0, dtype="f8")) / max(1, n - len(fora))
    uma = len(set(de.values())) == 1; centro = {g: u[l].mean(0) - comum[d["fonte"][l[0]]] for g, l in linhas.items()}; quantas = Counter(d["quem"][l[0]] for l in linhas.values()); peso = {g: quantas[d["quem"][l[0]]] ** -.5 for g, l in linhas.items()}      # quem tem muitas gravações pesa mais, mas não manda sozinho
    def aula(fora=None):
        gs = [g for g in centro if de[g] != fora]; p = np.array([peso[g] for g in gs]); p /= p.sum(); return p @ np.array([centro[g] for g in gs]), np.concatenate([linhas[g] for g in gs]), np.concatenate([np.full(len(linhas[g]), q / len(linhas[g])) for g, q in zip(gs, p)])
    tudo = resto.sem(tirar); W, b = resto.modelo(tudo, *aula()); provas = {}
    if uma: provas = dict.fromkeys(linhas, TIPICA)          # uma noite só: não há com o que testar
    for f in () if uma else dict.fromkeys(de.values()):       # cada dobra é julgada por um modelo que não a ouviu
        w, v = resto.modelo(tudo, *aula(f)); provas.update({g: segunda(u[l] @ w + v) for g, l in linhas.items() if de[g] == f})
    alto = mediana([provas[g] for g in linhas], [peso[g] for g in linhas]); nao = np.empty(len(u))
    for k in range(PARTES): w, v = resto.modelo(resto.sem(tirar, k), *aula()); m = resto.parte == k; nao[m] = u[m] @ w + v          # e cada contraexemplo também
    nao[tirar] = -99
    s = segundas(nao, d["de"], len(d["dona"])); tipo = np.where(s > -99, tipo, -1); conta = tipo >= 0; outras = d["dona"]; gemeas, atrapalham = [], None
    while True:
        corte, teto = corte_seguro(s, tipo, outras, gemeas); corte = max(corte + FOLGA * max(0, alto - corte), .6 * alto); certo = np.average([provas[g] >= corte for g in linhas], weights=[peso[g] for g in linhas]); piores = sorted((o for o, q in teto.items() if q >= .8 * corte), key=lambda o: -teto[o])
        if atrapalham is None: atrapalham = piores
        if certo >= .5 or not piores or len(gemeas) == GEMEAS or uma: break
        gemeas.append(piores[0]); tipo = tipo.copy(); tipo[np.unique(d["de"][d["onde"].get(piores[0], np.zeros(0, int))])] = -1          # canta igual e vive junto: aceita, mas o app sempre dirá que pode ser a outra. As noites em que a outra canta saem da conta
    piso = np.log(CORTE_APP / (1 - CORTE_APP)); escala = min(40, (1.735 - piso) / max(alto - corte, .08)); parecidas = sorted({o for o in set(outras[tipo == PERTO]) if np.median(s[(tipo == PERTO) & (outras == o)]) >= .5 * alto} | set(gemeas))    # no corte a nota é 0,20; num canto típico, uns 0,85
    return dict(pesos=W * escala, vies=(b - corte) * escala + piso, provas={g: p >= corte for g, p in provas.items()}, falsos=int((s[conta] >= corte).sum()), contra=int(conta.sum()), parecidas=parecidas, gemeas=sorted(gemeas), atrapalham=atrapalham)


def juntar_iguais(z, gravacao, noite, dia):
    """O mesmo som às vezes aparece com outro autor ou outra data. Junta essas gravações, para o teste não ser fácil demais.
    dia: {gravação: data e lugar, quando vêm de um site que os registra}."""
    limite = lambda a, b: MESMO_AUDIO if dia.get(a) and dia.get(b) and dia[a] != dia[b] else MESMO_SOM
    gs = list(dict.fromkeys(gravacao)); onde = [np.flatnonzero(gravacao == g) for g in gs]; novo = {g: noite[o[0]] for g, o in zip(gs, onde)}
    for a in range(len(gs)):
        s = z[onde[a]] @ z.T
        for b in range(a):
            if novo[gs[a]] != novo[gs[b]] and max(np.median(s[:, onde[b]].max(1)), np.median(s[:, onde[b]].max(0))) >= limite(gs[a], gs[b]): de = novo[gs[a]]; novo = {g: novo[gs[b]] if v == de else v for g, v in novo.items()}
    return np.array([novo[g] for g in gravacao], object)


def por_gravacao(notas, gravacao):
    m = {}
    for n, g in zip(notas, gravacao): m.setdefault(g, []).append(n)
    return {g: segunda(np.array(l)) for g, l in m.items()}


def onde_vive(cerebro, mapa, pontos, paises, e, ficha_mundo, minhas):
    """Em cada gravação da base: a espécie poderia estar ali? Vale o mapa do app; sem mapa, a lista de países e a distância até as gravações dela."""
    i = cerebro.indice.get(e); sem = np.isnan(pontos[:, 0])
    if i is not None and i in cerebro.com_mapa: v = mapa[:, i] >= .003
    else: v = np.array([p in set(ficha_mundo.get("paises", "").split(",")) for p in paises]) if any(paises) else np.zeros(len(pontos), bool)
    p = pontos[minhas]; p = np.unique(np.round(p[~np.isnan(p[:, 0])]), axis=0)
    for a, b in p[:60]: v = v | (111 * np.hypot(pontos[:, 0] - a, (pontos[:, 1] - b) * np.cos(np.radians(a))) < PERTO_KM)
    return v & ~sem


def nomes_trocados(cerebro):
    """Espécies que o modelo aberto conhece por poucas gravações, uma delas com o nome trocado (dados/onde_canta.csv diz quais). O que ele sabe pode ser o canto de outra: sozinho, só diz "talvez"."""
    trocadas = {l["especie"] for l in ler_csv(RAIZ / "dados" / "onde_canta.csv") if l["observacao"].startswith("nome trocado")}; return {e: UMA for e in sorted(trocadas) if e in cerebro.indice and cerebro.am[cerebro.indice[e]] < POUCAS}


def onde_gravaram(r):
    """Os lugares das gravações conferidas à mão. Perto deles o app espera a espécie, mesmo que o mapa do modelo não a ponha ali (catalogo.js, GRAVADA_KM).
    Só dessas: testado com os lugares de todas as aprovadas, o app não acertou mais e errou um pouco mais."""
    lugares = {}
    for l in r["linhas"]:
        g = r["gravacoes"].get(l["gravacao"], {})
        if l["motivo"].startswith("canto conferido à mão") and l["veredito"] in ("confirmada", "provável") and g.get("latitude") not in (None, "") and g.get("longitude") not in (None, ""): lugares.setdefault(l["especie"], set()).add((round(float(g["latitude"]), 1), round(float(g["longitude"]), 1)))
    return {e: sorted(p) for e, p in sorted(lugares.items())}


def main():
    ap = argparse.ArgumentParser(description="Ensina espécies ao app."); ap.add_argument("--reforcar", default="", help='"todas", ou espécies que o app já conhece bem, separadas por ";"')
    ap.add_argument("--esquecer", action="store_true", help="apaga tudo o que foi ensinado"); a = ap.parse_args()
    if a.esquecer: EXTRA.write_text('{"especies":[]}\n', encoding="utf-8"); return print("Pronto: o app voltou ao que sabia no começo.")
    r = conferir(Cerebro(com_extra=False)); ensinar(r, a.reforcar.strip() if a.reforcar.strip() == "todas" else {n.strip() for n in a.reforcar.split(";") if n.strip()})


def ensinar(r, reforcar=(), extra=EXTRA, base=BASE, so=None):
    cerebro, ficha, T = r["cerebro"], r["gravacoes"], r["trechos"]; vale = np.flatnonzero(r["bons"] | r["talvez"])          # o que não foi aprovado não ensina nem como contraexemplo
    fundo, g_fundo, p_fundo, c_fundo = nao_anuros(base); onde_fundo, certeza = {f"não {q}": p for q, p in zip(g_fundo, p_fundo)}, {f"não {q}": c for q, c in zip(g_fundo, c_fundo)}      # sons sem anuros: aves, chuva, motor, voz, silêncio
    z = np.load(Path(__file__).with_name("fundo.npz")); tem = set(r["especie"][vale]); fica = [k for k, q in enumerate(z["de"]) if str(q) not in tem]; sapos, nome_sapo = z["sapos"][fica].astype("f4"), [str(z["de"][k]) for k in fica]; F, S = len(fundo), len(sapos)      # e um canto de cada anuro que a base não tem
    mais = lambda c, f, s: np.array([T[k][c] for k in vale] + f + s, object); nomes_f, nomes_s = [f"não {q}" for q in g_fundo], [f"sapo {q}" for q in nome_sapo]; x = np.vstack([r["x"][vale], fundo, sapos]).astype("f4"); gravacao, noite = mais("gravacao", nomes_f, nomes_s), mais("grupo", nomes_f, nomes_s)
    partir = lambda t: set(filter(None, t.split(";"))); canta = [partir(T[k]["canta"]) if "canta" in T[k] else {r["especie"][k]} for k in vale] + [set()] * F + [{"sapos"}] * S; junto = lambda k: {q.strip() for q in (ficha.get(T[k]["gravacao"], {}).get("ao_fundo") or "").split(";")} - {""}; encosta = [partir(T[k]["encosta"]) if "encosta" in T[k] else c | junto(k) for k, c in zip(vale, canta)] + [set()] * F + [{"sapos", q} for q in nome_sapo]; onde_canta, onde_encosta = {}, {}
    for o, l in ((onde_canta, canta), (onde_encosta, encosta)):
        for k, es in enumerate(l):
            for e in es: o.setdefault(e, []).append(k)
    duvida = np.append(r["talvez"][vale], np.zeros(F + S, bool)); duvidosas = np.flatnonzero(duvida); onde_canta, onde_encosta = ({e: np.array(l) for e, l in o.items()} for o in (onde_canta, onde_encosta)); campo = np.array([ficha.get(g, {}).get("acervo") == "AnuraSet" for g in gravacao]); quem = np.array([ficha.get(g, {}).get("quem") or pessoa(ficha.get(g, {}).get("autor")) or n for g, n in zip(gravacao, noite)], object)
    velhas, u, anuro = cerebro.notas(x), normalizar(x, cerebro.media), cerebro.tem_anuro(x); del x; resto = Resto(u, noite); vazias = np.array([not a and not b for a, b in zip(canta, encosta)])
    gs, de = np.unique(gravacao.astype(str), return_inverse=True); um = np.zeros(len(gs), int); um[de] = np.arange(len(de)); onde = lambda c: [ficha.get(g, {}).get(c) for g in gs]; numero = lambda v: float(v) if v not in (None, "") else math.nan      # uma linha por gravação
    fonte = np.where(campo, quem, "avulsas"); somas = {f: ((fonte == f).sum(), u[fonte == f].sum(0, dtype="f8")) for f in set(fonte)}; dona = np.array(["" if campo[k] or canta[k] in (set(), {"sapos"}) else next(iter(canta[k])) for k in um], object); d = dict(gravacao=gravacao, quem=quem, fonte=fonte, somas=somas, de=de, dona=dona, onde=onde_encosta)
    pontos = np.array([onde_fundo[g] if g in onde_fundo else [numero(a), numero(b)] for g, a, b in zip(gs, onde("latitude"), onde("longitude"))], "f8"); mapa, paises = cerebro.mapa(pontos), [p or "" for p in onde("pais")]; anotadas = campo[um] | np.array([certeza.get(g, False) for g in gs]); do_kit = np.array([g[5:] if g.startswith("sapo ") else "" for g in gs], object); blocos = np.array([f"{q} {zlib.crc32(str(n).encode()) % 5}" for q, n in zip(quem, noite)], object)
    dia = {g: f"{f['data']}|{f.get('municipio')}" for g, f in ficha.items() if f.get("acervo") in (*SITES, "artigo científico") and f.get("data")}
    todos = {l["especie"]: l for l in csv.DictReader(open(RAIZ / "dados" / "anuros_do_mundo.csv", encoding="utf-8-sig"))}; saida, tabela = [], []; conferidas = {l["id"] for l in ler_csv(RAIZ / "dados" / "onde_canta.csv") if l["comecos_s"]}
    for e in sorted(so or set(onde_canta) - {"sapos"}):
        y = onde_canta[e]; i = cerebro.indice.get(e); am = int(cerebro.am[i]) if i is not None else 0; forte = am >= POUCAS
        if forte: y = y[~duvida[y]]
        if not len(y): continue
        if forte and reforcar != "todas" and e not in reforcar: continue
        soltas = y[~campo[y]]; noite[soltas] = juntar_iguais(u[soltas], gravacao[soltas], noite[soltas], dia); m = todos.get(e, {})
        def contar(): return len(set(gravacao[y])), len(set(noite[y])), len(set(quem[y][~campo[y]]))
        def tentar():       # o teste é com pessoas que o modelo não ouviu; se são poucas, com outras noites
            d["prova"] = np.where(campo, blocos, quem if pessoas >= PESSOAS else noite); tirar = np.unique(np.concatenate([onde_encosta[e], duvidosas, onde_canta["sapos"][velhas[onde_canta["sapos"], i] >= CORTE_APP] if i is not None and S else []])).astype(int)
            tipo = np.where(anotadas, CERTO, np.where(onde_vive(cerebro, mapa, pontos, paises, e, m, np.isin(np.arange(len(gs)), de[y])), PERTO, LONGE))
            if forte and i in cerebro.com_mapa:       # numa gravação de outra espécie da região, o modelo aberto não tem dúvida de que esta também canta: ninguém anotou, mas não serve de contraexemplo
                junto = (tipo == PERTO) & (d["dona"] != "") & (np.maximum.reduceat(velhas[np.argsort(de, kind="stable"), i], np.searchsorted(np.sort(de), np.arange(len(gs)))) >= JUNTO); tirar = np.union1d(tirar, np.flatnonzero(junto[de])); tipo[junto] = -1
            tipo[campo[um] & np.isin(quem[um].astype(str), quem[y[campo[y]]].astype(str))] = MESMO; tipo[np.isin(do_kit, [cerebro.nomes[j] for j in cerebro.parecidas.get(i, ())])] = -1; return ajustar(resto, y, tirar, d, tipo)
        gravs, noites, pessoas = contar(); q = None
        if duvida[y].any():       # as duvidosas só ficam se um modelo treinado com as das outras pessoas as reconhecer
            if noites >= MINIMO: q = tentar(); caem = [g for g in set(gravacao[y[duvida[y]]]) if not q["provas"][g]]
            else: caem = list(set(gravacao[y[duvida[y]]]))
            if caem: y = y[~np.isin(gravacao[y].astype(str), caem)]; q = None
            if not len(y): continue
            gravs, noites, pessoas = contar()
        linha = dict(especie=e, gravacoes=gravs, noites_ou_pessoas=noites, trechos=len(y), confirmadas_entre_si=0, acertou="", de="", alarmes_falsos="", de_contraexemplos="", app_antes="", canto_parecido="", gemeas="", resultado="")
        uma = noites < MINIMO
        if uma and (forte or not m or campo[y].any() or len(y) < 2 or ficha.get(gravacao[y[0]], {}).get("acervo") not in FONTE_BOA):
            if not forte: linha["resultado"] = f"faltam gravações: precisa de {MINIMO} noites ou pessoas diferentes"; tabela.append(linha)
            continue
        tabela.append(linha); q = q or tentar(); provas = q["provas"]; linha["confirmadas_entre_si"] = len(set(gravacao[y[duvida[y]]])); certo = np.array(list(provas.values())); linha.update(acertou=int(certo.sum()), de=len(certo), alarmes_falsos=q["falsos"], de_contraexemplos=q["contra"], canto_parecido="; ".join(q["parecidas"]), gemeas="; ".join(q["gemeas"]))
        if uma:
            linha.update(acertou="", de="")
            if i is not None and max(por_gravacao(velhas[y, i], gravacao[y]).values()) >= CORTE_APP: linha["resultado"] = "não precisa: o app já ouve a única gravação"; continue
            if not certo.all(): linha["resultado"] = "ainda não: com uma gravação só, " + (f"o canto se confunde com o de {' e '.join(q['atrapalham'][:2])}" if q["atrapalham"] else "o canto se confunde com outros sons"); continue
        por_noite = {}
        for g, v in provas.items(): n = noite[y[gravacao[y] == g][0]]; por_noite[n] = por_noite.get(n, False) or v
        if noites == 2 and not all(por_noite.values()):       # as duas não batem: aprende só com a melhor delas, como se fosse a única, e o app nunca passa de "talvez"
            linha["resultado"] = "ainda não: são só duas noites, e uma não reconhece a outra"; juntas, serve = y, False
            if forte or not m or campo[y].any(): continue
            if i is not None and all(v >= CORTE_APP for v in por_gravacao(velhas[y, i], gravacao[y]).values()): linha["resultado"] = "não precisa: o app já ouve as duas gravações"; continue
            a_mao = lambda n: ficha.get(gravacao[juntas[noite[juntas] == n][0]], {}).get("id") in conferidas
            for n in sorted(set(noite[juntas]), key=lambda n: (not a_mao(n), -(noite[juntas] == n).sum(), str(n))):
                y = juntas[noite[juntas] == n]
                if len(y) < 2 or ficha.get(gravacao[y[0]], {}).get("acervo") not in FONTE_BOA or (i is not None and max(por_gravacao(velhas[y, i], gravacao[y]).values()) >= CORTE_APP): continue
                gravs, noites, pessoas = contar(); q = tentar(); provas = q["provas"]; certo = np.array(list(provas.values()))
                if certo.all(): serve = uma = True; break
            if not serve: continue
            linha.update(acertou="", de="", alarmes_falsos=q["falsos"], de_contraexemplos=q["contra"], canto_parecido="; ".join(q["parecidas"]), gemeas="; ".join(q["gemeas"]))
        if i is not None and not uma:       # o que o app já sabia desta espécie, medido do mesmo jeito
            p = por_gravacao(velhas[y, i], gravacao[y]); antes = np.array([p[g] for g in provas]) >= CORTE_APP; certo = certo | antes; linha.update(app_antes=f"{antes.sum()} de {len(antes)}", acertou=int(certo.sum()))    # o que aprendeu soma ao que já sabia
        if not basta(certo.mean(), certo.sum()): linha["resultado"] = "ainda não: " + (f"canta quase igual a {' e '.join(q['atrapalham'][:2])}, da mesma região" if q["atrapalham"] else "ouviu poucas das gravações de teste"); continue
        if i is not None and not uma and (certo.mean() < antes.mean() + MELHORA or certo.sum() < antes.sum() + (2 if forte else 1)): linha["resultado"] = "não precisa: o app já sabia tão bem quanto"; continue
        # confiança: o que veio dos sites talvez já tenha treinado o modelo aberto, então não soma ao que ele tinha; o que é novo soma. Um único ponto de escuta, ou uma única pessoa, por mais noites que tenha, não basta para sair de "em teste"
        acervo = {n: ficha.get(g, {}).get("acervo", "") for g, n in zip(gravacao[y], noite[y])}; nos_sites = sum(a in SITES for a in acervo.values()); dos_sites = min(nos_sites, 3 * pessoas); novas = min(noites - nos_sites, 3 * len(set(quem[y][campo[y]])) if all(a in ("AnuraSet", *SITES) for a in acervo.values()) else noites)
        total = max(am, dos_sites) + novas; linha["resultado"] = ("com uma gravação só: o app só diz talvez" if uma and linha["noites_ou_pessoas"] == 1 else "duas que não batem, aprendeu com uma: o app só diz talvez" if uma else "reforçada" if forte else "ensinada" if total >= POUCAS else "ensinada, em teste"); velho = cerebro.especies[i] if i is not None else {}; fs = [ficha.get(g, {}) for g in provas]
        lugares = sorted({(round(float(g["latitude"]), 1), round(float(g["longitude"]), 1)) for g in fs if g.get("latitude") not in (None, "") and g.get("longitude") not in (None, "")})[:60]
        creditos = sorted({" ".join(q for q in (g.get("autor", ""), f"({g['licenca']})" if g.get("licenca") else "") if q) for g in fs if g.get("autor") not in SEM_AUTOR})      # as licenças abertas pedem o nome de quem gravou
        saida.append({k: v for k, v in dict(sci=e, pop=velho.get("pop") or m.get("nome_popular"), ap=velho.get("ap") or m.get("outros_nomes"), en=velho.get("en") or m.get("nome_ingles"), fam=velho.get("fam") or m.get("familia") or "a definir", grupo=velho.get("grupo") or m.get("grupo") or "Anuro",
                      am=total - am, uma=1 if uma else None, gravacoes=gravs, noites=noites, inat=velho.get("inat"), gbif=velho.get("gbif"), pa=velho.get("pa") or m.get("paises"), intro=velho.get("intro") or m.get("levada_para"), pontos=lugares, creditos=creditos, parecidas=q["parecidas"], gemeas=q["gemeas"], teste=None if uma else dict(acertou=int(certo.sum()), de=len(certo)),
                      pesos=base64.b64encode(q["pesos"].astype("<f2").tobytes()).decode(), vies=round(float(q["vies"]), 5)).items() if v not in (None, "", [])})
    if not tabela: return print("Nenhuma espécie nova ou fraca com gravações aprovadas.")
    with open(base / "treino.csv", "w", newline="", encoding="utf-8-sig") as f: w = csv.DictWriter(f, list(tabela[0])); w.writeheader(); w.writerows(tabela)
    print("\nespécie                          gravações   acertou no teste   app antes    alarme falso      resultado")
    for l in tabela: print(f"{l['especie']:32} {l['gravacoes']:9}   {str(l['acertou']) + ' de ' + str(l['de']) if l['de'] else '':16}   {l['app_antes']:10}   {str(l['alarmes_falsos']) + ' de ' + str(l['de_contraexemplos']) if l['de'] else '':15}   {l['resultado']}")
    novas = {s["sci"] for s in saida}; antigas = [s for s in (ler(extra)["especies"] if extra.exists() else []) if s["sci"] not in novas | {l["especie"] for l in tabela}]
    # "Tem algum anuro cantando?" segura as notas quando nada soa como anuro, e o limite é o mesmo para quase todas as espécies. Duas exceções:
    #   - ela não reconhece alguns cantos (um apito puro parece grilo ou ave): quem perderia uma em cada quatro gravações assim, e nunca reagiu a um som sem anuro, não depende dela;
    #   - se um som sem anuro (um relógio, uma porta) engana a espécie ensinada, ela passa a exigir mais dessa pergunta, desde que isso não custe nenhuma gravação
    portao, linhas = {}, {s["sci"]: s for s in antigas + saida}
    for e in sorted(set(onde_canta) - {"sapos"}):
        y, i, s = onde_canta[e], cerebro.indice.get(e), linhas.get(e); y = y[~duvida[y]]
        if not len(y) or (i is None and not s): continue
        nada = np.zeros(len(u), "f4"); sabia = velhas[:, i].astype("f4") if i is not None else nada; aprendeu = sigmoide(u @ abrir_pesos(s) + s["vies"]) if s else nada
        def ouvidas(da_base, da_ensinada): n = np.maximum(np.where((anuro < da_base) & (sabia < CERTA), 0, sabia), np.where(anuro < da_ensinada, 0, aprendeu)); return sum(v >= CORTE_APP for v in por_gravacao(n[y], gravacao[y]).values())
        todas, hoje = ouvidas(0, 0), ouvidas(SEM_ANURO, SEM_ANURO)
        if todas - hoje >= max(1, todas / 4) and np.maximum(sabia, aprendeu)[vazias & (anuro < SEM_ANURO)].max(initial=0) < .6 * CORTE_APP: portao[e] = 0
        elif s and (aprendeu >= CORTE_APP)[vazias & (anuro >= SEM_ANURO) & (anuro < TEM_ANURO)].any() and ouvidas(SEM_ANURO, TEM_ANURO) >= hoje: portao[e] = TEM_ANURO
    extra.write_text(json.dumps({"especies": antigas + saida, "portao": portao, "teto": nomes_trocados(cerebro), "lugares": onde_gravaram(r)}, ensure_ascii=False), encoding="utf-8"); print(f"\nPronto: {len(saida)} espécie(s) ensinada(s) agora, {len(antigas) + len(saida)} no total. Recarregue o app para usar. Tabela em {base / 'treino.csv'}")
    return saida


if __name__ == "__main__": main()
