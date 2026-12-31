#!/usr/bin/env python3
"""
montar_fichas.py - junta as bases científicas e monta a ficha de cada anuro do mundo.

Você NÃO precisa rodar isto para usar o app: o resultado já vem pronto.
Serve para atualizar as fichas quando sair uma versão nova das bases.

O que sai daqui:
  dados/anuros_do_mundo.csv    uma linha por espécie; abre no Excel ou no Google Planilhas
  apps/legacy/dados/fichas.json        o que a página de cada espécie mostra
  apps/legacy/dados/mundo.json         todos os anuros conhecidos, com os países de cada um
  apps/legacy/dados/registros.json     pontos reais de coleta na Mata Atlântica
  apps/legacy/dados/mapa.json          contorno dos países e dos estados do Brasil
  apps/legacy/dados/cidades.json       cidades para escolher o lugar

Regra da casa: dado que não está em nenhuma base fica vazio. Nada é inventado.
As frases escritas à mão ficam em dados/notas.json, cada uma com a fonte.

Precisa de: pip install numpy pandas openpyxl pyreadr rdata shapely py7zz requests
Uso:  python3 dados/montar_fichas.py            (só o que está no GitHub)
      python3 dados/montar_fichas.py --mais     (tenta também tamanhos de machos e fêmeas no Zenodo)
Depois rode treino/preparar_modelo.py, que lê anuros_do_mundo.csv.
"""
import argparse, ast, collections, csv, io, json, re, tarfile, urllib.parse, urllib.request, warnings
from pathlib import Path
import numpy as np, openpyxl, pandas as pd, pyreadr, rdata
from shapely.affinity import translate
from shapely.geometry import MultiPolygon, Polygon, box

warnings.filterwarnings("ignore")
AQUI = Path(__file__).resolve().parent; RAIZ = AQUI.parent; APP = RAIZ / "apps" / "legacy" / "dados"; CACHE = AQUI / "baixados"
GH, LFS = "https://raw.githubusercontent.com", "https://media.githubusercontent.com/media"
CONV = "birdnet-team/model-converter/59c1a3322d463432b9ac6a3bb8e08b31cd151b61"
FONTES = {   # cada endereço aponta para uma versão exata, para o resultado sair sempre igual
    "amphweb.rda": f"{GH}/hcliedtke/AmphiNom/81980b8ee47e850400a97652d3100db89f981949/data/amphweb.rda",
    "asw_synonyms.rda": f"{GH}/hcliedtke/AmphiNom/81980b8ee47e850400a97652d3100db89f981949/data/asw_synonyms.rda",
    "amphibio.rda": f"{GH}/RS-eco/traitdata/5560f5a609e2c891c23c36ae0cc25c56c81c64ac/data/amphibio.rda",
    "anuran_morpho.rda": f"{GH}/RS-eco/traitdata/5560f5a609e2c891c23c36ae0cc25c56c81c64ac/data/anuran_morpho.rda",
    "amphi_lifehist.rda": f"{GH}/RS-eco/traitdata/5560f5a609e2c891c23c36ae0cc25c56c81c64ac/data/amphi_lifehist.rda",
    "fauna_data.rda": f"{GH}/wevertonbio/faunabr/0384359d6ed52bbdf4aab1aa530a39a9ea80524e/data/fauna_data.rda",
    "states.rda": f"{GH}/wevertonbio/faunabr/0384359d6ed52bbdf4aab1aa530a39a9ea80524e/data/states.rda",
    "atlantic.rar": f"{GH}/mauriciovancine/ATLANTIC-Amphibians/c5566abd64fc15089f1f024853bad9c37b4a563a/DataS1.zip",
    "classes.xlsx": f"{GH}/{CONV}/models/02_BirdNET%2B_V3.0_Global_12K/labels_pruning.xlsx",
    "nomes.csv": f"{LFS}/{CONV}/BirdNET%2B_Taxonomy_v0.5-Nov2026.csv",
    "mundo.tgz": "https://registry.npmjs.org/world-atlas/-/world-atlas-2.0.2.tgz",
    "paises.tgz": "https://registry.npmjs.org/i18n-iso-countries/-/i18n-iso-countries-7.14.0.tgz",
}
VAGI = "https://zenodo.org/records/5009828/files/Vagi%20et%20al_S3%20Supplementary%20data.csv?download=1"

