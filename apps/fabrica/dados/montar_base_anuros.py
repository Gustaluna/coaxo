#!/usr/bin/env python3
"""
montar_base_anuros.py - monta uma base de cantos de sapos, rãs e pererecas.

O que ele faz:
  1. procura no GBIF as gravações do iNaturalist (e do Xeno-canto, se você pedir) de cada espécie;
  2. baixa só os áudios com licença aberta (Creative Commons);
  3. converte tudo para WAV mono de 32 kHz, o formato que o BirdNET+ V3 usa;
  4. corta trechos de 3 segundos onde há som acima do ruído de fundo;
  5. separa treino e teste sem misturar a mesma noite de gravação nos dois;
  6. grava as planilhas (CSV) e a lista de créditos que as licenças exigem.

Precisa de Python 3.9+, numpy, requests e ffmpeg. No Ubuntu ou no WSL:
    sudo apt install ffmpeg python3-numpy python3-requests

Uso:
    python3 montar_base_anuros.py --contato seu@email.com
    python3 montar_base_anuros.py --contato seu@email.com --so-catalogo
    python3 montar_base_anuros.py --contato seu@email.com --todas
    python3 montar_base_anuros.py --contato seu@email.com --todas --pais TODOS --fracas
    python3 montar_base_anuros.py --contato seu@email.com --minhas gravacoes_do_LIAR
    python3 montar_base_anuros.py --sem-sites --conferir audios_de_videos
    python3 montar_base_anuros.py --sem-sites --minhas gravacoes_de_campo

O Xeno-canto fica de fora: o site pede que robôs de IA não baixem de lá, e o Claude Code é um.
Se for você quem vai rodar, e não o Claude, acrescente --com-xeno-canto.

Se parar no meio, rode de novo: ele continua de onde parou. O que já estava na base continua lá, e só o que é
novo é baixado: dá para começar da base que vem pronta e ir somando.
"""
import argparse
import csv
import hashlib
import os
import re
import shutil
import subprocess
import sys
import time
import wave
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import requests

GBIF = os.environ.get("GBIF_API", "https://api.gbif.org/v1")
ORDEM_ANURA = 952          # chave da ordem Anura no GBIF
TAXA = 32000               # amostras por segundo
JANELA = 3.0               # segundos por trecho
FAIXA_HZ = (200, 10000)    # faixa onde os anuros cantam
MAX_TRECHOS = 20           # por gravação, para nenhuma dominar a espécie
META = 50                  # gravações por espécie que queremos alcançar
POUCAS = 10                # com menos amostras que isto, o app trata a espécie como "em teste"

# Os 40 anuros listados para o Parque Estadual Dois Irmãos, Recife (UFRPE, 2018).
# nome usado na base -> outros nomes pelos quais a espécie aparece nos acervos
PILOTO = {
    "Rhinella crucifer": [],
    "Rhinella granulosa": [],
    "Rhinella diptycha": ["Rhinella jimi"],
    "Boana albomarginata": [],
    "Boana atlantica": [],
    "Boana raniceps": [],
    "Boana semilineata": [],
    "Dendropsophus branneri": [],
    "Dendropsophus elegans": [],
    "Dendropsophus minutus": [],
    "Dendropsophus soaresi": [],
    "Dendropsophus decipiens": [],
    "Scinax auratus": [],
    "Scinax eurydice": [],
    "Scinax fuscovarius": [],
    "Scinax nebulosus": [],
    "Scinax x-signatus": [],
    "Sphaenorhynchus prasinus": [],
    "Trachycephalus mesophaeus": [],
    "Chiasmocleis alagoana": ["Chiasmocleis alagoanus"],
    "Dermatonotus muelleri": [],
    "Elachistocleis cesarii": [],
    "Lithobates palmipes": [],
    "Proceratophrys renalis": [],
    "Ololygon melanodactyla": ["Scinax melanodactylus"],
    "Phyllodytes edelmoi": [],
    "Frostius pernambucensis": [],
    "Leptodactylus macrosternum": [],
    "Leptodactylus vastus": [],
    "Leptodactylus natalensis": [],
    "Leptodactylus fuscus": [],
    "Leptodactylus mystaceus": [],
    "Leptodactylus troglodytes": [],
    "Physalaemus cuvieri": [],
    "Pseudopaludicola mystacalis": [],
    "Adenomera hylaedactyla": [],
    "Pristimantis ramagii": [],
    # A lista de 2018 traz P. nordestinus. As populações ao norte do São Francisco
    # foram descritas como P. gonzagai em 2020, então é esse o nome usado aqui.
    "Pithecopus gonzagai": [],
    "Agalychnis granulosa": ["Hylomantis granulosa"],
    "Gastrotheca fissipes": [],
}

