#!/usr/bin/env python3
"""
juntar_anuraset.py - põe na base as gravações de campo do AnuraSet: 42 espécies de quatro pontos da
Mata Atlântica e do Cerrado, com cada canto marcado no tempo por especialistas.

Elas ensinam o que as gravações de celular não mostram: canto distante, coro de várias espécies e a
noite brasileira sem sapo nenhum, cheia de grilo. O resultado fica em dados/base_anuros/anuraset.npz
e entra sozinho no próximo treino.

Uso:  python3 dados/juntar_anuraset.py            baixa 7,2 GB do Zenodo (uma vez só), ouve e guarda
Ouvir tudo leva mais ou menos uma hora num computador comum. Se parar, rode de novo: continua.

Crédito: Cañas, J. S. e colegas (2023). A dataset for benchmarking Neotropical anuran calls identification
in passive acoustic monitoring. Scientific Data 10, 771. Dados: doi.org/10.5281/zenodo.8342596, CC BY 4.0.
"""
import csv, io, sys, time, wave, zipfile
from pathlib import Path
import numpy as np

ONDE = "https://zenodo.org/api/records/8342596/files/{}/content"
CREDITO, LICENCA, PAGINA = "AnuraSet, Cañas e colegas", "CC BY 4.0", "https://doi.org/10.5281/zenodo.8342596"
# Coordenadas aproximadas dos quatro gravadores: o artigo só mostra os pontos num mapa
LUGAR = {"INCT4": (-25.5, -48.8), "INCT17": (-21.5, -57.0), "INCT41": (-18.0, -49.0), "INCT20955": (-26.5, -49.5)}
JANELA = 3.0


def ler_marcas(arq_zip, arq_especies):
    """{gravação: [(início, fim, espécie, qualidade)]}. Qualidade: H alta, M média, L baixa."""
    nome = {l["CODE"]: l["SPECIES"] for l in csv.DictReader(open(arq_especies, encoding="utf-8-sig"))}; marcas = {}
    with zipfile.ZipFile(arq_zip) as z:
        for i in z.namelist():
            if not i.endswith(".txt"): continue
            m = marcas.setdefault(Path(i).stem, [])
            for l in z.read(i).decode().splitlines():
                p = l.split()
                if len(p) >= 3: codigo, q = p[2].rsplit("_", 1); m.append((float(p[0]), float(p[1]), nome[codigo], q))
    return marcas


def na_janela(marcas, t):
    """Quem canta bem dentro da janela que começa em t, e todos os que ao menos encostam nela."""
    bem, encosta = set(), set()
    for a, b, e, q in marcas:
        dentro = min(b, t + JANELA) - max(a, t)
        if dentro > 0: encosta.add(e)
        if q in "MH" and dentro >= min(1.0, .8 * (b - a)) and dentro > 0: bem.add(e)
    return bem, encosta


def juntar(marcas, ouvir, gravacoes, destino):
    """Todas as janelas de todas as noites, com quem canta em cada uma. ouvir(nome) devolve os resumos, uma linha a cada 3 s. Grava o npz que treino/conferir.py lê."""
    X, linhas = [], []
    for nome in gravacoes:
        x = ouvir(nome); X.append(x)
        for k in range(len(x)): bem, encosta = na_janela(marcas[nome], JANELA * k); linhas.append((nome, ";".join(sorted(bem)), ";".join(sorted(encosta))))
    c = lambda k: np.array([l[k] for l in linhas]); np.savez(destino, x=np.concatenate(X).astype("f2"), gravacao=c(0), canta=c(1), encosta=c(2)); return linhas


class Ouvir:
    """Passa cada gravação pelo ouvido do app uma vez só e guarda o resultado."""
    def __init__(self, arq_zip, pasta):
        sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "treino")); from cerebro import Cerebro
        self.z, self.pasta = zipfile.ZipFile(arq_zip), Path(pasta); self.pasta.mkdir(exist_ok=True); self.onde = {Path(i).stem: i for i in self.z.namelist() if i.lower().endswith(".wav")}; self.cerebro = Cerebro(com_extra=False); self.n = 0

    def __call__(self, nome):
        a = self.pasta / f"{nome}.npy"; self.n += 1
        if self.n % 50 == 0: print(f"  {self.n} gravações ouvidas", flush=True)
        if not a.exists():
            w = wave.open(io.BytesIO(self.z.read(self.onde[nome]))); x = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, w.getnchannels()).mean(1).astype("f4") / 32768; np.save(a, self.cerebro.resumos(reamostrar(x, w.getframerate())).astype("f2"))
        return np.load(a)


def reamostrar(x, de, para=32000):
    """Muda o número de amostras por segundo, sem som novo acima do que a gravação tinha."""
    n = len(x) // de * de; m = n * para // de; X = np.fft.rfft(x[:n]); Y = np.zeros(m // 2 + 1, X.dtype); k = min(len(X), len(Y)); Y[:k] = X[:k]; return (np.fft.irfft(Y, m) * m / n).astype("f4")


def baixar(nome, pasta):
    import requests
    arq = pasta / nome; parte = arq.with_suffix(arq.suffix + ".parte")
    if arq.exists(): return arq
    for vez in range(60):
        ja = parte.stat().st_size if parte.exists() else 0
        try:
            with requests.get(ONDE.format(nome), stream=True, timeout=60, headers={"Range": f"bytes={ja}-", "User-Agent": "base-anuros/1.0 (pesquisa)"}) as r:
                if r.status_code == 416: break
                r.raise_for_status(); total = ja * (r.status_code == 206) + int(r.headers.get("Content-Length", 0))
                with open(parte, "ab" if r.status_code == 206 else "wb") as f:
                    for k, b in enumerate(r.iter_content(1 << 20)):
                        f.write(b)
                        if k % 100 == 99: print(f"  {nome}: {f.tell() / 2**30:.1f} de {total / 2**30:.1f} GB", flush=True)
            if not total or parte.stat().st_size >= total: break
        except requests.RequestException as e: print("  a conexão caiu; tento de novo:", str(e)[:80])
        time.sleep(12)                              # o Zenodo pede uma pausa entre os pedidos
    else: sys.exit("Não consegui baixar tudo. Rode de novo: ele continua de onde parou.")
    parte.replace(arq); return arq


def main():
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "treino")); from lugar_antigo import conferir_lugar_antigo; conferir_lugar_antigo()
    base = Path(__file__).resolve().parent / "base_anuros"; pasta = base / "anuraset"; pasta.mkdir(parents=True, exist_ok=True)
    especies, forte, som = [baixar(n, pasta) for n in ("species.csv", "strong_labels.zip", "raw_data.zip")]
    marcas, ouvir = ler_marcas(forte, especies), Ouvir(som, pasta / "resumos"); linhas = juntar(marcas, ouvir, sorted(n for n in marcas if n in ouvir.onde), base / "anuraset.npz")
    print(f"Pronto: {len(linhas)} trechos em {base / 'anuraset.npz'}. Agora rode: python3 treino/calibrar.py e python3 treino/ensinar.py")


if __name__ == "__main__": main()