# como chamamos cada família em português
GRUPO = {f: g for g, fs in {
    "Perereca": "Hylidae Phyllomedusidae Pelodryadidae Rhacophoridae Hyperoliidae Allophrynidae",
    "Perereca-de-vidro": "Centrolenidae", "Perereca-marsupial": "Hemiphractidae",
    "Sapo": "Bufonidae Megophryidae Odontophrynidae Brevicipitidae Alytidae Ceratophryidae Bombinatoridae Hemisotidae Scaphiopodidae Pelobatidae Nasikabatrachidae Rhinophrynidae",
    "Sapinho": "Microhylidae Dendrobatidae Aromobatidae Brachycephalidae Pelodytidae", "Sapo aquático": "Pipidae",
    "Rãzinha": "Eleutherodactylidae Strabomantidae Craugastoridae Phrynobatrachidae Sooglossidae Ceuthomantidae Neblinaphrynidae Caligophrynidae",
    "Rã": "Ranidae Mantellidae Dicroglossidae Leptodactylidae Arthroleptidae Myobatrachidae Ceratobatrachidae Pyxicephalidae Ptychadenidae Telmatobiidae Hylodidae Cycloramphidae "
          "Nyctibatrachidae Alsodidae Batrachylidae Micrixalidae Ranixalidae Petropedetidae Conrauidae Calyptocephalellidae Heleophrynidae Rhinodermatidae Ascaphidae Leiopelmatidae Odontobatrachidae",
}.items() for f in fs.split()}
GRUPO_GENERO = {"Pseudis": "Rã-d’água", "Lysapsus": "Rã-d’água", "Haddadus": "Rã", "Macrogenioglottus": "Sapo"}

# espécies que o modelo conhece e que faltam na cópia do AmphibiaWeb: (família, países)
FALTAM = {
    "Lithobates berlandieri": ("Ranidae", "US,MX,GT,HN,BZ,NI,SV"), "Lithobates vaillanti": ("Ranidae", "MX,GT,BZ,HN,NI,CR,PA,CO,EC"), "Geocrinia sparsiflora": ("Myobatrachidae", "AU"),
    "Limnodynastes grayi": ("Myobatrachidae", "AU"), "Limnodynastes superciliaris": ("Myobatrachidae", "AU"), "Tomopterna adiastola": ("Pyxicephalidae", ""), "Leptodactylus luctator": ("Leptodactylidae", "AR,BO,BR,PY,UY"),
    "Leptodactylus paranaru": ("Leptodactylidae", "BR"), "Zhangixalus amamiensis": ("Rhacophoridae", "JP"), "Pithecopus azureus": ("Phyllomedusidae", "BR,BO,PY,AR"), "Breviceps pentheri": ("Brevicipitidae", "ZA"),
    "Heleophryne depressa": ("Heleophrynidae", "ZA"), "Pseudis boliviana": ("Hylidae", "BO,BR,PY,AR"), "Physalaemus cristinae": ("Leptodactylidae", "BR"), "Chirixalus trilaksonoi": ("Rhacophoridae", "ID"),
    "Pristimantis crepitaculus": ("Strabomantidae", "BR"), "Pelophylax grafi": ("Ranidae", "FR,ES"), "Pseudophilautus reticulatus": ("Rhacophoridae", "LK"), "Vandijkophrynus nubicola": ("Bufonidae", "ZA,LS"), "Ingerophrynus chrysolophus": ("Bufonidae", "ID"),
}
SITUACAO = {"Least Concern": "LC", "Near Threatened": "NT", "Vulnerable": "VU", "Endangered": "EN", "Critically Endangered": "CR", "Data Deficient": "DD", "Extinct in the Wild": "EW", "Extinct": "EX"}

# nomes populares que corrigimos ou descartamos
POPULAR = {"Rhinella diptycha": "Sapo-cururu", "Rhinella marina": "Sapo-cururu-da-Amazônia", "Boana raniceps": "Perereca-quarenta-e-três", "Phyllomedusa bicolor": "Kambô",
           "Leptodactylus macrosternum": "Rã-manteiga", "Pithecopus nordestinus": "Perereca-macaco-do-Nordeste", "Pithecopus gonzagai": "Perereca-macaco-de-Gonzaga", "Gastrotheca fissipes": "Perereca-marsupial",
           "Boana lundii": "", "Boana calcarata": "", "Dendropsophus branneri": "", "Dendropsophus oliveirai": "", "Phyllomedusa distincta": "", "Phyllomedusa trinitatis": "", "Phyllomedusa vaillantii": "",
           "Pithecopus hypochondrialis": "", "Physalaemus gracilis": "", "Pleurodema borellii": "", "Pleurodema marmoratum": "", "Hyperolius molleri": "", "Ikakogi tayrona": "", "Adenomera hylaedactyla": "", "Dendrobates truncatus": ""}