CAMPOS = [
    "arquivo", "especie", "nome_no_acervo", "acervo", "id", "pagina", "autor",
    "licenca", "pais", "estado", "municipio", "latitude", "longitude", "data",
    "duracao_s", "situacao", "motivo", "url_audio", "sha256", "gbif", "ao_fundo",
]
CAMPOS_TRECHO = [
    "arquivo", "especie", "gravacao", "inicio_s", "forca_db", "grupo",
    "conjunto", "revisado",
]
# nome no GBIF ou no Xeno-canto -> nome em dados/anuros_do_mundo.csv
NOMES = {
    "Vitreorana uranoscopa": "Vitreorana parvula",       # em 2024 viram que são a mesma espécie (Zootaxa 5415: 351-391); vale o nome mais antigo
    "Ranoidea alboguttata": "Cyclorana alboguttata",
    "Gastrotheca coeruleomaculatus": "Gastrotheca coeruleomaculata", "Indosylvirana intermedia": "Hylarana intermedia",
    "Litoria cooloolensis": "Drymomantis cooloolensis", "Litoria fallax": "Drymomantis fallax",
    "Litoria rothii": "Pengilleyia rothii", "Ololygon arduous": "Ololygon arduoa",
    "Philoria sphagnicolus": "Philoria sphagnicola", "Ranoidea pearsoniana": "Dryopsophus pearsonianus",
    "Ranoidea phyllochroa": "Dryopsophus phyllochrous", "Rhacophorus norhayatii": "Rhacophorus norhayatiae",
    # nomes que o Xeno-canto usa
    "Abavorana luctuosa": "Hylarana luctuosa", "Amnirana galamensis": "Hylarana galamensis", "Amnirana nicobariensis": "Hylarana nicobariensis",
    "Chalcorana chalconota": "Hylarana chalconota", "Chiromantis doriae": "Chirixalus doriae", "Chiromantis trilaksonoi": "Chirixalus trilaksonoi",
    "Hoplobatrachus rugulosus": "Hoplobatrachus chinensis", "Huia masonii": "Wijayarana masonii", "Humerana humeralis": "Hylarana humeralis",
    "Hydrophylax leptoglossa": "Hylarana leptoglossa", "Leptobrachium pullum": "Leptobrachium pullus", "Litoria bicolor": "Carichyla bicolor",
    "Litoria burrowsi": "Saganura burrowsi", "Litoria dentata": "Colleeneremia dentata", "Litoria ewingii": "Rawlinsonia ewingii",
    "Litoria microbelos": "Mahonabatrachus microbelos", "Litoria peronii": "Pengilleyia peronii", "Litoria quiritatus": "Colleeneremia quiritatus",
    "Litoria revelata": "Rawlinsonia revelata", "Litoria rubella": "Colleeneremia rubella", "Litoria tyleri": "Pengilleyia tyleri",
    "Litoria verreauxii": "Rawlinsonia verreauxii", "Lysapsus bolivianus": "Pseudis boliviana", "Lysapsus laevis": "Pseudis laevis",
    "Lysapsus limellum": "Pseudis limellum", "Megophrys binchuanensis": "Boulenophrys binchuanensis", "Megophrys medogensis": "Xenophrys medogensis",
    "Megophrys microstoma": "Ophryophryne microstoma", "Megophrys monticola": "Xenophrys monticola",
    "Megophrys nanlingensis": "Boulenophrys nanlingensis", "Megophrys nasuta": "Pelobatrachus nasutus",
    "Megophrys omeimontis": "Boulenophrys omeimontis", "Megophrys serchhipii": "Xenophrys serchhipii",
    "Megophrys wuliangshanensis": "Boulenophrys wuliangshanensis", "Nyctimystes infrafrenatus": "Sandyrana infrafrenata",
    "Papurana daemeli": "Hylarana daemeli", "Philautus sanctisilvaticus": "Raorchestes sanctisilvaticus",
    "Phlyctimantis maculatus": "Hylambates maculatus", "Pulchrana baramica": "Hylarana baramica", "Pulchrana glandulosa": "Hylarana glandulosa",
    "Pulchrana laterimaculata": "Hylarana laterimaculata", "Pulchrana rawa": "Hylarana rawa", "Ranoidea australis": "Cyclorana australis",
    "Ranoidea caerulea": "Pelodryas caerulea", "Ranoidea chloris": "Chlorohyla chloris", "Ranoidea cryptotis": "Cyclorana cryptotis",
    "Ranoidea elkeae": "Chlorohyla elkeae", "Ranoidea eucnemis": "Spicicalyx eucnemis", "Ranoidea gracilenta": "Chlorohyla gracilenta",
    "Ranoidea jungguy": "Rhyaconastes jungguy", "Ranoidea longipes": "Cyclorana longipes", "Ranoidea maculosa": "Cyclorana maculosa",
    "Ranoidea manya": "Cyclorana manya", "Ranoidea platycephala": "Cyclorana platycephala", "Ranoidea rheocola": "Mosleyia rheocola",
    "Ranoidea serrata": "Spicicalyx serrata", "Ranoidea wilcoxii": "Rhyaconastes wilcoxii", "Ranoidea xanthomera": "Chlorohyla xanthomera",
    "Raorchestes gryllus": "Kurixalus gryllus", "Scinax cardosoi": "Ololygon cardosoi", "Sylvirana guentheri": "Hylarana guentheri",
    "Sylvirana mortenseni": "Hylarana mortenseni", "Sylvirana nigrovittata": "Hylarana nigrovittata", "Sylvirana spinulosa": "Hylarana spinulosa",
}
ACERVOS = {
    "50c9509d-22c7-4a22-a47d-8c48425ef4a7": "iNaturalist",
    "bcf8d1fc-6bf0-4f57-9076-7d9ae2828ec2": "Xeno-canto",
}


# ------------------------------------------------------------------ rede

