#!/usr/bin/env python3
"""
preparar_modelo.py - gera os arquivos de apps/legacy/modelo/ a partir do modelo aberto BirdNET+ V3.0.

Você NÃO precisa rodar isto para usar o app: os arquivos já vêm prontos.
Serve para refazer tudo quando sair uma versão nova do modelo aberto ou das fichas.

O que ele faz:
  1. baixa os modelos oficiais (uns 550 MB) e confere a impressão digital de cada um;
  2. corta o modelo de som no ponto em que ele resume 3 segundos em 1.280 números ("ouvido.onnx");
  3. separa, do modelo completo, a linha de cada anuro do mundo e de alguns ruídos ("cabeca.bin");
  4. corta o modelo de lugar para as mesmas espécies ("lugar.onnx");
  5. escreve a lista de espécies ("especies.json"), as áreas prováveis ("areas.json")
     e quais cantos se parecem ("parecidas.json" e "iguais.json").

A lista de espécies vem de dados/anuros_do_mundo.csv (dados/montar_fichas.py).
Precisa de: pip install numpy onnx onnxruntime shapely
"""
import argparse, collections, csv, hashlib, json, pickle, sys, urllib.request, zipfile
from pathlib import Path
import numpy as np, onnx, onnxruntime as ort
from onnx import TensorProto as TP, helper as H, numpy_helper as nh

AQUI = Path(__file__).resolve().parent; RAIZ = AQUI.parent; DADOS = RAIZ / "apps" / "legacy" / "dados"; SAIDA = RAIZ / "apps" / "legacy" / "modelo"
ap = argparse.ArgumentParser(description="Refaz apps/legacy/modelo/ a partir do modelo aberto BirdNET+ V3.0 (baixa uns 550 MB).")
ap.add_argument("pasta", nargs="?", default=AQUI / "baixados", help="onde guardar os modelos baixados")
ap.add_argument("--refazer", action="store_true", help="refaz também o ouvido.onnx, que não depende das espécies")
ARGS = ap.parse_args(); CACHE = Path(ARGS.pasta)
MEDIA, RAW = "https://media.githubusercontent.com/media/birdnet-team", "https://raw.githubusercontent.com/birdnet-team"
CONV = "model-converter/59c1a3322d463432b9ac6a3bb8e08b31cd151b61"
FONTES = {   # nome local: (endereço, sha256)
    "som.onnx": (f"{MEDIA}/birdnet-live-app/f5ae29275b89f453c2b265d1c3768703bfc9f700/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL.onnx",
                 "0de9e11c9e93494919618a4c7f5df258f426acf5597aa64ee825706b6ad64c31"),
    "completo.pth.tar": (f"{MEDIA}/{CONV}/models/02_BirdNET%2B_V3.0_Global_12K/Checkpoint35.pth.tar",
                         "f06421af2ecab0295b2ed2b1f4efecfa6b7b04673761407b765abd9832c38b14"),
    "lugar41.onnx": ("https://github.com/birdnet-team/geomodel/releases/download/v4.1/BirdNET%2B_Geomodel_V4.1_Global_17K_INT8.onnx",
                     "fbcb57d28932789d0bc57b84d2d1f128ac773030e4f687d5be8a7903cda263e1"),
    "lugar_nomes.txt": (f"{RAW}/{CONV}/models/04_BirdNET%2B_Geomodel_V4.0_Global_17K/labels.txt", None),     # a V4.1 usa a mesma lista
}

# sons que não são de anuro: o app avisa quando atrapalham, e a conferência desconfia de vídeo narrado ou com música
RUIDOS = {"voz": [16812, 16765, 16734, 16696, 16705], "música": [16774, 16775, 16804], "chuva": [16788, 16789, 16824], "vento": [16845], "motor": [16729, 16772, 16830, 16691, 16773], "água corrente": [16815, 16842]}


def baixar():
    CACHE.mkdir(parents=True, exist_ok=True)
    for nome, (url, sha) in FONTES.items():
        arq = CACHE / nome
        if not arq.exists():
            print("baixando", nome); urllib.request.urlretrieve(url, str(arq) + ".parte"); Path(str(arq) + ".parte").replace(arq)
        if sha and hashlib.sha256(arq.read_bytes()).hexdigest() != sha:
            arq.unlink(); sys.exit(f"{nome} veio diferente do esperado; rode de novo")


# ------------------------------------------------------------------ espécies

