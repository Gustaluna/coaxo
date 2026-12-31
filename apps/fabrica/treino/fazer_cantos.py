#!/usr/bin/env python3
"""
fazer_cantos.py - escolhe, corta e limpa os cantos que tocam na página de cada espécie.

De cada espécie, usa só gravações que passaram na conferência. Escolhe o trecho em que o canto dela está mais claro e
mais parecido com o das outras gravações, tira o chiado de fundo, acerta o volume e confere: o app ainda precisa
reconhecer a espécie no trecho limpo. Se a limpeza estragar o canto, ele fica com menos limpeza.

Os cantos de outros tipos (territorial, soltura, agonia...) só entram à mão, na lista dados/cantos_marcados.csv: é preciso
que o autor da gravação diga o tipo e que o som seja mesmo diferente do canto de anúncio.

Uso:  python3 treino/fazer_cantos.py            (precisa da base, com os sons originais)
      python3 treino/fazer_cantos.py --so "Boana faber;Rhinella ornata"
Grava apps/legacy/cantos/*.mp3 e apps/legacy/dados/cantos.json. Depois, publique o app de novo.
"""
import argparse, csv, json, re, subprocess, sys, time
from collections import defaultdict
from pathlib import Path
import numpy as np
from cerebro import DADOS, FALA, JANELA, RAIZ, TAXA, Cerebro, abrir_pesos, ler, normalizar, sigmoide
from conferir import BASE, conferir, ler_csv

SEGUNDOS, QUANTOS_BR, N, PULO = 6.0, 2, 1024, 256
LIC = {"CC0": "cc0", "CC BY": "cc-by", "CC BY 4.0": "cc-by", "CC BY-NC": "cc-by-nc", "CC BY-SA": "cc-by-sa", "CC BY-NC-SA": "cc-by-nc-sa"}      # as que não deixam cortar (ND) ficam de fora
JANELA_N = np.hanning(N + 1)[:-1].astype("f4")


def abrir(arquivo, ini=0., dur=None):
    como = lambda *f: subprocess.run(["ffmpeg", "-v", "error", "-nostdin", *f, "-ss", f"{ini:.2f}", *(["-t", f"{dur:.2f}"] if dur else []), "-i", str(arquivo), "-ac", "1", "-ar", str(TAXA), "-f", "f32le", "-"], capture_output=True)
    p = como()
    if not p.stdout and str(arquivo).lower().endswith(".mp3"): p = como("-f", "mp3")          # o ffmpeg novo confunde alguns mp3 antigos com vídeo
    return np.frombuffer(p.stdout, "<f4").copy()


def quadros(x):
    x = np.pad(x, (N, N)); n = 1 + (len(x) - N) // PULO; return np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x, N)[::PULO][:n] * JANELA_N, axis=1)
def juntar(X, tam):
    y, s = np.zeros((len(X) - 1) * PULO + N, "f8"), np.zeros((len(X) - 1) * PULO + N, "f8"); q = np.fft.irfft(X, N, axis=1) * JANELA_N
    for i, l in enumerate(q): y[i * PULO:i * PULO + N] += l; s[i * PULO:i * PULO + N] += JANELA_N ** 2
    return (y / np.maximum(s, 1e-3))[N:N + tam].astype("f4")