# outros nomes comuns no Brasil: servem para a busca e para conferir títulos como "sapo cururu cantando"
OUTROS = {"Rhinella diptycha": "Cururu", "Rhinella marina": "Sapo-cururu", "Rhinella icterica": "Sapo-cururu", "Rhinella ornata": "Cururuzinho", "Boana faber": "Sapo-ferreiro", "Boana albopunctata": "Perereca-cabrinha",
          "Physalaemus cuvieri": "Rã-cachorro", "Physalaemus nattereri": "Sapo-quatro-olhos", "Leptodactylus latrans": "", "Leptodactylus luctator": "Rã-manteiga", "Leptodactylus vastus": "Rã-pimenta, Jia-pimenta",
          "Leptodactylus labyrinthicus": "Jia-pimenta", "Scinax x-signatus": "Perereca-de-banheiro", "Scinax ruber": "Perereca-de-banheiro", "Scinax fuscovarius": "Raspa-cuia", "Lithobates catesbeianus": "Rã-touro-americana",
          "Phyllomedusa bicolor": "Sapo-kambô", "Trachycephalus resinifictrix": "Cunauaru", "Ceratophrys aurita": "Untanha, Sapo-de-chifres", "Proceratophrys boiei": "Sapo-de-chifres"}
# espécies que viraram uma só depois da cópia do AmphibiaWeb: nome antigo -> nome que vale hoje. A ficha e os registros da antiga passam para a atual
JUNTAR = {"Vitreorana uranoscopa": "Vitreorana parvula"}       # Zootaxa 5415: 351-391 (2024)
OUTROS |= {hoje: antigo for antigo, hoje in JUNTAR.items()}     # quem procurar pelo nome antigo acha a espécie
MAIS_PAISES = {"Lithobates palmipes": "SR"}     # países que a cópia do AmphibiaWeb esquece, com gravação de lá (XC882819)
PAISES_BR = {"AM": "Armênia", "CZ": "Tchéquia", "EE": "Estônia", "GL": "Groenlândia", "HR": "Croácia", "IR": "Irã", "KE": "Quênia", "KW": "Kuwait", "KY": "Ilhas Cayman", "LV": "Letônia", "MC": "Mônaco", "MG": "Madagascar",
             "MK": "Macedônia do Norte", "MM": "Mianmar", "MU": "Maurício", "MW": "Malaui", "NC": "Nova Caledônia", "PL": "Polônia", "PS": "Palestina", "QA": "Catar", "RO": "Romênia", "SI": "Eslovênia", "TM": "Turcomenistão",
             "VN": "Vietnã", "YE": "Iêmen", "BY": "Belarus", "CG": "República do Congo", "SX": "São Martinho (parte holandesa)", "BA": "Bósnia e Herzegovina", "CD": "República Democrática do Congo"}   # como se escreve no Brasil
CABECAS = "Sapo Sapinho Rã Rãzinha Perereca Pererequinha Jia Gia Cururu Rela Pipa".split()
PROPRIOS = "Amazônia Caatinga Amapá Ceará Guiana Vaillant Troschel Buriti Blanchard Flórida Fowler Houston Texas Woodhouse Norte Moçambique Cope Califórnia Pacífico Maiorca Savage Garman Gray Sulawesi Nicobar Seul Columbia Dybovsky Wallace Kihansi Palestina Sonora Gonzaga Nordeste Java".split()


def popular(sci, nome, generos):
    if sci in POPULAR: return POPULAR[sci]
    n = (nome or "").strip()
    if not n or n.split()[0] in generos or n.lower() in ("sapo", "rã", "perereca", "filomedusa"): return ""     # repete um nome científico ou não diz nada
    if re.fullmatch(r"[A-Z][a-z]+ [a-z]+", n) and n.split()[0] not in CABECAS: return ""     # nome científico antigo, como "Afrana angolensis"
    n = n.lower(); n = n[0].upper() + n[1:]
    for p in PROPRIOS: n = re.sub(rf"\b{p}\b", p, n, flags=re.I)
    return n.replace("serra-do-mar", "Serra-do-Mar").replace("rio-grande", "Rio-Grande").replace("hong-kong", "Hong-Kong").replace("áfrica oriental", "África Oriental")


# ------------------------------------------------------------------- leitura

def baixar():
    CACHE.mkdir(parents=True, exist_ok=True)
    for nome, url in FONTES.items():
        if (CACHE / nome).exists(): continue
        velho = RAIZ / "treino" / "baixados" / nome
        if velho.exists(): (CACHE / nome).write_bytes(velho.read_bytes()); continue
        print("baixando", nome); (CACHE / nome).write_bytes(urllib.request.urlopen(url, timeout=120).read())