def ler_especies():
    mapa = {l.split("\t")[0]: i for i, l in enumerate(open(CACHE / "lugar_nomes.txt", encoding="utf-8"))}; esp = []
    for r in csv.DictReader(open(RAIZ / "dados" / "anuros_do_mundo.csv", encoding="utf-8-sig")):
        if not r["linhas_do_modelo"]: continue
        ls = [l.split(":") for l in r["linhas_do_modelo"].split(";")]
        esp.append(dict(sci=r["especie"], pop=r["nome_popular"], ap=r["outros_nomes"], en=r["nome_ingles"], fam=r["familia"], grupo=r["grupo"], am=int(r["amostras_de_treino"] or 0), inat=int(r["inat"] or 0) or None, gbif=int(r["gbif"] or 0) or None,
                        pa=r["paises"], intro=r["levada_para"], linhas=[int(l[0]) for l in ls], geo=next((mapa[l[2]] for l in ls if l[2] in mapa), None)))
    return esp


def base36(n):
    s = ""
    while True:
        n, r = divmod(n, 36); s = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + s
        if not n: return s


def areas(esp, com_mapa, sessao):
    """Onde cada espécie é esperada, numa grade de 1 grau, só dentro dos países em que ela tem registro."""
    from shapely import contains_xy
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    mapa = json.load(open(DADOS / "mapa.json", encoding="utf-8")); passo = mapa["passo"]
    def poli(l):
        xy = np.cumsum(np.array(l).reshape(-1, 2), 0) * passo; p = Polygon(xy); return p if p.is_valid else p.buffer(0)
    lon, lat = np.meshgrid(np.arange(-179.5, 180, 1), np.arange(-55.5, 72, 1)); x, y = lon.ravel(), lat.ravel(); dono = np.full(x.size, "", "U2")
    for c, ls in mapa["paises"].items(): dono[contains_xy(unary_union([poli(l) for l in ls]).buffer(.35), x, y) & (dono == "")] = c
    ok = np.flatnonzero(dono != ""); pts = np.stack([y[ok], x[ok]], 1).astype("f4"); maior = np.zeros((len(pts), len(com_mapa)), "f4")
    for semana in range(1, 49, 3):
        for i in range(0, len(pts), 2048):
            b = pts[i:i + 2048]; np.maximum(maior[i:i + 2048], sessao.run(None, {sessao.get_inputs()[0].name: np.concatenate([b, np.full((len(b), 1), semana, "f4")], 1)})[0], out=maior[i:i + 2048])
    saida = {}
    for j, k in enumerate(com_mapa):
        e = esp[k]; p = {*e["pa"].split(","), *e["intro"].split(",")} - {""}; v = maior[:, j] * (np.isin(dono[ok], list(p)) if p else 1); corte = min(.02, v.max() * .5)
        if v.max() < .004: continue
        c = ok[v >= corte]; quebras = np.flatnonzero(np.diff(c) > 1) + 1; r = []; antes = 0
        for t in np.split(c, quebras): r.append(base36(int(t[0]) - antes) + ("." + base36(len(t)) if len(t) > 1 else "")); antes = int(t[-1])
        saida[e["sci"]] = " ".join(r)
    return dict(sul=-55.5, colunas=360, especies=saida), maior, dono[ok]


def parecidas(esp, W, com_mapa, maior):
    """Espécies que vivem juntas e que o modelo ouve de um jeito parecido: são as trocas mais prováveis."""
    V = np.stack([W[e["linhas"][0]] for e in esp]).astype("f4"); V -= V.mean(0); V /= np.linalg.norm(V, axis=1, keepdims=True); S = V @ V.T; np.fill_diagonal(S, -1)
    junto = np.zeros((len(esp), len(esp)), bool); g = (maior >= .01).astype("f4"); n = g.sum(0); j = (g.T @ g) / np.maximum(1, np.minimum(n[:, None], n[None])); ix = np.array(com_mapa); junto[np.ix_(ix, ix)] = j >= .15
    paises = [set(e["pa"].split(",")) - {""} for e in esp]; saida = {}
    for i, e in enumerate(esp):
        viz = [int(k) for k in np.argsort(-S[i])[:60] if S[i, k] >= .18 and (junto[i, k] or (paises[i] & paises[k] and (i not in ix or k not in ix)))][:4]
        if viz: saida[i] = viz
    # quase iguais, vivam juntas ou não: quando o app ouve uma que não é do lugar, a do lugar é que deve estar cantando
    iguais = {}
    for i in range(len(esp)):
        o = [int(k) for k in np.argsort(-S[i]) if S[i, k] >= .3]; l = {*o[:8], *[k for k in o if paises[i] & paises[k]][:20]}
        if l: iguais[i] = sorted(l, key=lambda k: -S[i, k])
    return saida, iguais


