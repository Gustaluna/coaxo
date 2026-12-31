#!/usr/bin/env python3
"""
conferir.py - desconfia de cada gravação antes de ela ensinar qualquer coisa ao app.

Um título dizendo "sapo cururu cantando" não prova nada. Para cada gravação da base, este
programa faz as perguntas que uma pessoa cuidadosa faria:

  1. Tem mesmo um anuro cantando, ou só voz, música ou chuva?
  2. O que o modelo ouve é a espécie do nome? Ou ele ouve outra, com certeza?
  3. O canto se parece com o das outras gravações dessa espécie, feitas por outras pessoas?
  4. A espécie vive no lugar onde o som foi gravado?
  5. O mesmo som não aparece por aí com outro nome?
  6. De onde veio: site com revisão de outras pessoas, artigo científico, acervo próprio ou só um título? No iNaturalist,
     uma observação que ninguém confirmou vale como título: só passa se o canto bater com o de gravações confirmadas.
  7. Quem gravou deixou usar? Sem autorização nem licença aberta, o som é conferido, mas não ensina.

E dá um veredito: confirmada, provável, duvidosa ou rejeitada. Só as duas primeiras ensinam. Uma duvidosa
de site revisado ainda pode ajudar uma espécie que o app conhece mal, mas só se um modelo treinado com as
gravações das outras pessoas a reconhecer (treino/ensinar.py).
As autorizações ficam em dados/para_conferir/autorizacoes.txt: arquivo; autor; como autorizou.
O resultado fica em dados/base_anuros/conferencia.csv. Para mandar mais que o programa,
escreva "sim" ou "não" na coluna sua_decisao: ela vale mais que o veredito e nunca é apagada.

O que foi ensinado no celular também entra: baixe em Ajustes, "O que eu ensinei", e ponha o arquivo
em dados/aprendido/. Arquivos de outras pessoas vão em dados/para_conferir/: valem como título de vídeo.

Uso:  python3 treino/conferir.py
"""
import base64, csv, json, math, re, sys, unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
import numpy as np
from cerebro import DADOS, FALA, POUCAS, RAIZ, Cerebro, abrir_som, ler, normalizar

BASE = RAIZ / "dados" / "base_anuros"
DO_CELULAR = {RAIZ / "dados" / "aprendido": "ensinado no app", RAIZ / "dados" / "para_conferir": "a conferir"}
CAMPOS = "sua_decisao veredito especie nome_dito motivo nota_da_especie outra_ouvida nota_da_outra parecida_com_as_outras trechos_bons trechos acervo autor municipio data gravacao pagina arquivo".split()
FONTE_BOA = ("iNaturalist", "Xeno-canto", "artigo científico", "próprio", "ensinado no app")       # revisadas por outras pessoas, publicadas com o artigo que as descreve, ou gravadas por você
SEM_REVISAO = "iNaturalist, sem revisão"                                     # ninguém concordou ainda com o nome: vale como título de vídeo
SITES = ("iNaturalist", SEM_REVISAO, "Xeno-canto")                           # talvez já tenham treinado o modelo aberto
PRONTAS = ("AnuraSet",)                                                      # cada canto marcado no tempo por especialistas: já vêm conferidas


def ler_csv(arq): return list(csv.DictReader(open(arq, encoding="utf-8-sig")))
def pessoa(t): return re.sub(r"[^a-z0-9]", "", simples(t or ""))          # "augustinbussac" num site e "Augustin Bussac" no outro são a mesma pessoa
def simples(t): return re.sub(r"[-_.\s]+", " ", unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode().lower()).strip()