def rda(nome):
    try: return next(iter(pyreadr.read_r(str(CACHE / nome)).values()))
    except Exception: return next(iter(rdata.conversion.convert(rdata.parser.parse_file(str(CACHE / nome)), default_encoding="latin-1", force_default_encoding=True).values()))


def texto(x): return x.strip() if isinstance(x, str) else ""
def codigos(*xs): return sorted({c.strip().upper() for x in xs for c in texto(x).split(",") if re.fullmatch(r"[A-Za-z]{2}", c.strip())})
def num(x):
    try: v = float(x)
    except (TypeError, ValueError): return None
    return round(v, 1) if np.isfinite(v) and v > 0 else None


class Nomes:
    """Acha o nome atual de uma espécie a partir de qualquer sinônimo."""
    def __init__(self, aw, asw):
        self.atuais = set(aw.sci); self.sin = collections.defaultdict(set)
        for r in aw.itertuples():
            for campo in (r.synonymies, r.itis_names, r.gaa_name):
                for n in re.split(r"[,;]\s*", texto(campo)):
                    if len(n.split()) == 2 and n not in self.atuais: self.sin[n].add(r.sci)
        self.asw = collections.defaultdict(set)
        for a, b in zip(asw.iloc[:, 0], asw.iloc[:, 1]): self.asw[str(b)].add(str(a)); self.asw[str(a)].add(str(b))

    def achar(self, *nomes):
        for n in nomes:
            if n in self.atuais: return n
        for n in nomes:
            o = self.sin.get(n) or {x for x in self.asw.get(n, ()) if x in self.atuais}
            if len(o) == 1: return next(iter(o))
        for n in nomes:     # só a terminação mudou de gênero: Boana albopunctatus = Boana albopunctata
            g, _, e = (n or "").partition(" "); raiz = re.sub(r"(us|a|um|is|e|er|ra|rum)$", "", e)
            c = [x for x in self.por_genero(g) if re.sub(r"(us|a|um|is|e|er|ra|rum)$", "", x.split()[1]) == raiz]
            if len(c) == 1: return c[0]
        return None

    def por_genero(self, g):
        if not hasattr(self, "_g"):
            self._g = collections.defaultdict(list)
            for x in self.atuais: self._g[x.split()[0]].append(x)
        return self._g.get(g, [])


# ------------------------------------------------------------------- espécies