# ------------------------------------------------------------ modelo de som

def ler_checkpoint(p):
    """Lê só os números do arquivo do PyTorch, sem PyTorch e sem executar nada que venha dentro dele."""
    tipos = {"FloatStorage": "<f4", "HalfStorage": "<f2", "DoubleStorage": "<f8", "LongStorage": "<i8", "IntStorage": "<i4", "BoolStorage": "?", "ByteStorage": "u1"}
    z = zipfile.ZipFile(p); raiz = next(n for n in z.namelist() if n.endswith("data.pkl"))[:-8]

    class Tipo:
        def __init__(s, n): s.n = n

    class Nada:
        def __init__(s, *a, **k): pass
        def __setstate__(s, e): pass

    def montar(origem, ini, forma, passo, *_):
        x = np.frombuffer(z.read(f"{raiz}data/{origem[1]}"), origem[0])[ini:]
        return np.lib.stride_tricks.as_strided(x, forma, [q * x.itemsize for q in passo]).copy() if forma else x[0]

    class Leitor(pickle.Unpickler):
        def find_class(s, m, n):
            if (m, n) == ("collections", "OrderedDict"): return collections.OrderedDict
            if (m, n) == ("torch._utils", "_rebuild_tensor_v2"): return montar
            if m == "torch" and n in tipos: return Tipo(n)
            return Nada
        def persistent_load(s, pid): return tipos[pid[1].n], pid[2]
    return Leitor(z.open(raiz + "data.pkl")).load()


def cortar_no_resumo(m):
    g = m.graph; de = {o: n for n in g.node for o in n.output}; quer, pilha = set(), ["embeddings"]
    while pilha:
        n = de.get(pilha.pop())
        if n is not None and id(n) not in quer: quer.add(id(n)); pilha += n.input
    nos = [n for n in g.node if id(n) in quer]; usados = {i for n in nos for i in n.input}
    ini = [i for i in g.initializer if i.name in usados]; sai = [o for o in g.output if o.name == "embeddings"]
    for campo, novo in ((g.node, nos), (g.initializer, ini), (g.output, sai), (g.value_info, [])): del campo[:]; campo.extend(novo)
    return m


def contas_em_32_bits(m):
    """No navegador, contas em 16 bits seriam convertidas de ida e volta em cada camada."""
    g = m.graph
    for k, t in enumerate(g.initializer):
        if t.data_type == TP.FLOAT16: g.initializer[k].CopyFrom(nh.from_array(nh.to_array(t).astype("f4"), t.name))
    for n in g.node:
        for a in n.attribute:
            if a.type == onnx.AttributeProto.TENSOR and a.t.data_type == TP.FLOAT16: a.t.CopyFrom(nh.from_array(nh.to_array(a.t).astype("f4")))
            if n.op_type == "Cast" and a.name == "to" and a.i == TP.FLOAT16: a.i = TP.FLOAT
    m = onnx.shape_inference.infer_shapes(m); g = m.graph
    tipo = {v.name: v.type.tensor_type.elem_type for v in [*g.value_info, *g.input, *g.output]} | {i.name: i.data_type for i in g.initializer}
    troca, fica = {}, []
    for n in g.node:
        for k, i in enumerate(n.input):
            while i in troca: i = troca[i]
            n.input[k] = i
        if n.op_type == "Cast" and n.attribute[0].i == TP.FLOAT and tipo.get(n.input[0]) == TP.FLOAT: troca[n.output[0]] = n.input[0]
        else: fica.append(n)
    del g.node[:], g.value_info[:]; g.node.extend(fica)
    return m


def encolher(m, grande=60000):
    """Guarda os pesos grandes em 8 bits e os médios em 16; ao abrir, voltam a 32."""
    g = m.graph; usos = collections.defaultdict(list)
    for n in g.node:
        for k, i in enumerate(n.input): usos[i].append((n.op_type, k))
    ini, abrir = [], []
    for t in g.initializer:
        x = nh.to_array(t)
        if t.data_type == TP.FLOAT and x.ndim == 4 and x.size >= grande and set(usos[t.name]) == {("Conv", 1)}:
            esc = np.maximum(np.abs(x).reshape(len(x), -1).max(1) / 127, 1e-12).astype("f4")
            ini += [nh.from_array(np.rint(x / esc[:, None, None, None]).astype("i1"), t.name + "_q"), nh.from_array(esc, t.name + "_e"),
                    nh.from_array(np.zeros(len(x), "i1"), t.name + "_z")]
            abrir.append(H.make_node("DequantizeLinear", [t.name + s for s in ("_q", "_e", "_z")], [t.name], axis=0))
        elif t.data_type == TP.FLOAT and x.size >= 512:
            ini.append(nh.from_array(x.astype("f2"), t.name + "_16")); abrir.append(H.make_node("Cast", [t.name + "_16"], [t.name], to=TP.FLOAT))
        else: ini.append(t)
    nos = list(g.node); del g.node[:], g.initializer[:]; g.node.extend(abrir + nos); g.initializer.extend(ini)
    return m


