"""O mesmo "cérebro" do app, em Python: lê um som e diz a nota de cada espécie."""
import base64, json, subprocess
from pathlib import Path
import numpy as np, onnxruntime as ort

from lugar_antigo import conferir_lugar_antigo

conferir_lugar_antigo()
RAIZ = Path(__file__).resolve().parent.parent
MODELO, DADOS = RAIZ.parent / "legacy" / "modelo", RAIZ.parent / "legacy" / "dados"
TAXA, JANELA = 32000, 96000            # 3 segundos a 32 mil amostras por segundo
UMA = .49                              # a maior nota de uma espécie ensinada com uma gravação só: o app só diz "talvez"
POUCAS = 10                            # com menos amostras que isto, a espécie está "em teste"
FALA = .33                             # acima disto, a janela tem gente falando (treino/fala.json)
SEM_ANURO, CERTA, TEM_ANURO = .30, .80, .50     # abaixo de SEM_ANURO não deve haver anuro, e a nota de uma espécie só conta se chegar a CERTA; acima de TEM_ANURO, há (REGRAS, em apps/legacy/decisao.js)


def abrir_som(arquivo):
    """Abre wav, mp3, m4a etc. (precisa do ffmpeg) e devolve mono em 32 kHz."""
    como = lambda *f: subprocess.run(["ffmpeg", "-v", "error", "-nostdin", *f, "-i", str(arquivo), "-ac", "1", "-ar", str(TAXA), "-f", "f32le", "-"], capture_output=True)
    p = como()
    if (p.returncode or not p.stdout) and str(arquivo).lower().endswith(".mp3"): p = como("-f", "mp3")          # o ffmpeg novo confunde alguns mp3 antigos com vídeo
    if p.returncode: raise RuntimeError(p.stderr.decode()[:200])
    return np.frombuffer(p.stdout, "<f4")


def ler(arquivo): return json.loads(Path(arquivo).read_text(encoding="utf-8"))
def normalizar(x, media):
    """Tira o som comum e deixa cada linha com comprimento 1: sobra o jeito do som, sem o volume."""
    u = x.astype("f4") - media; return u / (np.linalg.norm(u, axis=1, keepdims=True) + 1e-9)
def abrir_pesos(e): p = e["pesos"]; return np.frombuffer(base64.b64decode(p), "<f2").astype("f4") if isinstance(p, str) else np.array(p, "f4")
def sigmoide(x): return 1 / (1 + np.exp(-np.clip(x, -60, 60)))
def logito(p): p = np.clip(np.asarray(p, "f4"), 1e-7, 1 - 1e-7); return np.log(p / (1 - p))


# Até onde pode ir a nota de um som que NÃO é da espécie. Vale para a régua do modelo aberto (calibrar.py) e para o que é ensinado aqui (ensinar.py)
CERTO, LONGE, PERTO, MESMO = 0, 1, 2, 3  # som sem anuro, ou noite em que um especialista anotou tudo; anuro de onde a espécie não vive; anuro da região dela; noite anotada num ponto em que ela canta
FORA_PASSA, PERTO_PASSA, MESMO_PASSA, MESMO_SOLTAS = 1 / 1000, 5 / 100, 5 / 100, 5      # quantas gravações podem passar do corte. Onde ela vive são mais, porque ela mesma pode estar cantando ao fundo sem ninguém anotar (até os especialistas deixam escapar um canto distante)