def montar_especies(mais):
    aw = rda("amphweb.rda"); aw = aw[aw["order"] == "Anura"].copy(); aw["sci"] = aw.genus.astype(str) + " " + aw.species.astype(str); aw = aw.drop_duplicates("sci")
    aw = aw[~aw.sci.isin(list(JUNTAR))]; nomes = Nomes(aw, rda("asw_synonyms.rda")); nomes.sin.update({antigo: {hoje} for antigo, hoje in JUNTAR.items()}); generos = {x.split()[0] for x in nomes.atuais}; E = {}
    for r in aw.itertuples():
        sub = texto(r.subfamily); fam = {"Pelodryadinae": "Pelodryadidae", "Phyllomedusinae": "Phyllomedusidae"}.get(sub, r.family)
        sit = re.sub(r"\s*\(.*", "", texto(r.iucn)); fora = codigos(r.intro_isocc)
        E[r.sci] = dict(aw=r.sci, sci=r.sci, fam=fam, paises=[c for c in codigos(r.isocc) if c not in fora], fora=fora, iucn=SITUACAO.get(sit, ""), en=texto(r.common_name).split(",")[0].strip(), aweb=int(r.aweb_uid), linhas=[], am=0, pop="", inat=None, gbif=None, xc="")
    for sci, p in MAIS_PAISES.items(): e = E[nomes.achar(sci)]; e["paises"] = sorted({*e["paises"], *codigos(p)})
    for sci, (fam, p) in FALTAM.items(): E[sci] = dict(aw=None, sci=sci, fam=fam, paises=codigos(p), fora=[], iucn="", en="", aweb=None, linhas=[], am=0, pop="", inat=None, gbif=None, xc="")

    # o que o modelo de som conhece
    taxo = {r["birdnet_id"]: r for r in csv.DictReader(open(CACHE / "nomes.csv", encoding="utf-8-sig"))}
    ws = openpyxl.load_workbook(CACHE / "classes.xlsx", read_only=True).active; ls = ws.iter_rows(values_only=True); cab = next(ls)
    for r in sorted((r for r in (dict(zip(cab, l)) for l in ls) if r["order (GBIF)"] == "Anura"), key=lambda r: -(r["nParts"] or 0)):
        t = taxo.get(r["birdnet_id"], {}); nome = t.get("scientific_name") or r["sciName (GBIF)"] or r["sciName (Clements/eBird/ML)"]
        todos = [n for n in [nome, r["sciName (GBIF)"], r["sciName (Clements/eBird/ML)"], *ast.literal_eval(r["sciNameSynonyms"] or "[]"), *(t.get("scientific_name_aliases") or "").split("|")] if n]
        chave = nome if nome in FALTAM else nomes.achar(*todos)
        if chave is None: print("  sem par na taxonomia:", nome); continue
        e = E[chave]; e["linhas"].append([r["ix"], r["nParts"] or 0, r["birdnet_id"]]); e["am"] += r["nParts"] or 0
        if len(e["linhas"]) == 1:      # a linha com mais gravações dá o nome mostrado
            e.update(sci=nome, inat=int(t.get("inat_id") or r["iNatTaxonId"] or 0) or None, gbif=t.get("gbif_id") or None, xc=t.get("xc_name") or "", pop=popular(nome, t.get("common_name_pt"), generos), en=t.get("common_name_en") or e["en"])
        elif not e["pop"]: e["pop"] = popular(nome, t.get("common_name_pt"), generos)

    def marcar(tabela, nome): return [(nomes.achar(texto(n)), l) for n, l in zip(tabela[nome], tabela.to_dict("records"))]

    # Brasil: Catálogo da Fauna do Brasil
    fauna = rda("fauna_data.rda"); fauna = fauna[(fauna["class"] == "Amphibia") & (fauna["order"] == "Anura")]
    for s, l in marcar(fauna, "species"):
        s = s or (l["species"] if l["species"] in E else None)
        if not s: continue
        if "BR" not in E[s]["paises"] and "BR" not in E[s]["fora"]: E[s]["paises"] = sorted(E[s]["paises"] + ["BR"]); E[s]["br_so_no_ctfb"] = 1
        E[s]["uf"] = set(texto(l["states"]).split(";")) - {""}
        if texto(l["habitat"]): E[s]["br"] = 1

    # AmphiBIO: tamanho, hábitos, comida, reprodução
    bio = rda("amphibio.rda"); bio.columns = [str(c) for c in bio.columns]; bio = bio[bio.Order == "Anura"].copy(); bio["sci"] = bio.Genus.astype(str) + " " + bio.Species.astype(str)
    sim = lambda l, c: num(l.get(c)) == 1
    for s, l in marcar(bio, "sci"):
        if not s: continue
        letras = lambda *pares: "".join(dict.fromkeys(k for k, c in pares if sim(l, c))); o = [x for x in (num(l["Litter_size_min_n"]), num(l["Litter_size_max_n"])) if x]
        novo = dict(vida=num(l["Longevity_max_y"]), onde=letras(("t", "Ter"), ("r", "Arb"), ("a", "Aqu"), ("f", "Fos")), hora=letras(("d", "Diu"), ("n", "Noc"), ("c", "Crepu")),
                    come=letras(("a", "Arthro"), ("v", "Vert"), ("p", "Fruits"), ("p", "Flowers"), ("p", "Seeds"), ("p", "Leaves")), nasce=letras(("d", "Dir"), ("v", "Viv"), ("g", "Lar"))[:1], ovos=[int(min(o)), int(max(o))] if o else None)
        for k, v in novo.items():      # dois nomes antigos podem ser hoje a mesma espécie: um completa o outro
            if v and not E[s].get(k): E[s][k] = v
        E[s]["tam"] = max(E[s].get("tam") or 0, num(l["Body_size_mm"]) or 0) or None

    for s, (t, fonte) in json.loads((AQUI / "notas.json").read_text(encoding="utf-8"))["tamanhos"].items(): E[nomes.achar(s)].update(tam=t, fonte_tam=fonte)

    # tamanho de machos e fêmeas, separado
    def sexos(s, m, f, fonte, n=None):
        if s and (m or f) and "macho" not in E[s] and "femea" not in E[s]: E[s].update(macho=m, femea=f, fonte_sexo=fonte, n_sexo=n)
    notas = json.loads((AQUI / "notas.json").read_text(encoding="utf-8"))
    por_nome = {e["sci"]: k for k, e in E.items()}
    for s, (m, f, fonte) in notas["medidas"].items(): sexos(por_nome.get(s) or nomes.achar(s), m, f, fonte)
    col = rda("anuran_morpho.rda"); col.columns = [str(c) for c in col.columns]; col["sci"] = col.Genus.astype(str) + " " + col.Species.astype(str); col["t"] = pd.to_numeric(col.SnoutVentLength, errors="coerce")
    for sci, g in col[col.t > 5].groupby("sci"):
        m, f = g.t[g.Sex == "Male"], g.t[g.Sex == "Female"]
        if len(m) >= 3 and len(f) >= 3: sexos(nomes.achar(sci), [num(m.min()), num(m.max())], [num(f.min()), num(f.max())], "colombia", [len(m), len(f)])
    eur = rda("amphi_lifehist.rda"); eur["sci"] = eur.Genus.astype(str) + " " + eur.Species.astype(str)
    for s, l in marcar(eur, "sci"):
        m, f = num(l["Snout-to-vent length in males"]), num(l["Snout-to-vent length in females"])
        if m and f: sexos(s, [m, m], [f, f], "europa")
    if mais: tamanhos_do_zenodo(nomes, sexos)

    # pontos reais: ATLANTIC AMPHIBIANS
    import py7zz
    pasta = CACHE / "atlantic"
    if not pasta.exists(): py7zz.extract_archive(str(CACHE / "atlantic.rar"), str(pasta))
    ler = lambda n: pd.read_csv(next(pasta.rglob(f"*{n}.csv")), encoding="latin-1", sep=None, engine="python")
    lugares = ler("sites").dropna(subset=["latitude", "longitude"]).drop_duplicates("id").reset_index(drop=True); ordem = {i: k for k, i in enumerate(lugares.id)}; reg = collections.defaultdict(set)
    for i, sp, valido in ler("species")[["id", "species", "valid_name"]].itertuples(index=False):
        s = nomes.achar(texto(sp), texto(valido)) if i in ordem and len(texto(sp).split()) == 2 else None
        if s: reg[s].add(ordem[i]); u = texto(lugares.state_abbreviation[ordem[i]]); E[s].setdefault("ufa", set()).update({u[3:]} if u.startswith("BR-") and len(u) == 5 else set())
    pontos = dict(lugares=[[round(a, 2), round(b, 2)] for a, b in zip(lugares.latitude, lugares.longitude)], especies={E[s]["sci"]: sorted(v) for s, v in sorted(reg.items())})
    return E, notas, pontos