def resumos_da_base(cerebro, trechos, base=BASE):
    """Passa cada trecho pelo ouvido uma vez só e guarda o resultado para a próxima."""
    guardado = base / "resumos.npz"; tem = {}
    if guardado.exists():
        z = np.load(guardado); tem = dict(zip(z["nomes"].tolist(), z["x"].astype("f4")))
    novos = [t for t in trechos if t["arquivo"] not in tem]
    for k, t in enumerate(novos, 1):
        tem[t["arquivo"]] = cerebro.resumos(abrir_som(base / t["arquivo"]))[0]
        if k % 100 == 0 or k == len(novos): print(f"  ouvindo trechos: {k} de {len(novos)}", flush=True)
        if k % max(2000, len(tem) // 8) == 0: np.savez(guardado, nomes=np.array(list(tem)), x=np.stack(list(tem.values())).astype("f2"))
    if novos: np.savez(guardado, nomes=np.array(list(tem)), x=np.stack(list(tem.values())).astype("f2"))
    return np.stack([tem[t["arquivo"]] for t in trechos])


COPIA = .97            # acima disto, duas gravações da mesma espécie são o mesmo som, posto em dois acervos


def sem_copias(u, trechos):
    """O grupo (autor, dia e lugar) de cada trecho, com as cópias juntas: o mesmo som no iNaturalist e no Xeno-canto, às vezes com o nome do autor
    escrito de outro jeito, não pode servir de prova para si mesmo. u: resumos normalizados."""
    por, dono = defaultdict(lambda: defaultdict(list)), {}
    for k, t in enumerate(trechos): por[t["especie"]][t["gravacao"]].append(k); dono.setdefault(t["gravacao"], t["grupo"])
    for e, gs in por.items():
        l = [g for g in gs if not g.startswith("AnuraSet ")] if e else []
        if not 2 <= len(l) <= 400: continue
        for i, g in enumerate(l):
            for h in l[i + 1:]:
                if dono[g] == dono[h]: continue
                q = np.sort((u[gs[g]] @ u[gs[h]].T).max(1)); q = q[-max(1, len(q) // 3):].mean()
                if q > COPIA: velho = dono[h]; dono.update({k: dono[g] for k in l if dono[k] == velho})
    return [dono[t["gravacao"]] for t in trechos]


def semelhanca(x, especie, grupo, autor=None, bloco=512):
    """Para cada trecho: qual espécie tem gravações mais parecidas, sem contar as da mesma noite e autor?
    autor: só nas gravações que ninguém revisou (nas outras, ""). Entre elas, as do mesmo autor não contam: quem erra o nome uma vez repete o erro nas outras noites.
    Devolve (posição da espécie dita na fila, a mais parecida). Posição 0 = quem falta comparar."""
    z = x - x.mean(0); z /= np.linalg.norm(z, axis=1, keepdims=True) + 1e-9; gs = {g: i for i, g in enumerate(dict.fromkeys(grupo))}; g = np.array([gs[v] for v in grupo]); nome = {a: i for i, a in enumerate(dict.fromkeys(autor or []))}; so = np.array([nome[a] if a else -1 for a in autor or [""] * len(x)]); nomes = sorted(set(especie) - {""}); onde = {e: np.flatnonzero(especie == e) for e in nomes}
    pos, melhor = np.zeros(len(x), int), np.full(len(x), "", object); col = {e: k for k, e in enumerate(nomes)}
    for i in range(0, len(x), bloco):
        s = z[i:i + bloco] @ z.T; s[g[i:i + bloco, None] == g[None]] = -9; k = np.flatnonzero(so[i:i + bloco] >= 0); s[k] = np.where(so[i:i + bloco][k, None] == so[None], -9, s[k]); m = np.full((len(s), len(nomes)), -9., "f4")
        for e, k in col.items():
            t = s[:, onde[e]]; t = np.partition(t, -3, axis=1)[:, -3:] if t.shape[1] > 3 else t; t[t == -9] = np.nan; ok = np.isfinite(t).any(1); m[ok, k] = np.nanmean(t[ok], axis=1)
        for r in range(len(s)):
            if especie[i + r] not in col: continue
            minha = m[r, col[especie[i + r]]]; melhor[i + r] = nomes[int(m[r].argmax())] if m[r].max() > -9 else ""; pos[i + r] = 0 if minha == -9 else int((m[r] > minha).sum()) + 1
    return pos, melhor


def licoes_do_celular(pastas=DO_CELULAR):
    """As lições baixadas do app. Cada uma já vem resumida em números, sem o som. Devolve (trechos, gravações, resumos)."""
    trechos, gravacoes, x = [], {}, []
    for pasta, acervo in pastas.items():
        for arq in sorted(Path(pasta).glob("*.json")):
            for l in json.loads(arq.read_text(encoding="utf-8")).get("licoes", []):
                r = np.frombuffer(base64.b64decode(l["x"]), "<f2").reshape(-1, 1280).astype("f4"); gid = f"app_{int(l['quando'])}_{len(r)}"
                if gid in gravacoes or not np.isfinite(r).all(): continue                                             # o mesmo arquivo baixado duas vezes
                lugar, dia = l.get("lugar") or {}, datetime.fromtimestamp(l["quando"] / 1000, timezone.utc).date().isoformat()
                gravacoes[gid] = dict(gbif=gid, especie=l["sci"], acervo=acervo, autor=l.get("credito") or ("você" if acervo == "ensinado no app" else "sem autor confirmado"), municipio=lugar.get("nome", ""), data=dia, latitude=lugar.get("lat", ""), longitude=lugar.get("lon", ""),
                                      motivo="", pagina="", arquivo=arq.name, decisao="sim" if l.get("certeza") == "pessoa" and acervo == "ensinado no app" else "")
                for k in range(len(r)): trechos.append(dict(arquivo=f"{arq.name}#{gid}/{k}", especie=l["sci"], gravacao=gid, grupo=f"{gravacoes[gid]['autor']}|{dia}|{gid if not lugar else lugar.get('nome')}", revisado=""))
                x.append(r)
    return trechos, gravacoes, np.vstack(x) if x else np.zeros((0, 1280), "f4")


def nao_anuros(base=BASE):
    """Sons que não são anuros: aves, grilos, gente, chuva. Os que vêm no kit e, se houver, os da base.
    Devolve (resumos, gravações, pontos, certeza). Sem certeza: gravação solta de ave ou inseto, em que um anuro pode cantar ao fundo sem ninguém ter anotado."""
    z = np.load(Path(__file__).with_name("fundo.npz")); x, g, onde, certeza = z["x"].astype("f4"), z["g"].astype(object), z["onde"], z["certeza"]
    if (base / "nao_anuros.npz").exists():
        n = np.load(base / "nao_anuros.npz"); fica = ~np.isin(g.astype(str), n["g"]); x = np.vstack([x[fica], n["x"].astype("f4")]); g = np.append(g[fica], n["g"].astype(object)); onde = np.vstack([onde[fica], n["onde"]]); certeza = np.append(certeza[fica], n["marcada"])
    if (base / "anuraset.npz").exists(): fica = ~np.char.startswith(g.astype(str), "AnuraSet "); x, g, onde, certeza = x[fica], g[fica], onde[fica], certeza[fica]          # essas noites já estão na base, inteiras
    return x, g.astype(str).tolist(), [tuple(q) for q in onde.tolist()], certeza.astype(bool).tolist()


def do_anuraset(base=BASE):
    """As noites que dados/juntar_anuraset.py separou, já resumidas em números, com tudo o que canta em cada trecho. Devolve (trechos, gravações, resumos)."""
    if not (base / "anuraset.npz").exists(): return [], {}, np.zeros((0, 1280), "f4")
    sys.path.insert(0, str(RAIZ / "dados")); from juntar_anuraset import CREDITO, LICENCA, LUGAR, PAGINA
    z = np.load(base / "anuraset.npz"); trechos, gravacoes = [], {}
    for k, (g, canta, encosta) in enumerate(zip(*(z[c].tolist() for c in ("gravacao", "canta", "encosta")))):
        lugar, dia = g.split("_")[:2]
        if g not in gravacoes: gravacoes[g] = dict(gbif=g, especie="", acervo="AnuraSet", autor=CREDITO, quem=f"{CREDITO}, {lugar}", pais="BR", licenca=LICENCA, municipio=lugar, data=dia, latitude=LUGAR[lugar][0], longitude=LUGAR[lugar][1], motivo="", pagina=PAGINA, arquivo=g)
        trechos.append(dict(arquivo=f"anuraset/{g}/{k}", especie="", gravacao=g, grupo=f"{lugar}|{dia}", revisado="", canta=canta, encosta=encosta))
    return trechos, gravacoes, z["x"].astype("f4")


def quem_tem_esse_nome(cerebro, dito):
    """As espécies a que um nome se refere: o nome científico, ou todas as que têm aquele nome popular."""
    if dito in cerebro.indice: return [cerebro.indice[dito]]
    n = simples(dito); return [i for s, i in cerebro.indice.items() if n and n in simples(f"{cerebro.especies[i].get('pop', '')}, {cerebro.especies[i].get('ap', '')}")]


def conferir(cerebro=None, base=BASE, avisar=print, celular=DO_CELULAR):
    do_app, fichas_app, x_app = licoes_do_celular(celular)
    prontos, fichas_prontas, x_prontos = do_anuraset(base)
    if not (base / "trechos.csv").exists() and not do_app and not prontos: sys.exit("Falta a base. Rode antes: python3 dados/montar_base_anuros.py --contato seu@email.com")
    cerebro = cerebro or Cerebro(com_extra=False); base.mkdir(parents=True, exist_ok=True); saida_csv = base / "conferencia.csv"
    trechos = ler_csv(base / "trechos.csv") if (base / "trechos.csv").exists() else []; gravacoes = {g["gbif"]: g for g in ler_csv(base / "gravacoes.csv")} if trechos else {}
    decisoes = {l["gravacao"]: l["sua_decisao"].strip().lower() for l in ler_csv(saida_csv) if l["sua_decisao"].strip()} if saida_csv.exists() else {}
    x = np.vstack(([resumos_da_base(cerebro, trechos, base)] if trechos else []) + [x_app, x_prontos]); trechos += do_app + prontos; gravacoes.update(fichas_app); gravacoes.update(fichas_prontas)
    for k, g in fichas_app.items():
        if g["decisao"]: decisoes.setdefault(k, g["decisao"])                       # você já confirmou no celular; "não" na tabela desfaz
    N, R, A = cerebro.notas(x), cerebro.barulhos(x), cerebro.tem_anuro(x); mundo = {l[0] for l in ler(DADOS / "mundo.json")["especies"]}
    dita = np.array([t["especie"] for t in trechos], object); pos, vizinha = semelhanca(x, dita, sem_copias(normalizar(x, cerebro.media), trechos), [pessoa(gravacoes.get(t["gravacao"], {}).get("autor", "")) if gravacoes.get(t["gravacao"], {}).get("acervo") not in (*FONTE_BOA, *PRONTAS) else "" for t in trechos]); reg = ler(DADOS / "registros.json")
    fala = R[:, [cerebro.ruidos.index(n) for n in ("voz", "música")]].max(1); conversa = cerebro.fala(x) > FALA; juntos = defaultdict(list)
    for k, t in enumerate(trechos): juntos[t["gravacao"]].append(k)
    onde = {g: tuple(float(gravacoes.get(g, {}).get(c) or "nan") for c in ("latitude", "longitude")) for g in juntos}; vive = dict(zip(onde, cerebro.mapa(list(onde.values())) >= .003)); com_mapa = np.isin(np.arange(len(cerebro.nomes)), cerebro.com_mapa)
    linhas, bons, talvez, nome_final = [], np.zeros(len(trechos), bool), np.zeros(len(trechos), bool), dita.copy()
    for grav, ks in juntos.items():
        ks = np.array(ks); g = gravacoes.get(grav, {}); nome = dita[ks[0]]
        if g.get("acervo") in PRONTAS: bons[ks] = True; continue
        quem = quem_tem_esse_nome(cerebro, nome); popular = nome not in mundo and nome not in cerebro.indice; conhecidos = bool(quem) and all(cerebro.am[i] >= POUCAS for i in quem); n = N[ks]; limpos = (fala[ks] < .5) & ~conversa[ks]; fonte = g.get("acervo") in FONTE_BOA; porque = []
        topo = n.max(0); eu = max(quem, key=lambda i: topo[i]) if quem else None; minha = float(topo[eu]) if eu is not None else 0.; bem = eu is not None and cerebro.am[eu] >= POUCAS
        fora = set(quem) | {j for i in quem for j in cerebro.parecidas.get(i, ())}; lat, lon = onde[grav]; ali = vive[grav] | (lat != lat)
        o = np.where(np.isin(np.arange(len(topo)), list(fora)) | (cerebro.am < POUCAS) | ~ali, 0, np.median(np.sort(n, 0)[len(n) // 2:], 0)); outra = int(o.argmax()); nota_outra = float(o[outra])
        anuro = A[ks] >= .3; certo = (n[:, eu] >= .3) if eu is not None else np.zeros(len(ks), bool); comparou = pos[ks] > 0; parecida = (pos[ks][comparou] == 1).mean() if comparou.any() else math.nan; v = Counter(vizinha[ks][comparou]).most_common(1)
        a_mao = all(trechos[k]["revisado"].strip().lower() == "sim" for k in ks); fundo = g.get("motivo", "").partition("ao fundo: ")[2]
        estranho = False
        if eu is not None and com_mapa[eu] and lat == lat and not ali[eu]:
            viram = [reg["lugares"][i] for i in reg["especies"].get(cerebro.nomes[eu], [])]; estranho = not any(math.hypot(a - lat, (b - lon) * math.cos(math.radians(lat))) < 3 for a, b in viram)

        if a_mao: ver, m = "confirmada", "canto conferido à mão, trecho por trecho"
        elif popular and not quem: ver, m = "duvidosa", f"“{nome}” não é um nome científico nem um nome popular que eu conheça"
        elif not limpos.any(): ver, m = "rejeitada", "só ouvi voz ou música"
        elif fundo and not bem: ver, m = "duvidosa", f"também canta aqui: {fundo}. O som mais forte pode ser dessa outra; escreva em dados/onde_canta.csv em que segundos canta {nome}"
        elif not anuro.any() and conhecidos: ver, m = "duvidosa" if fonte else "rejeitada", "não ouvi nenhum anuro"
        elif (A[ks] >= .5).sum() < min(2, len(ks)) and not (minha >= .5 or certo.sum() >= 2) and not (fonte and (minha >= .2 or (parecida >= .5 and comparou.sum() >= 2))): ver, m = "duvidosa", "não tenho certeza de que é um anuro; ouça e decida"
        elif popular and len(quem) > 1 and not ((minha >= .5 or certo.sum() >= 2) and bem and minha > 2 * np.sort(topo[quem])[-2]): ver, m = ("rejeitada", f"nenhum “{nome}”: soa como {cerebro.nomes[outra]}") if nota_outra >= .5 and minha < .1 else ("duvidosa", f"“{nome}” é o nome de {len(quem)} espécies, e não deu para saber qual delas canta aqui")
        elif bem and (minha >= .5 or certo.sum() >= 2): ver, m = "confirmada", "o modelo ouve esta espécie"
        elif nota_outra >= .5 and minha < .1 and (bem or not fonte or nota_outra >= .75): ver, m = "rejeitada" if bem or not fonte else "duvidosa", f"soa como {cerebro.nomes[outra]}"
        elif parecida >= .5 and comparou.sum() >= 1: ver, m = "confirmada" if fonte else "provável", "o canto bate com o das outras gravações da espécie"
        elif v and v[0][0] != nome and v[0][1] >= .6 * comparou.sum() and comparou.sum() >= 2 and np.median(pos[ks][comparou]) > 5: ver, m = "duvidosa", f"parece mais com as gravações de {v[0][0]} do que com as da própria espécie"
        elif not fonte: ver, m = "duvidosa", "só o título diz que é esta espécie, e não consegui confirmar"
        elif bem and minha < .1: ver, m = "duvidosa", "o modelo conhece bem a espécie e não a ouviu aqui"
        else: ver, m = "provável", "veio de fonte revisada, e nada contradiz"
        porque.append(m); a_confirmar = ver == "duvidosa" and fonte and not bem and nota_outra < .5 and m.startswith(("não tenho certeza", "parece mais")) and not estranho and "também aparece como" not in g.get("motivo", "") and not g.get("licenca", "").startswith("sem autorização")
        if estranho and ver in ("confirmada", "provável"): ver = "provável" if ver == "confirmada" else "duvidosa"; porque.append("a espécie não é esperada nesse lugar")
        if "também aparece como" in g.get("motivo", "") and not (bem and minha >= .5): ver = "duvidosa"; porque.append(g["motivo"])
        ouvida = cerebro.nomes[eu] if popular and quem and ver == "confirmada" else nome

        # dentro de uma gravação aprovada, só entram os trechos limpos em que a espécie não está encoberta por outra
        encoberta = (np.where(np.isin(np.arange(len(topo)), list(fora)) | (cerebro.am < POUCAS) | ~ali, 0, n).max(1) >= .5) & ~certo; serve = a_mao & ~conversa[ks] | limpos & ~encoberta & (anuro | (not bem)) & np.array([trechos[k]["revisado"].strip().lower() not in ("não", "nao", "ruim", "errado") for k in ks])
        dec = decisoes.get(grav, ""); vale = dec.startswith("s") or (not dec.startswith("n") and ver in ("confirmada", "provável"))
        if g.get("licenca", "").startswith("sem autorização"): vale = False; porque.append("falta autorização do autor para ensinar")
        bons[ks] = vale & (serve | dec.startswith("s")); talvez[ks] = a_confirmar and not dec and serve; nome_final[ks] = ouvida          # talvez: só ensina se as outras gravações da espécie a reconhecerem (ensinar.py)
        linhas.append(dict(sua_decisao=dec, veredito=ver, especie=ouvida, nome_dito=nome, motivo="; ".join(porque), nota_da_especie=round(minha, 2) if eu is not None else "", outra_ouvida=cerebro.nomes[outra] if nota_outra >= .1 else "", nota_da_outra=round(nota_outra, 2) if nota_outra >= .1 else "",
                           parecida_com_as_outras="" if parecida != parecida else f"{parecida:.0%}", trechos_bons=int(bons[ks].sum()), trechos=len(ks), acervo=g.get("acervo", ""), autor=g.get("autor", ""), municipio=g.get("municipio", ""), data=g.get("data", ""), gravacao=grav, pagina=g.get("pagina", ""), arquivo=g.get("arquivo", "")))
    ordem = {"duvidosa": 0, "rejeitada": 1, "provável": 2, "confirmada": 3}; linhas.sort(key=lambda l: (ordem[l["veredito"]], l["especie"]))
    with open(saida_csv, "w", newline="", encoding="utf-8-sig") as f: w = csv.DictWriter(f, CAMPOS); w.writeheader(); w.writerows(linhas)
    cont = Counter(l["veredito"] for l in linhas); avisar(f"\n{len(linhas)} gravações conferidas: " + ", ".join(f"{cont[v]} {v if cont[v] == 1 else {'provável': 'prováveis'}.get(v, v + 's')}" for v in ("confirmada", "provável", "duvidosa", "rejeitada")) + f". Trechos aprovados para ensinar: {bons.sum()} de {len(bons)}.")
    return dict(cerebro=cerebro, trechos=trechos, x=x, bons=bons, talvez=talvez, especie=nome_final, linhas=linhas, gravacoes=gravacoes, notas=N)


def main():
    r = conferir(); ruins = [l for l in r["linhas"] if l["veredito"] in ("duvidosa", "rejeitada")]
    for l in ruins[:30]: print(f"  {l['veredito']:10} {l['nome_dito']:28} {l['motivo']}  {l['pagina'] or l['arquivo']}")
    if len(ruins) > 30: print(f"  … e mais {len(ruins) - 30} em conferencia.csv")
    print(f"\nTabela completa em {BASE / 'conferencia.csv'}. Ouça as duvidosas e escreva sim ou não na coluna sua_decisao; depois rode de novo.")


if __name__ == "__main__": main()