def cortar_lugar(linhas):
    m = onnx.load(str(CACHE / "lugar41.onnx")); g = m.graph; total = g.output[0].type.tensor_type.shape.dim[-1].dim_value
    for k, t in enumerate(g.initializer):
        if t.dims and t.dims[0] == total: g.initializer[k].CopyFrom(nh.from_array(nh.to_array(t)[linhas], t.name))
    for v in [*g.output, *g.value_info]:
        for d in v.type.tensor_type.shape.dim:
            if d.dim_value == total: d.dim_value = len(linhas)
    return m


def main():
    baixar(); SAIDA.mkdir(parents=True, exist_ok=True); esp = ler_especies()
    ck = ler_checkpoint(CACHE / "completo.pth.tar")["state_dict"]; W, b = ck["head.weight"], ck["head.bias"]
    linhas = [(l, k) for k, e in enumerate(esp) for l in e["linhas"]] + [(l, -1 - r) for r, ls in enumerate(RUIDOS.values()) for l in ls]      # uma espécie pode ter mais de uma linha: vale a maior nota
    com_mapa = [k for k, e in enumerate(esp) if e["geo"] is not None]; ix = [l for l, _ in linhas]
    (SAIDA / "cabeca.bin").write_bytes(W[ix].astype("<f2").tobytes() + b[ix].astype("<f4").tobytes())
    if not (SAIDA / "ouvido.onnx").exists() or ARGS.refazer: m = encolher(contas_em_32_bits(cortar_no_resumo(onnx.load(str(CACHE / "som.onnx"))))); onnx.checker.check_model(m); onnx.save(m, str(SAIDA / "ouvido.onnx"))
    m = cortar_lugar([esp[k]["geo"] for k in com_mapa]); onnx.checker.check_model(m); onnx.save(m, str(SAIDA / "lugar.onnx"))
    a, maior, _ = areas(esp, com_mapa, ort.InferenceSession(str(SAIDA / "lugar.onnx"))); par, iguais = parecidas(esp, W, com_mapa, maior)
    gravar = lambda arq, x: arq.write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"); gravar(DADOS / "areas.json", a); gravar(DADOS / "parecidas.json", par); gravar(DADOS / "iguais.json", iguais)
    # o "som comum" (o que se tira do resumo antes de comparar cantos ensinados), a régua de cada espécie e o "tem anuro?" continuam os mesmos
    velho = json.loads((SAIDA / "especies.json").read_text(encoding="utf-8")) if (SAIDA / "especies.json").exists() else {}; regua = dict(zip((e["sci"] for e in velho.get("especies", [])), velho.get("ajuste", [])))
    media = velho.get("media") or np.load(Path(__file__).with_name("fundo.npz"))["x"].astype("f8").mean(0)
    gravar(SAIDA / "especies.json", dict(versao=str(int(velho.get("versao", 3)) + 1), resumo=1280, media=[round(float(v), 6) for v in media], ajuste=[regua.get(e["sci"], 0) for e in esp], **{k: velho[k] for k in ("anuro", "medidas") if k in velho}, ruidos=list(RUIDOS), dono=[k for _, k in linhas], com_mapa=com_mapa,
           especies=[{k: e[k] for k in ("sci", "pop", "ap", "en", "fam", "grupo", "am", "inat", "gbif", "pa", "intro") if e[k]} for e in esp]))
    if ARGS.refazer or not velho.get("ajuste"): print("Atenção: se o modelo aberto mudou, a régua e o que foi ensinado não valem mais. Rode treino/calibrar.py e treino/ensinar.py --reforcar todas.")
    print(len(esp), "espécies;", sum(e["am"] >= 10 for e in esp), "com 10 ou mais amostras no treino;", len(com_mapa), "com mapa;", len(a["especies"]), "com área;", len(par), "com canto parecido por perto")
    for x in sorted([*SAIDA.iterdir(), DADOS / "areas.json", DADOS / "parecidas.json"]): print(f"  {x.name:18} {x.stat().st_size / 1e6:6.2f} MB")


if __name__ == "__main__":
    main()