class Rede:
    """Faz os pedidos com calma: um por vez, com pausa entre eles."""

    def __init__(self, contato, pausa):
        self.s = requests.Session()
        self.s.headers["User-Agent"] = f"base-anuros/1.0 (pesquisa; contato: {contato})"
        self.pausa = pausa
        self.ultimo = 0.0

    def get(self, url, tentativas=4, **kw):
        erro = None
        for n in range(tentativas):
            pausa = max(self.pausa, 3) if "xeno-canto.org" in url else self.pausa      # é o que o site pede
            espera = pausa - (time.monotonic() - self.ultimo)
            if espera > 0:
                time.sleep(espera)
            self.ultimo = time.monotonic()
            try:
                r = self.s.get(url, timeout=60, **kw)
            except requests.RequestException as e:
                erro = e
            else:
                if r.status_code not in (429, 500, 502, 503, 504):
                    return r
                erro = f"HTTP {r.status_code}"
                r.close()
            if n < tentativas - 1:
                time.sleep(min(60, 2 ** (n + 1)) if self.pausa else 0)
        raise RuntimeError(f"sem resposta de {url.split('?')[0]}: {erro}")


# -------------------------------------------------------------- catálogo

def licenca_curta(texto):
    """Reduz o endereço da licença a uma sigla. Devolve '' se não for aberta."""
    t = (texto or "").lower().replace("_", "-")
    if "publicdomain" in t or "cc0" in t:
        return "CC0"
    m = re.search(r"licenses/(by(?:-nc)?(?:-sa|-nd)?)|cc[ -](by(?:-nc)?(?:-sa|-nd)?)", t)
    return "CC " + (m.group(1) or m.group(2)).upper() if m else ""


def licenca_serve(sigla, so_comercial):
    if not sigla:
        return False, "sem licença aberta"
    if "ND" in sigla:
        return False, "licença não permite cortar o áudio"
    if so_comercial and "NC" in sigla:
        return False, "licença só para uso não comercial"
    return True, ""


def ocorrencias(rede, filtro):
    pos = 0
    while True:
        r = rede.get(f"{GBIF}/occurrence/search",
                     params={**filtro, "mediaType": "Sound", "limit": 300, "offset": pos})
        r.raise_for_status()
        d = r.json()
        yield from d["results"]
        pos += len(d["results"])
        if d.get("endOfRecords", True) or not d["results"]:
            return


def e_da_especie(oc, nomes):
    """Confere o nome no próprio registro: o GBIF pode devolver o gênero inteiro
    quando não conhece a espécie."""
    achados = {" ".join(str(oc.get(c) or "").split()[:2])
               for c in ("species", "scientificName", "acceptedScientificName")}
    return bool(achados & set(nomes))


def linhas_do_registro(oc, especie, so_comercial, xeno_canto):
    acervo = ACERVOS.get(oc.get("datasetKey"), "outro")
    gadm = oc.get("gadm") or {}
    cat = str(oc.get("catalogNumber") or oc["key"])
    pagina = oc.get("references") or f"https://www.gbif.org/occurrence/{oc['key']}"
    if acervo == "Xeno-canto" and cat.upper().startswith("XC"):
        pagina = f"https://xeno-canto.org/{cat[2:]}"
    for n, m in enumerate(x for x in oc.get("media", []) if x.get("type") == "Sound"):
        url = m.get("identifier")
        if not url:
            continue
        sigla = licenca_curta(m.get("license") or oc.get("license"))
        ok, motivo = licenca_serve(sigla, so_comercial)
        if ok and acervo == "Xeno-canto" and not xeno_canto:
            ok, motivo = False, "do Xeno-canto: só com --com-xeno-canto"
        if ok and "background sounds:" in str(oc.get("associatedTaxa")):
            motivo = AO_FUNDO + oc["associatedTaxa"].split("sounds:")[1].strip().replace("|", "; ")
        yield {
            "arquivo": "", "especie": especie,
            "nome_no_acervo": oc.get("species") or oc.get("scientificName", ""),
            "acervo": acervo, "id": cat, "pagina": pagina,
            "autor": m.get("rightsHolder") or m.get("creator") or oc.get("recordedBy", ""),
            "licenca": sigla or "não informada", "pais": oc.get("countryCode", ""),
            "estado": oc.get("stateProvince") or (gadm.get("level1") or {}).get("name", ""),
            "municipio": (oc.get("municipality") or (gadm.get("level2") or {}).get("name")
                          or oc.get("locality", "")),
            "latitude": oc.get("decimalLatitude", ""), "longitude": oc.get("decimalLongitude", ""),
            "data": str(oc.get("eventDate", ""))[:10], "duracao_s": "",
            "situacao": "a baixar" if ok else "fora", "motivo": motivo,
            "url_audio": url, "sha256": "", "gbif": f"{oc['key']}_{n}",
        }


def montar_catalogo(rede, args):
    linhas, vistos = [], set()

    def juntar(oc, especie):
        for l in linhas_do_registro(oc, especie, args.so_comercial, args.com_xeno_canto):
            if l["url_audio"] not in vistos:
                vistos.add(l["url_audio"])
                linhas.append(l)

    base = {} if args.pais == "TODOS" else {"country": args.pais}
    if args.todas:
        # o mundo todo passa de 80 mil registros; mês a mês, o GBIF responde sem engasgar
        for filtro in ([{"month": m} for m in range(1, 13)] if args.pais == "TODOS" else [{}]):
            for oc in ocorrencias(rede, {**base, **filtro, "orderKey": ORDEM_ANURA}):
                if oc.get("species"):          # pula o que só foi identificado até gênero
                    juntar(oc, NOMES.get(oc["species"], oc["species"]))
            if filtro:
                print(f"  mês {filtro['month']} de 12: {len(linhas)} áudios até agora")
        return linhas, sorted({l["especie"] for l in linhas})

    for i, (especie, outros) in enumerate(PILOTO.items(), 1):
        antes, nomes = len(linhas), [especie, *outros]
        for nome in nomes:
            for oc in ocorrencias(rede, {**base, "scientificName": nome}):
                if e_da_especie(oc, nomes):
                    juntar(oc, especie)
        print(f"  [{i:2}/{len(PILOTO)}] {especie:30} {len(linhas) - antes:4} áudios")
    return linhas, list(PILOTO)