def tamanhos_do_zenodo(nomes, sexos):
    """Vági e outros, 2019: mais de mil espécies. Os nomes das colunas são procurados, não supostos."""
    try: t = urllib.request.urlopen(urllib.request.Request(VAGI, headers={"User-Agent": "coaxo"}), timeout=60).read().decode("latin-1")
    except Exception as e: return print("  não consegui abrir o Zenodo:", str(e)[:100])
    d = pd.read_csv(io.StringIO(t), sep=None, engine="python", decimal="," if t.split("\n", 1)[0].count(";") > 5 else "."); c = {re.sub(r"[^a-z]", "", str(k).lower()): k for k in d.columns}
    esp = next((v for k, v in c.items() if "species" in k or "taxon" in k or "binomial" in k), None)
    f = next((v for k, v in c.items() if ("svl" in k or "size" in k or "length" in k) and ("female" in k or k.endswith("f"))), None)
    m = next((v for k, v in c.items() if ("svl" in k or "size" in k or "length" in k) and v != f and "female" not in k and ("male" in k or k.endswith("m"))), None)
    if not (esp and m and f): return print("  não reconheci as colunas do arquivo do Zenodo:", list(d.columns)[:40])
    n = 0
    for sp, a, b in d[[esp, m, f]].itertuples(index=False):
        a, b = num(a), num(b); s = nomes.achar(str(sp).replace("_", " ").strip())
        if s and a and b and 6 < a < 350 and 6 < b < 350 and .4 < a / b < 2.5: sexos(s, [a, a], [b, b], "vagi"); n += 1
    print(f"  Zenodo: tamanhos de machos e fêmeas de {n} espécies (colunas {esp}, {m}, {f})")


# ---------------------------------------------------------------------- mapa