def alisar(g, t, f):
    for eixo, n in ((0, t), (1, f)):
        if n > 1: k = np.ones(n) / n; g = np.apply_along_axis(lambda v: np.convolve(np.pad(v, n // 2, mode="edge"), k, "valid"), eixo, g)
    return g


def limpar(x, volta, forca=1., banda=None):
    """x: o trecho; volta: a gravação ao redor, de onde sai o chiado de fundo; forca: 0 (só tira o que está longe da altura do canto) a 1; banda: de que altura a que altura o canto vai, em Hz, quando outro bicho canta mais forte."""
    X, F = quadros(x), np.abs(quadros(volta)) ** 2; P = np.abs(X) ** 2; fundo = np.quantile(F, .2, axis=0) * 2.2 + 1e-12; hz = np.arange(N // 2 + 1) * TAXA / N
    # a faixa do canto: onde sobra força acima do fundo nos momentos mais fortes
    sobra = np.maximum(P - 2 * fundo, 0); sobra[:, hz < 90] = 0; forte = sobra.sum(1); q = sobra[forte >= np.quantile(forte, .7)].mean(0); s = np.cumsum(q) / max(q.sum(), 1e-20); a, b = hz[np.searchsorted(s, .01)], hz[min(N // 2, np.searchsorted(s, .985))]
    a, b = banda or (max(70., a * .62), min(15500., b * 1.55 + 300)); faixa = 1 / (1 + (a / np.maximum(hz, 1)) ** 10) * 1 / (1 + (hz / b) ** 14); faixa = np.maximum(faixa, .02)
    g = np.ones_like(P)
    if forca > 0: piso = 10 ** (-(6 + 12 * forca) / 20); g = np.clip(1 - forca * (1.6 * fundo / np.maximum(P, 1e-14)) ** .7, 0, 1); g = np.maximum(alisar(g, 5, 5), piso)
    y = juntar(X * g * faixa, len(x)); m = int(.05 * TAXA); r = np.sin(np.linspace(0, np.pi / 2, m)) ** 2; y[:m] *= r; y[-m:] *= r[::-1]
    pico, media = np.abs(y).max() + 1e-9, np.sqrt(np.mean(np.sort(y ** 2)[len(y) // 2:])) + 1e-9; return y * min(.89 / pico, .16 / media * 1.6), (a, b)


def sem_graves(y, notas, sci, nota):
    """Vento, motor e o manuseio do gravador ficam abaixo do canto de quase toda espécie, e deixam o canto baixinho. Tira os graves quando eles pesam,
    não acompanham o ritmo do canto e o app continua reconhecendo a espécie sem eles."""
    X = quadros(y); P = np.abs(X) ** 2; hz = np.arange(N // 2 + 1) * TAXA / N
    if nota < .3: return y
    for corte in (1200, 800, 450):
        baixo, alto = P[:, hz < corte].sum(1), P[:, hz >= corte].sum(1)
        if baixo.sum() < .2 * P.sum() or np.corrcoef(np.log(baixo + 1e-9), np.log(alto + 1e-9))[0, 1] > .3: continue
        z = juntar(X / (1 + (corte / np.maximum(hz, 1)) ** 12), len(y)); z *= min(.89 / (np.abs(z).max() + 1e-9), .256 / (np.sqrt(np.mean(np.sort(z ** 2)[len(z) // 2:])) + 1e-9))
        if notas.de(notas.c.resumos(z, TAXA), sci).max() >= nota * .9: return z
    return y


def clareza(x, volta):
    """Quantos decibéis o canto passa do chiado, na faixa em que ele é mais forte."""
    P, F = np.abs(quadros(x)) ** 2, np.abs(quadros(volta)) ** 2; hz = np.arange(N // 2 + 1) * TAXA / N; fundo = np.quantile(F, .3, axis=0) + 1e-13; razao = P / fundo; razao[:, hz < 90] = 0; faixas = np.sort(np.quantile(razao, .93, axis=0))[-24:]; return float(10 * np.log10(faixas.mean() + 1e-9))


def gravar_mp3(x, destino):
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "f32le", "-ar", str(TAXA), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "40k", "-cutoff", "13000", "-map_metadata", "-1", str(destino)], input=x.astype("<f4").tobytes(), check=True)


class Notas:
    """As notas de uma espécie num conjunto de resumos: o modelo aberto e o que foi ensinado aqui."""
    def __init__(self):
        c = self.c = Cerebro(com_extra=False); x = ler(RAIZ.parent / "legacy/modelo/extra.json")["especies"]; self.extra = {e["sci"]: (abrir_pesos(e), e["vies"]) for e in x}
        self.base = defaultdict(list); [self.base[c.nomes[k] if k >= 0 else f"ruido{-1 - k}"].append(i) for i, k in enumerate(c.dono)]
        self.nomes = sorted({*c.nomes, *self.extra}); a = c._anuro; self.anuro = lambda x: sigmoide(normalizar(x, c.media) @ a[0] + a[1])
    def de(self, x, sci):
        r = np.zeros(len(x), "f4")
        if sci in self.base: i = self.base[sci]; r = sigmoide(x.astype("f4") @ self.c.pesos[i].T + self.c.vies[i]).max(1)
        if sci in self.extra: w, v = self.extra[sci]; r = np.maximum(r, sigmoide(normalizar(x, self.c.media) @ w + v))
        return r
    def voz(self, x): return np.maximum(np.max([self.de(x, f"ruido{k}") for k, n in enumerate(self.c.ruidos) if n in ("voz", "música")], axis=0), np.clip(self.c.fala(x) / FALA, 0, 1) ** 3)          # 1: gente falando
    def outras(self, x, fora):
        c = self.c; i = np.array([k for k, d in enumerate(c.dono) if d >= 0 and c.nomes[d] not in fora]); return sigmoide(x.astype("f4") @ c.pesos[i].T + c.vies[i]).max(1)


def achar(pastas, g):
    """O arquivo original de uma gravação, em qualquer das pastas."""
    for p in pastas:
        for nome in (g["arquivo"], *(f'{k}{e}' for k in {g["gbif"], g["gbif"].split("_")[0], g["id"]} if k for e in (".mp3", ".wav", ".m4a", ".mpga", ".ogg", ".flac", ".oga", ".x-wav", ".bin"))):
            if nome and (p / nome).is_file(): return p / nome
        for q in p.glob(f'{g["id"]} *'): return q
    return None


def marcados(pastas, saida, avisar=print, so=None):
    """Os trechos já escolhidos: em cantos_marcados.csv, à mão, os de outros tipos de canto; em cantos_soltos.csv, os de espécies que o
    modelo aberto já conhecia e que não estão na base (gravações abertas do iNaturalist em que o próprio app reconhece a espécie); em
    cantos_escolhidos.csv, os cantos de anúncio escolhidos à mão, porque o automático pegou gente falando, um pássaro ou um barulho."""
    linhas, notas = defaultdict(list), Notas(); saida.mkdir(exist_ok=True)
    for m in [l for f in ("cantos_marcados", "cantos_soltos", "cantos_escolhidos") if (RAIZ / f"dados/{f}.csv").exists() for l in csv.DictReader(open(RAIZ / f"dados/{f}.csv", encoding="utf-8-sig"))]:
        if so and (m["especie"], m["tipo"]) not in so: continue
        arq = achar(pastas, dict(arquivo="", gbif=m["gravacao"], id=m["gravacao"]))
        if arq is None: avisar("sem o arquivo original:", m["especie"], m["gravacao"]); continue
        ini, dur = float(m["comeca_s"]), float(m["dura_s"]); a = max(0., ini - 15); volta = abrir(arq, a, 40); k = int((ini - a) * TAXA); x = volta[k:k + int(dur * TAXA)]; comum = m["tipo"] == "anuncio"; nome = f'{m["especie"].replace(" ", "_")}-{1 if comum else m["tipo"]}'
        antes = notas.de(notas.c.resumos(x, TAXA), m["especie"]).max() if comum else 0
        for forca in ((1., .55, .25, 0.) if comum else (.7,)):
            y, _ = limpar(x, volta, forca, (float(m["grave_hz"]), float(m["agudo_hz"])) if m.get("grave_hz") else None); gravar_mp3(y, saida / f"{nome}.mp3")
            if not comum: break
            z = notas.c.resumos(abrir(saida / f"{nome}.mp3"), TAXA)
            if notas.de(z, m["especie"]).max() >= antes * .82: break
        if comum: w = sem_graves(y, notas, m["especie"], float(notas.de(z, m["especie"]).max())); w is y or gravar_mp3(w, saida / f"{nome}.mp3")
        if comum and notas.c.fala(z).max() > FALA * .8: (saida / f"{nome}.mp3").unlink(missing_ok=True); avisar("tem gente falando:", m["especie"], m["gravacao"]); continue
        linhas[m["especie"]].append([nome, m["tipo"], round(len(y) / TAXA, 1), m["autor"], LIC[m["licenca"]], m["pagina"], m["onde"], *([m["nota"]] if m.get("nota") else [])])
    return linhas


def lugar_curto(onde):
    """Cidade e estado, ou país, sem rua, número nem CEP: ninguém precisa saber em que casa a gravação foi feita."""
    t = re.sub(r"\s*\(near\s[^)]*\)?", "", re.sub(r"\b\d{5}-\d{3}\b|\b[0-9A-Z]{4}\+[0-9A-Z]{2,3}\b", "", onde)).replace("State of ", "").replace("BR-", ""); p = [re.sub(r"\s+", " ", x).strip(" -") for x in t.split(",")]
    q = [x for x in p if x and not re.match(r"(Rua|R\.|Av\.?|Avenida|Rod\.?|Rodovia|Estrada|Bloco|Travessa|Alameda|Sítio|Chácara)\s|\d", x)]; r = [x for x in q if not re.match(r"(Brasil|Brazil|Brésil|BR)\b", x)] if len(q) > 1 else q
    return ", ".join(dict.fromkeys(r or q or p))


def montar_lista(feitos, tipados):
    """apps/legacy/dados/cantos.json: por espécie, [arquivo, tipo, segundos, quem gravou, licença, página, onde] e, se houver, uma nota."""
    d = {s: [[*c["linha"]] for c in l] for s, l in feitos.items()}
    for s, l in tipados.items(): novos = {c[0] for c in l}; d[s] = [c for c in l if c[1] == "anuncio"] + [c for c in d.get(s, []) if c[0] not in novos] + [c for c in l if c[1] != "anuncio"]
    d = {s: [[*c[:6], lugar_curto(c[6]), *c[7:]] for c in l] for s, l in d.items()}
    (DADOS / "cantos.json").write_text(json.dumps(dict(sorted(d.items())), ensure_ascii=False, separators=(",", ":")), encoding="utf-8"); return d


def main():
    a = argparse.ArgumentParser(); a.add_argument("--base", type=Path, default=BASE); a.add_argument("--audios", type=Path, nargs="*", default=[]); a.add_argument("--so", default=""); a.add_argument("--saida", type=Path, default=RAIZ.parent / "legacy/cantos"); o = a.parse_args()
    r = conferir(Cerebro(com_extra=False), base=o.base); pastas = [o.base / "originais", o.base, *o.audios]; f = fazer(r, o.base, pastas, o.saida, [s.strip() for s in o.so.split(";") if s.strip()])
    if o.so: return print(f"{len(f)} espécies refeitas em {o.saida}. Rode sem --so para atualizar a lista do app.")
    d = montar_lista(f, marcados(pastas, o.saida)); print(f"Pronto: {len(d)} espécies com canto, {sum(map(len, d.values()))} trechos.")


def fazer(r, base, pastas, saida, so=(), avisar=print):
    notas = Notas(); c, T, G, X, bons = notas.c, r["trechos"], r["gravacoes"], r["x"], r["bons"]; saida.mkdir(exist_ok=True); mundo = {l[0]: f"{l[3]},{l[4]}".split(",") for l in ler(DADOS / "mundo.json")["especies"]}; iguais = {int(k): {notas.c.nomes[j] for j in v} for k, v in ler(DADOS / "iguais.json").items() if int(k) < len(notas.c.nomes)}
    por = defaultdict(lambda: defaultdict(list)); [por[r["especie"][i]][t["gravacao"]].append(i) for i, t in enumerate(T) if bons[i] and "canta" not in t]
    feitos, t0 = {}, time.time(); lista = [e for e in sorted(por) if e and (not so or e in so)]
    for n, sci in enumerate(lista):
        grav = por[sci]; todas = [i for l in grav.values() for i in l]; u = normalizar(X[todas], c.media); centro = np.mean([u[[k for k, i in enumerate(todas) if T[i]["gravacao"] == g]].mean(0) for g in grav], axis=0); jeito = dict(zip(todas, u @ centro / (np.linalg.norm(centro) + 1e-9)))
        irmas = {sci} | iguais.get(c.indice.get(sci, -1), set()); nota, voz, outra = notas.de(X[todas], sci), notas.voz(X[todas]), notas.outras(X[todas], irmas); q = {i: float(.5 * nota[k] + .5 * jeito[i] - .9 * max(0, voz[k] - .1) - .6 * max(0, outra[k] - .2) + .012 * min(25, float(T[i]["forca_db"] or 12))) for k, i in enumerate(todas)}
        cand = []
        for g, l in grav.items():
            f = G[g]; lic = LIC.get(f["licenca"]);
            if not lic: continue
            ini = {float(T[i]["inicio_s"]): i for i in l}; m = max(((q[i] + q[ini[s + 3]]) / 2 + .06 if s + 3 in ini else q[i], s, s + 3 in ini) for s, i in ini.items()); cand.append((m[0], g, m[1], m[2], lic))
        cand.sort(reverse=True); quero = QUANTOS_BR if "BR" in mundo.get(sci, []) else 1; pronto, gente = [], set()
        ouvir_ = []                      # entre os melhores, conta também o que se destaca mais do chiado
        for valor, g, s, dois, lic in cand[:6]:
            arq = achar(pastas, G[g]); de = max(0., s if dois else s - 1.2)
            if arq is None: avisar("sem o arquivo original:", sci, g); continue
            volta = abrir(arq, max(0., de - 20), 46); k = int((de - max(0., de - 20)) * TAXA); x = volta[k:k + int((SEGUNDOS if dois else 5.4) * TAXA)]
            if len(x) >= 2 * TAXA and np.abs(x).max() > 1e-4: ouvir_.append((valor + .014 * min(32, clareza(x, volta)), g, de, x, volta, lic))
        ouvir_.sort(key=lambda q: -q[0])
        for valor, g, de, x, volta, lic in ouvir_:
            if len(pronto) >= quero: break
            f = G[g]
            if pronto and (f["autor"] in gente or valor < pronto[0]["valor"] - .22): continue
            antes = notas.de(c.resumos(x, TAXA), sci).max(); melhor = None; nome = f'{sci.replace(" ", "_")}-{len(pronto) + 1}'
            for forca in (1., .55, .25, 0.):
                y, faixa = limpar(x, volta, forca); gravar_mp3(y, saida / f"{nome}.mp3"); z = c.resumos(abrir(saida / f"{nome}.mp3"), TAXA); d = notas.de(z, sci).max(); an = notas.anuro(z).max()
                if d >= antes * .82 or d >= .85: melhor = forca; break
            if (melhor is None and antes > .3) or c.fala(z).max() > FALA * .8: (saida / f"{nome}.mp3").unlink(missing_ok=True); continue          # nem sem limpeza o app reconhece o trecho cortado, ou tem gente falando: tenta outra gravação
            w = sem_graves(y, notas, sci, float(d)); w is y or gravar_mp3(w, saida / f"{nome}.mp3")
            onde = ", ".join(p for p in (f["municipio"], f["estado"]) if p)[:70]; gente.add(f["autor"]); pronto.append(dict(valor=valor, linha=[nome, "anuncio", round(len(y) / TAXA, 1), f["autor"] or "autor no iNaturalist", lic, f["pagina"], onde], antes=float(antes), depois=float(d), anuro=float(an), forca=melhor, faixa=faixa, gravacao=g, ini=de))
        if pronto: feitos[sci] = pronto
        if n % 50 == 49: avisar(f"{n + 1} de {len(lista)} espécies, {len(feitos)} com canto, {time.time() - t0:.0f} s")
    return feitos


if __name__ == "__main__": main()