# ----------------------------------------------------------------- áudio

SONS = (".wav", ".mp3", ".m4a", ".flac", ".ogg", ".mp4", ".aac", ".mpga", ".opus", ".amr")
EXT = {"audio/mp4": ".m4a", "audio/x-m4a": ".m4a", "audio/mpeg": ".mp3", "audio/mp3": ".mp3",
       "audio/wav": ".wav", "audio/x-wav": ".wav", "audio/vnd.wave": ".wav",
       "audio/flac": ".flac", "audio/ogg": ".ogg"}


LOCAIS = ("próprio", "a conferir")
AO_FUNDO = "quem gravou ouviu ao fundo: "        # no Xeno-canto, cada um anota que outras espécies cantam na gravação


def variar(linhas, maximo):
    """No máximo tantas gravações por espécie, revezando os autores: vozes, lugares e aparelhos variados ensinam mais."""
    por = defaultdict(lambda: defaultdict(list))
    for l in linhas:
        if l["situacao"] == "a baixar":
            por[l["especie"]][l["autor"]].append(l)
    for autores in por.values():
        filas, n = [list(v) for v in autores.values()], 0
        while any(filas):
            for f in filas:
                if f:
                    l, n = f.pop(0), n + 1
                    if n > maximo:
                        l["situacao"], l["motivo"] = "de sobra", f"a espécie já tem {maximo} gravações"


def so_as_fracas(linhas):
    """Tira as espécies que o app já conhece bem, para gastar tempo e disco só no que falta."""
    with open(Path(__file__).with_name("anuros_do_mundo.csv"), encoding="utf-8-sig") as f:
        fortes = {r["especie"] for r in csv.DictReader(f) if int(r["amostras_de_treino"] or 0) >= POUCAS}
    return [l for l in linhas if l["especie"] not in fortes]


def pasta_de(especie):
    return re.sub(r"[^A-Za-z0-9-]+", "_", especie)


SEM_SIM = "sem autorização"      # dá para conferir o nome, mas não para ensinar


def autorizacoes(pasta):
    """Lê PASTA/autorizacoes.txt, uma linha por som: arquivo; autor; como autorizou (ou a licença aberta)."""
    arq = Path(pasta) / "autorizacoes.txt"
    if not arq.exists():
        return {}
    partes = [[c.strip() for c in l.split(";")] for l in arq.read_text(encoding="utf-8-sig").splitlines()]
    return {p[0]: (p[1], p[2]) for p in partes if len(p) >= 3 and all(p[:3])}


def do_xeno_canto():
    arq = Path(__file__).with_name("xeno_canto.csv")
    if not arq.exists():
        return {}
    with open(arq, encoding="utf-8-sig") as f:
        return {l["id"]: l for l in csv.DictReader(f)}


def onde_canta():
    """As gravações já conferidas à mão, em dados/onde_canta.csv: em que segundo começa cada trecho em que a espécie do título canta.
    Lista vazia: a gravação não serve para ensinar, e a observação diz por quê. A duração garante que é o mesmo arquivo."""
    arq = Path(__file__).with_name("onde_canta.csv")
    if not arq.exists():
        return {}
    with open(arq, encoding="utf-8-sig") as f:
        return {l["id"]: (float(l["duracao_s"]), [float(v) for v in l["comecos_s"].split(";") if v.strip()], l["observacao"]) for l in csv.DictReader(f)}


def e_local(linha):
    """O som já está neste computador?"""
    return linha["acervo"] in LOCAIS or not linha["url_audio"].startswith("http")