def ler_topo(nome):
    with tarfile.open(CACHE / "mundo.tgz") as t: topo = json.load(t.extractfile(f"package/{nome}"))
    (kx, ky), (dx, dy) = topo["transform"]["scale"], topo["transform"]["translate"]; arcos = []
    for a in topo["arcs"]:
        x = y = 0; l = []
        for p in a: x += p[0]; y += p[1]; l.append((x * kx + dx, y * ky + dy))
        arcos.append(l)
    def anel(ids):
        s = []
        for i in ids: a = arcos[i] if i >= 0 else arcos[~i][::-1]; s += a[1:] if s else a
        volta, r = 0, [s[0]]           # quem cruza a linha da data (180 graus) continua contando, sem pular para o outro lado do mapa
        for (a, _), (c, d) in zip(s, s[1:]): volta += -360 if c - a > 180 else 360 if c - a < -180 else 0; r.append((c + volta, d))
        return r
    for g in topo["objects"]["countries"]["geometries"]:
        polis = [g["arcs"]] if g["type"] == "Polygon" else g.get("arcs", []) if g["type"] == "MultiPolygon" else []
        inteiros = [Polygon(anel(p[0])).buffer(0) for p in polis]; partes = []
        for p in inteiros:
            for desloca in (0, 360, -360):
                q = p.intersection(box(-180 - desloca, -90, 180 - desloca, 90)); partes += [translate(x, desloca) for x in getattr(q, "geoms", [q]) if x.geom_type == "Polygon" and x.area > 0]
        yield g.get("id"), g["properties"]["name"], partes


def compacto(poligonos, folga, passo=.05, minimo=.02):
    """Anéis simplificados em passos de 0,05 grau: [x0, y0, dx, dy, dx, dy...]"""
    saida = []; polis = sorted((p for p in poligonos), key=lambda p: -p.area)
    for k, p in enumerate(polis):
        if k and p.area < minimo: continue
        q = p.simplify(folga); q = q if q.is_valid and not q.is_empty else p
        for part in (q.geoms if isinstance(q, MultiPolygon) else [q]):
            pts = [(round(x / passo), round(y / passo)) for x, y in part.exterior.coords]; l = [*pts[0]]
            for (a, b), (c, d) in zip(pts, pts[1:]):
                if (a, b) != (c, d): l += [c - a, d - b]
            if len(l) >= 8: saida.append(l)
    return saida


def montar_mapa():
    with tarfile.open(CACHE / "paises.tgz") as t: cod = json.load(t.extractfile("package/codes.json")); pt = json.load(t.extractfile("package/langs/pt.json"))["countries"]
    n2a = {int(c[2]): c[0] for c in cod}; nomes = {k: (v[0] if isinstance(v, list) else v) for k, v in pt.items()}; nomes |= {"GF": "Guiana Francesa", "US": "Estados Unidos", "GB": "Reino Unido", "RU": "Rússia", "KR": "Coreia do Sul", "KP": "Coreia do Norte", "CD": "República Democrática do Congo", "CG": "Congo", "XK": "Kosovo", "AN": "Antilhas Holandesas"}
    polis = collections.defaultdict(list); longe = {"GF": (4, -53), "GP": (16.2, -61.5), "MQ": (14.6, -61), "RE": (-21.1, 55.5), "YT": (-12.8, 45.1)}     # pedaços da França fora da Europa
    for i, nome, ps in ler_topo("countries-50m.json"):
        a2 = n2a.get(int(i)) if i and i != "-99" else {"Kosovo": "XK", "Somaliland": "SO", "N. Cyprus": "CY"}.get(nome)
        for p in ps:
            c = p.representative_point(); k = a2
            if a2 == "FR": k = next((z for z, (la, lo) in longe.items() if abs(c.y - la) < 3 and abs(c.x - lo) < 3), "FR")
            if k and k != "AQ": polis[k].append(p)
    paises = {k: compacto(v, .09) for k, v in sorted(polis.items())}
    s = rdata.conversion.convert(rdata.parser.parse_file(str(CACHE / "states.rda")))["states"]; xy = np.asarray(s.coordinates); ix = np.asarray(s.index); siglas = list(s.attributes["abbrev_state"]); est = collections.defaultdict(list)
    fim = [*ix[1:, 3].astype(int), len(xy) + 1]
    for (g, parte, buraco, ini), f in zip(ix, fim):
        if not buraco and int(f) - int(ini) > 3: est[siglas[int(g) - 1]].append(Polygon(xy[int(ini) - 1:int(f) - 1]))
    return dict(passo=.05, paises=paises, estados={k: compacto(v, .06, minimo=.05) for k, v in sorted(est.items())}), nomes


# --------------------------------------------------------------------- saída

