# objetos e cenas do dia a dia, para o app não chamar uma caneca de sapo: do Caltech-101 e do COCO
from pathlib import Path; import os; RAIZ=Path(__file__).resolve().parents[2]; TRAB=Path(os.environ.get("FOTOS",RAIZ/"dados/fotos")); TRAB.mkdir(parents=True,exist_ok=True); os.chdir(TRAB)      # as fotos e os arquivos do caminho ficam em dados/fotos
import json,hashlib,random,requests,zipfile,cv2,numpy as np; os.makedirs('objetos',exist_ok=True)
random.seed(5); O=open('objetos.jsonl','w'); n=0
for z,cota in (('caltech101.zip',900),('coco128.zip',128)):
    if not os.path.exists(z): open(z,'wb').write(requests.get('https://github.com/ultralytics/assets/releases/download/v0.0.0/'+z,timeout=300).content)
    Z=zipfile.ZipFile(z); N=[x for x in Z.namelist() if x.lower().endswith(('.jpg','.jpeg','.png'))]; random.shuffle(N); print(z,len(N))
    for x in N[:cota]:
        im=cv2.imdecode(np.frombuffer(Z.read(x),'u1'),cv2.IMREAD_COLOR)
        if im is None or min(im.shape[:2])<80: continue
        h=hashlib.md5((z+x).encode()).hexdigest(); cv2.imwrite(f'objetos/{h}.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,90]); O.write(json.dumps(dict(grupo='objeto',arq=h,nome=x,pessoa=x))+'\n'); n+=1
print('objetos',n)