def gravacoes_proprias(pasta, acervo="próprio"):
    """Lê PASTA/Nome_da_especie/arquivo.wav. Serve para o que vier por fora dos sites.

    "próprio" é o que você gravou ou recebeu de um laboratório. "a conferir" é o que só tem
    a palavra de alguém, como o título de um vídeo: só entra no treino se o autor autorizou
    (veja autorizacoes) e se treino/conferir.py aprovar.

    Arquivo que você baixou à mão do Xeno-canto, sem mudar o nome (começa com XC e um número): a espécie, o autor,
    a licença, a data e o lugar vêm de dados/xeno_canto.csv, em qualquer pasta que ele esteja."""
    linhas, sim, xc = [], autorizacoes(pasta) if acervo != "próprio" else {}, do_xeno_canto()
    for arq in sorted(Path(pasta).rglob("*")):
        if arq.suffix.lower() not in SONS:
            continue
        numero = re.match(r"XC\d+", arq.name, re.I)
        if numero and numero[0].upper() in xc:
            f = xc[numero[0].upper()]
            ok, motivo = licenca_serve(f["licenca"], False)
            if ok and f.get("ao_fundo"):
                motivo = f"{AO_FUNDO}{f['ao_fundo']}"
            linhas.append({**dict.fromkeys(CAMPOS, ""), "especie": NOMES.get(f["especie"], f["especie"]), "nome_no_acervo": f["especie"], "acervo": "Xeno-canto", "id": f["id"],
                           "pagina": f"https://xeno-canto.org/{f['id'][2:]}", "autor": f["autor"], "licenca": f["licenca"] or "não informada", "pais": f["pais"], "municipio": f["lugar"],
                           "latitude": f["latitude"], "longitude": f["longitude"], "data": f["data"], "situacao": "a baixar" if ok else "fora", "motivo": motivo,
                           "url_audio": str(arq.resolve()), "gbif": f["id"]})
            continue
        especie = arq.parent.name.replace("_", " ").strip()
        marca = hashlib.sha256(str(arq.relative_to(pasta)).encode()).hexdigest()[:10]
        autor, licenca = ("acervo próprio", "própria") if acervo == "próprio" else sim.get(arq.name, ("sem autor confirmado", SEM_SIM))
        linhas.append({**dict.fromkeys(CAMPOS, ""), "especie": especie, "nome_no_acervo": especie,
                       "acervo": acervo, "id": arq.stem, "autor": autor,
                       "licenca": licenca, "municipio": arq.stem, "situacao": "a baixar",
                       "url_audio": str(arq.resolve()), "gbif": f"{'proprio' if acervo == 'próprio' else 'conferir'}_{marca}"})
    return linhas


def baixar(rede, linha, destino):
    """Baixa um áudio. Se o site pedir verificação humana, desiste e registra."""
    if e_local(linha):
        return Path(linha["url_audio"])
    pasta = destino / "originais" / pasta_de(linha["especie"])
    ja = [p for p in pasta.glob(linha["gbif"] + ".*") if p.suffix != ".parte"]
    if ja:
        return ja[0]
    r = rede.get(linha["url_audio"], stream=True)
    tipo = r.headers.get("Content-Type", "").split(";")[0].strip().lower()
    if r.status_code != 200:
        r.close()
        raise RuntimeError(f"o site respondeu HTTP {r.status_code}")
    if tipo.startswith("text/") or tipo == "application/json":
        r.close()
        raise RuntimeError("o site devolveu uma página, não o áudio; baixe à mão pelo link")
    ext = Path(linha["url_audio"].split("?")[0]).suffix.lower()
    if ext not in SONS:
        ext = EXT.get(tipo, ".audio")
    pasta.mkdir(parents=True, exist_ok=True)
    parte = pasta / (linha["gbif"] + ".parte")
    try:
        with open(parte, "wb") as f:
            for bloco in r.iter_content(1 << 16):
                f.write(bloco)
        esperado = r.headers.get("Content-Length")
        if esperado and "Content-Encoding" not in r.headers and parte.stat().st_size != int(esperado):
            raise RuntimeError("download incompleto; rode de novo")
    except requests.RequestException:
        parte.unlink(missing_ok=True)
        raise RuntimeError("a conexão caiu no meio do download; rode de novo")
    except Exception:
        parte.unlink(missing_ok=True)
        raise
    final = pasta / (linha["gbif"] + ext)
    parte.replace(final)
    return final