def main():
    ap = argparse.ArgumentParser(description="Monta as fichas dos anuros do mundo."); ap.add_argument("--mais", action="store_true", help="tenta baixar também tamanhos de machos e fêmeas do Zenodo"); a = ap.parse_args()
    baixar(); APP.mkdir(parents=True, exist_ok=True); E, notas, pontos = montar_especies(a.mais); mapa, nomes_paises = montar_mapa(); nomes_paises.update({k: v for k, v in PAISES_BR.items() if k in nomes_paises})
    gravar = lambda nome, x: (APP / nome).write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    todas = sorted(E.values(), key=lambda e: e["sci"]); fams = sorted({e["fam"] for e in todas}); sits = ["", "LC", "NT", "VU", "EN", "CR", "DD", "EW", "EX"]
    for e in todas: e["grupo"] = GRUPO_GENERO.get(e["sci"].split()[0]) or GRUPO.get(e["fam"], "Anuro"); e["uf"] = sorted(e.get("uf") or []); e["ufa"] = [] if e["uf"] else sorted(e.get("ufa") or [])   # a lista do Catálogo vale por completa; a dos levantamentos, não
    usados = {c for e in todas for c in e["paises"] + e["fora"]}; sem = sorted(c for c in usados if c not in nomes_paises); print("códigos de país sem nome:", sem)

    with open(AQUI / "anuros_do_mundo.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow("especie familia grupo nome_popular outros_nomes nome_ingles paises levada_para estados_br estados_br_so_mata_atlantica situacao_iucn o_app_reconhece amostras_de_treino tamanho_max_mm macho_mm femea_mm fonte_macho_femea onde_vive hora come nasce ovos longevidade_anos inat gbif xeno_canto amphibiaweb linhas_do_modelo".split())
        faixa = lambda x: "" if not x else f"{x[0]:g}" if x[0] == x[1] else f"{x[0]:g} a {x[1]:g}"
        for e in todas:
            w.writerow([e["sci"], e["fam"], e["grupo"], e["pop"], OUTROS.get(e["sci"], ""), e["en"], ",".join(e["paises"]), ",".join(e["fora"]), ",".join(e["uf"]), ",".join(e["ufa"]), e["iucn"], "sim" if e["linhas"] else "", e["am"] or "", e.get("tam") or "", faixa(e.get("macho")), faixa(e.get("femea")), e.get("fonte_sexo", ""),
                        e.get("onde", ""), e.get("hora", ""), e.get("come", ""), e.get("nasce", ""), faixa(e.get("ovos")), e.get("vida") or "", e["inat"] or "", e["gbif"] or "", e["xc"], e["aweb"] or "", ";".join(f"{i}:{n}:{b}" for i, n, b in e["linhas"])])

    campos = "tam fonte_tam macho femea fonte_sexo n_sexo onde hora come nasce ovos vida uf ufa aweb iucn".split()
    fichas = {e["sci"]: {k: e[k] for k in campos if e.get(k)} for e in todas if e["linhas"]}
    gravar("fichas.json", dict(fichas=fichas, **{k: notas[k] for k in ("fontes", "veneno", "comida", "sexo", "canto", "sobre", "familias")}))
    # as que o modelo não conhece também ganham página, com o que houver
    gravar("outras.json", {e["sci"]: {k: e[k] for k in "grupo en tam macho femea fonte_sexo onde hora come nasce ovos uf ufa".split() if e.get(k)} for e in todas if not e["linhas"]})
    gravar("mundo.json", dict(familias=fams, situacoes=sits, paises={k: v for k, v in sorted(nomes_paises.items()) if k in usados or k in mapa["paises"]},
                              especies=[[e["sci"], fams.index(e["fam"]), sits.index(e["iucn"]), ",".join(e["paises"]), ",".join(e["fora"]), e["aweb"] or 0] for e in todas]))
    gravar("registros.json", pontos); gravar("mapa.json", mapa)
    gravar("cidades.json", [[l["nome"], "BR-" + l["uf"] if l["uf"] else l["pais"], float(l["lat"]), float(l["lon"])] for l in csv.DictReader(open(AQUI / "cidades.csv", encoding="utf-8"))])
    rec = [e for e in todas if e["linhas"]]
    print(f"{len(todas)} anuros no mundo; o modelo conhece {len(rec)}, {sum(e['am'] >= 10 for e in rec)} com 10 ou mais amostras; {sum('BR' in e['paises'] for e in todas)} no Brasil, {sum('BR' in e['paises'] for e in rec)} conhecidas")
    print("das conhecidas, têm:", {k: sum(bool(e.get(k)) for e in rec) for k in ("tam", "macho", "femea", "onde", "hora", "come", "nasce", "ovos", "vida", "uf", "iucn", "pop", "en", "paises", "inat", "gbif")})
    print("registros da Mata Atlântica:", len(pontos["especies"]), "espécies em", len(pontos["lugares"]), "lugares")
    for x in sorted(APP.iterdir()): print(f"  {x.name:16} {x.stat().st_size / 1024:7.0f} KB")


if __name__ == "__main__": main()