def corte_seguro(s, tipo, dona=None, gemeas=()):
    """s: a nota de cada gravação que não é da espécie; tipo: CERTO, LONGE, PERTO ou MESMO (negativo: não conta).
    Com dona (a espécie de cada gravação), nenhuma outra espécie da região pode passar em mais de metade das gravações dela (um terço, se forem 5 ou mais), fora as gêmeas.
    Devolve (corte, {espécie da região: o teto dela})."""
    if len(gemeas): tipo = np.where(np.isin(dona, list(gemeas)), -1, tipo)
    corte, teto = -99., {}
    for v, q, soltas, minimo in ((s[(tipo == CERTO) | (tipo == LONGE)], FORA_PASSA, 1, 1), (s[tipo == PERTO], PERTO_PASSA, 1, 20), (s[tipo == MESMO], MESMO_PASSA, MESMO_SOLTAS, 20)):
        if len(v) >= minimo: corte = max(corte, float(np.quantile(v, 1 - max(q, soltas / len(v)))))
    if dona is None: return corte, teto
    ali = np.flatnonzero((tipo == PERTO) | (tipo == CERTO)); ali = ali[dona[ali] != ""]; o = ali[np.argsort(dona[ali], kind="stable")]
    if len(o):
        nomes, ini = np.unique(dona[o].astype(str), return_index=True)
        for e, a, b in zip(nomes, ini, np.append(ini[1:], len(o))):
            if b - a >= 3: v = np.sort(s[o[a:b]]); teto[e] = float(v[(b - a) // 2] if b - a < 5 else v[int((b - a) * 2 / 3)])
    return max([corte, *teto.values()]), teto


class Cerebro:
    """dono[k] diz de quem é a linha de pesos k: 0, 1, 2... é espécie; -1, -2... é ruído (voz, música, chuva).
    cru=True: as notas do modelo aberto, sem a régua de cada espécie."""

    def __init__(self, com_extra=True, cru=False):
        info = ler(MODELO / "especies.json"); self.especies, self.ruidos, dono = list(info["especies"]), info["ruidos"], list(info["dono"]); n, d = len(dono), info["resumo"]
        bruto = (MODELO / "cabeca.bin").read_bytes()
        self.media = np.array(info["media"], "f4"); self.normal = np.zeros(n, bool)                          # quais linhas olham o resumo normalizado
        self.pesos = np.frombuffer(bruto, "<f2", n * d).reshape(n, d).astype("f4"); self.vies = np.frombuffer(bruto, "<f4", n, offset=n * d * 2).copy()
        if info.get("ajuste") and not cru: self.vies += np.array([info["ajuste"][k] if k >= 0 else 0 for k in dono], "f4")              # a régua de cada espécie (treino/calibrar.py)
        self.com_mapa, self.trocadas, self.do_modelo = info["com_mapa"], [], len(self.especies); extra = MODELO / "extra.json"
        ensinado = ler(extra) if com_extra and extra.exists() else {"especies": []}; x = ensinado["especies"]
        if x:      # uma espécie ensinada aqui soma o que aprendeu ao que o modelo aberto já sabia dela
            novo = {e["sci"]: n_ for n_, e in enumerate(x, len(self.especies))}; self.trocadas = [i for i, e in enumerate(self.especies) if e["sci"] in novo]
            dono = [novo.get(self.especies[k]["sci"], k) if k >= 0 else k for k in dono]
            dono += range(len(self.especies), len(self.especies) + len(x)); velho = {e["sci"]: e.get("am", 0) for e in self.especies}; self.especies += [{**{k: v for k, v in e.items() if k not in ("pesos", "vies")}, "am": velho.get(e["sci"], 0) + e.get("am", 0)} for e in x]
            self.pesos = np.vstack([self.pesos, np.stack([abrir_pesos(e) for e in x])]); self.vies = np.append(self.vies, np.array([e["vies"] for e in x], "f4")); self.normal = np.append(self.normal, np.ones(len(x), bool))
        a = info.get("anuro"); self._anuro = (abrir_pesos(a), a["vies"]) if a else None; self._fala = None
        self.dono = np.array(dono); self.nomes = [e["sci"] for e in self.especies]
        limite = ensinado.get("portao", {}); self.portao = np.array([0 if k < 0 else min(limite.get(self.nomes[k], SEM_ANURO), 1 if n else SEM_ANURO) for k, n in zip(dono, self.normal)], "f4")          # quanto "tem anuro?" precisa dar para cada linha valer
        self.indice = {s: i for i, s in enumerate(self.nomes) if i not in self.trocadas}; self.am = np.array([e.get("am", 0) for e in self.especies])
        tetos = ensinado.get("teto", {}); self.teto = np.array([1 if k < 0 else UMA if n and self.especies[k].get("uma") else 1 if n else tetos.get(self.nomes[k], 1) for k, n in zip(dono, self.normal)], "f4")          # a maior nota de cada linha: UMA para a espécie ensinada com uma gravação só (REGRAS.tetoUma, em apps/legacy/decisao.js) e para o que o modelo aberto sabe das de nome trocado
        self.parecidas = {int(k): set(v) for k, v in ler(DADOS / "parecidas.json").items()}
        self.sessao = ort.InferenceSession(str(MODELO / "ouvido.onnx"), providers=["CPUExecutionProvider"]); self._lugar = None

    def resumos(self, som, passo=JANELA):
        """Um resumo de 1.280 números para cada janela de 3 segundos."""
        som = np.pad(som, (0, max(0, JANELA - len(som)))); saida = []
        for i in range(0, len(som) - JANELA + 1, passo): saida.append(self.sessao.run(None, {"input": som[None, i:i + JANELA].astype("f4")})[0][0])
        return np.stack(saida)

    def linhas(self, resumos):
        """Nota de cada linha de pesos."""
        p = np.empty((len(resumos), len(self.dono)), "f4"); x = resumos.astype("f4"); p[:, ~self.normal] = np.minimum(sigmoide(x @ self.pesos[~self.normal].T + self.vies[~self.normal]), self.teto[~self.normal])
        if self.normal.any(): p[:, self.normal] = np.minimum(sigmoide(normalizar(x, self.media) @ self.pesos[self.normal].T + self.vies[self.normal]), self.teto[self.normal])
        return p

    def notas(self, resumos, como_o_app=False):
        """Nota de 0 a 1 de cada espécie (coluna) em cada janela (linha).
        como_o_app: onde nada soa como anuro, só valem as notas de que o modelo aberto não tem dúvida."""
        s, linhas = np.zeros((len(resumos), len(self.especies)), "f2"), np.flatnonzero(self.dono >= 0)
        for i in range(0, len(s), 4096):                                                                     # aos poucos, para caber na memória
            p = self.linhas(resumos[i:i + 4096])
            if como_o_app: p *= (self.tem_anuro(resumos[i:i + 4096])[:, None] >= self.portao) | ((p >= CERTA) & ~self.normal)
            m = np.zeros((len(p), s.shape[1]), "f4"); np.maximum.at(m.T, self.dono[linhas], p[:, linhas].T); m[:, self.trocadas] = 0; s[i:i + 4096] = m
        return s

    def tem_anuro(self, resumos):
        """De 0 a 1: há algum anuro cantando, seja qual for? Acima de 0,5 quer dizer que sim."""
        return sigmoide(normalizar(resumos.astype("f4"), self.media) @ self._anuro[0] + self._anuro[1])

    def fala(self, resumos):
        """Quanto cada janela parece gente falando. Acima de FALA, é. Pega a voz baixa ou de fita antiga, que a nota "voz" do modelo aberto deixa passar."""
        if self._fala is None: self._fala = np.frombuffer(base64.b64decode(ler(Path(__file__).with_name("fala.json"))["pesos"]), "<f2").astype("f4")
        return normalizar(resumos.astype("f4"), self.media) @ self._fala

    def barulhos(self, resumos):
        """Nota de voz, música, chuva, vento, motor e água corrente em cada janela."""
        s, linhas = np.zeros((len(resumos), len(self.ruidos)), "f4"), np.flatnonzero(self.dono < 0)
        for i in range(0, len(s), 4096): np.maximum.at(s[i:i + 4096].T, -1 - self.dono[linhas], self.linhas(resumos[i:i + 4096])[:, linhas].T)
        return s

    def chances(self, lat, lon, semana=0):
        """Chance de cada espécie viver num lugar (NaN quando o mapa não a conhece). Sem semana: a maior do ano."""
        if self._lugar is None: self._lugar = ort.InferenceSession(str(MODELO / "lugar.onnx"), providers=["CPUExecutionProvider"])
        semanas = [semana] if semana else [6, 18, 30, 42]; x = np.array([[lat, lon, s] for s in semanas], "f4"); y = self._lugar.run(None, {self._lugar.get_inputs()[0].name: x})[0].max(0)
        s = np.full(len(self.especies), np.nan); s[self.com_mapa] = y
        for i in range(self.do_modelo, len(s)):
            if self.nomes[i] in self.nomes[:self.do_modelo]: s[i] = s[self.nomes.index(self.nomes[i])]
        return s

    def mapa(self, pontos):
        """A maior chance do ano de cada espécie em cada ponto (lat, lon): uma linha por ponto, uma coluna por espécie. Sem lugar ou sem dado: 0."""
        p = np.nan_to_num(np.asarray(pontos, "f8"), nan=-999.); u, onde = np.unique(np.round(p, 2), axis=0, return_inverse=True); ok = np.flatnonzero(u[:, 0] > -900); m = np.zeros((len(u), len(self.especies)), "f4"); r = np.zeros((len(ok), len(self.com_mapa)), "f4")
        self.chances(0, 0); entrada = self._lugar.get_inputs()[0].name
        for semana in (6, 18, 30, 42):
            for i in range(0, len(ok), 512): b = u[ok[i:i + 512]]; r[i:i + 512] = np.maximum(r[i:i + 512], self._lugar.run(None, {entrada: np.c_[b, np.full(len(b), semana)].astype("f4")})[0])
        m[np.ix_(ok, self.com_mapa)] = r; return m[onde.ravel()]

    def decidir(self, notas, corte=.20, apoio=2, certo=.90):
        """As regras de apps/legacy/decisao.js para uma gravação inteira, uma linha de notas por segundo.
        Devolve {espécie: (melhor nota, em quantas janelas)}. Os cortes padrão são os de uma espécie esperada no lugar."""
        ouvidas = {}
        for t in range(len(notas)):
            j = notas[max(0, t - 4):t + 1].astype("f4"); nota = np.log(np.exp(5 * j).mean(0)) / 5; perto = notas[t] >= corte * .6
            for i in np.flatnonzero((nota >= corte) & (((j >= corte * .6).sum(0) >= apoio) | (notas[t] >= certo))): ouvidas.setdefault(int(i), [0., 0])
            for i, o in ouvidas.items(): o[0] = max(o[0], float(nota[i])); o[1] += int(perto[i])
        return {i: tuple(o) for i, o in sorted(ouvidas.items(), key=lambda x: -x[1][0])}