def ler_audio(arquivo):
    """Decodifica qualquer formato com o ffmpeg e devolve mono a 32 kHz."""
    como = lambda *formato: subprocess.run(
        ["ffmpeg", "-v", "error", "-nostdin", *formato, "-i", str(arquivo), "-map", "0:a:0",
         "-ac", "1", "-ar", str(TAXA), "-f", "s16le", "-"],
        capture_output=True)
    p = como()
    if not p.stdout and str(arquivo).lower().endswith(".mp3"):
        p = como("-f", "mp3")          # o ffmpeg novo confunde alguns mp3 antigos com vídeo
    x = np.frombuffer(p.stdout[: len(p.stdout) // 2 * 2], dtype="<i2")
    if x.size < TAXA // 2:
        raise RuntimeError("áudio vazio, curto demais ou corrompido")
    return x


def gravar_wav(caminho, x):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(caminho), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(TAXA)
        w.writeframes(x.astype("<i2").tobytes())


def escolher_trechos(x, comecos=None):
    """
    Dá uma nota a cada janela de 3 s: quanto o som mais forte passa do fundo, em dB.
    O fundo é o nível típico da própria gravação em cada faixa de frequência.
    Guarda as janelas com pelo menos metade da nota da melhor, até MAX_TRECHOS.
    Com comecos (em segundos, de onde_canta.csv), corta exatamente ali: o som mais forte pode ser de outra espécie.
    """
    n = int(JANELA * TAXA)
    if x.size < n:                       # gravação curta: completa com silêncio
        x = np.pad(x, (0, n - x.size))
    fft, passo = 1024, 512
    jan = np.hanning(fft).astype("f4")
    freq = np.fft.rfftfreq(fft, 1 / TAXA)
    faixa = (freq >= FAIXA_HZ[0]) & (freq <= FAIXA_HZ[1])
    quadros = np.lib.stride_tricks.sliding_window_view(x, fft)[::passo]
    db = np.empty((len(quadros), int(faixa.sum())), "f4")
    for i in range(0, len(quadros), 4096):
        esp = np.abs(np.fft.rfft(quadros[i:i + 4096].astype("f4") * jan, axis=1))[:, faixa]
        db[i:i + 4096] = 20 * np.log10(esp + 1.0)
    fundo = np.percentile(db, 20, axis=0)
    pico = np.sort(db - fundo, axis=1)[:, -5:].mean(axis=1)     # 5 faixas mais fortes
    por_janela = n // passo
    notas = []
    for ini in range(0, x.size - n + 1, n) if comecos is None else [min(int(c * TAXA), x.size - n) for c in comecos]:
        q = ini // passo
        notas.append((float(np.percentile(pico[q:q + por_janela], 90)), ini))
    if comecos is not None:
        return [(i, v, x[i:i + n]) for v, i in notas]
    melhor = max(v for v, _ in notas)
    bons = sorted((v, i) for v, i in notas if v >= melhor / 2)[::-1][:MAX_TRECHOS]
    return [(i, v, x[i:i + n]) for v, i in sorted(bons, key=lambda t: t[1])]


# --------------------------------------------------------- treino e teste

def dividir(trechos):
    """
    Manda cerca de 20% dos grupos para teste. Um grupo é autor + data + lugar:
    a mesma noite nunca fica nos dois lados, senão o teste sairia bom demais.
    Espécie com menos de 3 grupos fica inteira no treino.
    """
    por_especie = defaultdict(set)
    for t in trechos:
        por_especie[t["especie"]].add(t["grupo"])
    lado = {}
    for especie, grupos in sorted(por_especie.items(), key=lambda kv: (len(kv[1]), kv[0])):
        ordem = sorted(grupos, key=lambda g: hashlib.sha256(g.encode()).hexdigest())
        alvo = max(1, round(0.2 * len(ordem))) if len(ordem) >= 3 else 0
        ja = sum(lado.get(g) == "teste" for g in ordem)
        for g in ordem:
            if g in lado:
                continue
            lado[g] = "teste" if ja < alvo else "treino"
            ja += lado[g] == "teste"
    # nenhuma espécie pode ficar só com teste
    for especie, grupos in por_especie.items():
        if all(lado[g] == "teste" for g in grupos):
            lado[min(grupos)] = "treino"
    for t in trechos:
        t["conjunto"] = lado[t["grupo"]]


# -------------------------------------------------------------- planilhas

def gravar_csv(caminho, campos, linhas):
    tmp = caminho.with_suffix(".tmp")
    with open(tmp, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, campos, extrasaction="ignore")
        w.writeheader()
        w.writerows(linhas)
    tmp.replace(caminho)


def gravar_resumo(destino, especies, linhas, trechos):
    grav, minutos, cortes, teste = Counter(), Counter(), Counter(), Counter()
    for l in linhas:
        if l["situacao"] == "ok":
            grav[l["especie"]] += 1
            minutos[l["especie"]] += float(l["duracao_s"] or 0) / 60
    for t in trechos:
        cortes[t["especie"]] += 1
        teste[t["especie"]] += t["conjunto"] == "teste"
    disp = Counter(l["especie"] for l in linhas if l["situacao"] != "fora")
    tabela = [{
        "especie": e, "gravacoes_abertas": disp[e], "gravacoes_na_base": grav[e],
        "minutos": round(minutos[e], 1), "trechos_treino": cortes[e] - teste[e],
        "trechos_teste": teste[e], "faltam_para_a_meta": max(0, META - grav[e]),
    } for e in especies]
    gravar_csv(destino / "resumo.csv", list(tabela[0]) if tabela else ["especie"], tabela)
    return tabela


def gravar_creditos(destino, linhas):
    with open(destino / "CREDITOS.txt", "w", encoding="utf-8") as f:
        f.write("Gravações usadas nesta base, com autor e licença.\n"
                "Mantenha este arquivo junto da base e do app: as licenças CC BY exigem.\n\n")
        for l in sorted(linhas, key=lambda l: (l["especie"], l["autor"])):
            if l["situacao"] == "ok":
                f.write(f"{l['especie']} - {l['autor']} - {l['licenca']} - {l['pagina']}\n")


def o_que_ja_tem(destino):
    """As gravações que a base já ouviu, e os trechos de cada uma."""
    if not (destino / "gravacoes.csv").exists() or not (destino / "trechos.csv").exists():
        return {}, {}
    trechos = defaultdict(list)
    with open(destino / "gravacoes.csv", encoding="utf-8-sig") as f:
        gravacoes = {g["gbif"]: g for g in csv.DictReader(f) if g["situacao"] in ("ok", "repetido")}
    with open(destino / "trechos.csv", encoding="utf-8-sig") as f:
        for t in csv.DictReader(f):
            if t["gravacao"] in gravacoes:
                trechos[t["gravacao"]].append(t)
    return gravacoes, trechos


# ------------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description="Monta uma base de cantos de anuros com áudios abertos.")
    ap.add_argument("--contato", default="", help="seu e-mail; vai no cabeçalho dos pedidos aos sites")
    ap.add_argument("--destino", default=str(Path(__file__).resolve().parent / "base_anuros"),
                    help="pasta de saída (padrão: dados/base_anuros)")
    ap.add_argument("--todas", action="store_true", help="todos os anuros do país, não só os 40 do piloto")
    ap.add_argument("--pais", default="BR", help="código do país, ou TODOS (padrão: BR)")
    ap.add_argument("--minhas", metavar="PASTA",
                    help="junta gravações suas, em PASTA/Nome_da_especie/arquivo.wav")
    ap.add_argument("--conferir", metavar="PASTA",
                    help="junta áudios de nome duvidoso, como os de vídeos, em PASTA/Nome_da_especie/arquivo.mp3")
    ap.add_argument("--fracas", action="store_true", help="só as espécies que o app não conhece ou conhece mal")
    ap.add_argument("--max-por-especie", type=int, default=200, help="padrão: 200, revezando os autores")
    ap.add_argument("--sem-sites", action="store_true", help="não procura nos sites: usa só --minhas e --conferir")
    ap.add_argument("--so-catalogo", action="store_true", help="só lista as gravações, sem baixar")
    ap.add_argument("--com-xeno-canto", action="store_true", help="junta também o Xeno-canto (só se for você, e não um robô de IA, quem está baixando)")
    ap.add_argument("--so-comercial", action="store_true", help="deixa de fora licenças não comerciais (NC)")
    ap.add_argument("--pausa", type=float, default=1.0, help="segundos entre pedidos (padrão: 1)")
    args = ap.parse_args()

    if args.sem_sites and not (args.minhas or args.conferir):
        sys.exit("--sem-sites precisa de --minhas PASTA ou de --conferir PASTA")
    if not args.sem_sites and "@" not in args.contato:
        sys.exit("Diga seu e-mail: --contato seu@email.com (os sites pedem para saber quem está baixando)")
    if not args.so_catalogo and not shutil.which("ffmpeg"):
        sys.exit("Falta o ffmpeg. No Ubuntu/WSL: sudo apt install ffmpeg")
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "treino")); from lugar_antigo import conferir_lugar_antigo; conferir_lugar_antigo()
    destino = Path(args.destino)
    destino.mkdir(parents=True, exist_ok=True)
    rede = Rede(args.contato, args.pausa)

    linhas, especies = [], []
    try:
        if not args.sem_sites:
            print("Procurando gravações no GBIF...")
            linhas, especies = montar_catalogo(rede, args)
    except (RuntimeError, requests.RequestException) as e:
        sys.exit(f"Não consegui consultar o GBIF. Confira a internet e rode de novo.\nDetalhe: {str(e)[:200]}")
    if args.fracas:
        linhas = so_as_fracas(linhas)
        especies = sorted({l["especie"] for l in linhas})
    variar(linhas, args.max_por_especie)
    for pasta, acervo in ((args.minhas, "próprio"), (args.conferir, "a conferir")):
        if pasta:
            minhas = gravacoes_proprias(pasta, acervo)
            especies += sorted({l["especie"] for l in minhas} - set(especies))
            linhas += minhas
            print(f"{len(minhas)} gravações ({acervo}) em {pasta}")
    ja, trechos_ja = o_que_ja_tem(destino)       # gravações já ouvidas: não precisa baixar de novo
    conferidas = onde_canta()
    a_mao = {i for i, (_, comecos, _) in conferidas.items() if comecos}
    # se os segundos de uma gravação mudaram em onde_canta.csv e o som está aqui, corta de novo
    chegou, corte = {l["gbif"] for l in linhas if l["situacao"] == "a baixar"}, lambda v, d: round(max(0, min(v, d - JANELA)), 1)
    mudou = {k for k in chegou & set(ja) & set(trechos_ja) if ja[k]["id"] in conferidas and
             ((conferidas[ja[k]["id"]][1] and any(t["revisado"] != "sim" for t in trechos_ja[k])) or sorted(corte(v, float(ja[k]["duracao_s"] or 0)) for v in conferidas[ja[k]["id"]][1]) != sorted(corte(float(t["inicio_s"]), float(ja[k]["duracao_s"] or 0)) for t in trechos_ja[k]))}
    pronta = {k for k, l in ja.items() if k not in mudou and (k in trechos_ja or (l["situacao"] == "repetido" and l["id"] not in a_mao))}
    linhas = [ja[l["gbif"]] if l["situacao"] == "a baixar" and l["acervo"] not in LOCAIS and l["gbif"] in pronta else l for l in linhas]
    abertas = [l for l in linhas if l["situacao"] == "a baixar"]
    print(f"{len(linhas)} áudios encontrados: {len(abertas)} para ouvir agora e {sum(l['gbif'] in pronta and l['situacao'] != 'a baixar' for l in linhas)} que a base já tem.")
    # o resto da base continua, menos os sons que você tirou das suas pastas
    nesta, relidas = {l["gbif"] for l in linhas}, {a for p, a in ((args.minhas, "próprio"), (args.conferir, "a conferir")) if p}
    linhas += [l for k, l in ja.items() if k in pronta and k not in nesta and l["acervo"] not in relidas]
    especies = sorted({*especies, *(l["especie"] for l in linhas)})
    gravar_csv(destino / "gravacoes.csv", CAMPOS, linhas)
    if args.so_catalogo:
        gravar_resumo(destino, especies, linhas, [])
        print(f"Catálogo em {destino / 'gravacoes.csv'}")
        return

    refeitas, todas = {l["gbif"] for l in abertas}, {l["gbif"] for l in linhas}
    revisado = {t["arquivo"]: t["revisado"] for ts in trechos_ja.values() for t in ts if t["revisado"].strip()}       # o que você já revisou de ouvido continua valendo
    trechos = [t for k, ts in trechos_ja.items() if k in todas and k not in refeitas for t in ts]
    for i, l in enumerate(abertas, 1):
        arq = None
        for velho in (destino / "trechos" / pasta_de(l["especie"])).glob(l["gbif"] + "_*.wav"):
            velho.unlink()
        try:
            arq = baixar(rede, l, destino)
            x = ler_audio(arq)
        except Exception as e:                   # um áudio ruim não derruba o resto
            if arq and not e_local(l):
                arq.unlink(missing_ok=True)      # corrompido: baixa de novo na próxima
            l["situacao"], l["motivo"] = "falhou", str(e)[:200]
            print(f"  [{i}/{len(abertas)}] {l['especie']}: {l['motivo']}")
            continue
        l["situacao"] = "ok"
        l["arquivo"] = str(arq if e_local(l) else arq.relative_to(destino))
        l["duracao_s"] = round(x.size / TAXA, 1)
        l["sha256"] = hashlib.sha256(arq.read_bytes()).hexdigest()
        grupo = "|".join([l["autor"], l["data"], l["municipio"]])
        duracao, comecos, observacao = conferidas.get(l["id"], (0, None, ""))
        if comecos is not None and abs(duracao - x.size / TAXA) > 1:
            comecos = None                       # é outro arquivo com o mesmo número: passa pela conferência comum
        if comecos is not None:
            l["motivo"] = observacao
            if not comecos:
                l["situacao"] = "fora"
                continue
        for ini, forca, corte in escolher_trechos(x, comecos):
            nome = destino / "trechos" / pasta_de(l["especie"]) / f"{l['gbif']}_{ini // TAXA:04d}s.wav"
            gravar_wav(nome, corte)
            trechos.append({
                "arquivo": str(nome.relative_to(destino)), "especie": l["especie"],
                "gravacao": l["gbif"], "inicio_s": round(ini / TAXA, 1),
                "forca_db": round(forca, 1), "grupo": grupo, "conjunto": "",
                "revisado": revisado.get(str(nome.relative_to(destino)), "sim" if comecos else ""),
            })
        if i % 20 == 0 or i == len(abertas):
            print(f"  [{i}/{len(abertas)}] {len(trechos)} trechos até agora")
            gravar_csv(destino / "gravacoes.csv", CAMPOS, linhas)
            gravar_csv(destino / "trechos.csv", CAMPOS_TRECHO, trechos)

    for l in linhas:                             # do Xeno-canto baixado à mão, fica o nome do arquivo e o endereço da página
        if l["acervo"] == "Xeno-canto" and e_local(l):
            l["arquivo"], l["url_audio"] = Path(l["url_audio"]).name, l["pagina"]

    # que outras espécies cantam junto: as que o Xeno-canto lista e os outros nomes dados ao mesmo áudio
    # (no iNaturalist, um coro vira uma observação para cada espécie). Para elas, a gravação não serve de contraexemplo
    xc, nomes_do_som = do_xeno_canto(), defaultdict(set)
    for l in linhas:
        if l["sha256"] and l["situacao"] in ("ok", "repetido"):
            nomes_do_som[l["sha256"]].add(l["especie"])
    for l in linhas:
        junto = {NOMES.get(e.strip(), e.strip()) for e in xc.get(l["id"], {}).get("ao_fundo", "").split(";")} | nomes_do_som.get(l["sha256"] or "-", set())
        l["ao_fundo"] = "; ".join(sorted(junto - {"", l["especie"]}))

    # áudio repetido em dois acervos conta uma vez só; com dois nomes diferentes, os dois ficam sob suspeita,
    # a não ser aquele cujos trechos foram escolhidos à mão, em onde_canta.csv
    vistos, repetidos = {}, set()
    for l in linhas:
        if l["situacao"] == "ok":
            if l["sha256"] in vistos and l["id"] in a_mao and vistos[l["sha256"]]["especie"] != l["especie"]:
                continue
            if l["sha256"] in vistos:
                outra = vistos[l["sha256"]]
                l["situacao"], l["motivo"] = "repetido", f"igual a {outra['gbif']}"
                if outra["especie"] != l["especie"]:
                    outra["motivo"] = f"o mesmo áudio também aparece como {l['especie']}"
                repetidos.add(l["gbif"])
            else:
                vistos[l["sha256"]] = l
    for t in trechos:
        if t["gravacao"] in repetidos:
            (destino / t["arquivo"]).unlink(missing_ok=True)
    trechos = [t for t in trechos if t["gravacao"] not in repetidos]

    dividir(trechos)
    gravar_csv(destino / "gravacoes.csv", CAMPOS, linhas)
    gravar_csv(destino / "trechos.csv", CAMPOS_TRECHO, trechos)
    gravar_creditos(destino, linhas)
    tabela = gravar_resumo(destino, especies, linhas, trechos)

    cont = Counter(l["situacao"] for l in linhas)
    print("\nPronto.")
    print(f"  gravações na base: {cont['ok']}   falharam: {cont['falhou']}   "
          f"repetidas: {cont['repetido']}   de fora, pela licença ou na conferência: {cont['fora']}")
    print(f"  trechos de 3 s: {len(trechos)}")
    print(f"  espécies sem nenhuma gravação: {sum(t['gravacoes_na_base'] == 0 for t in tabela)}")
    print(f"  abaixo da meta de {META} gravações: {sum(t['faltam_para_a_meta'] > 0 for t in tabela)}")
    print(f"  tudo em: {destino.resolve()}")
    if cont["falhou"]:
        print("  Os que falharam estão em gravacoes.csv com o motivo e o link da página.")


if __name__ == "__main__":
    main()
