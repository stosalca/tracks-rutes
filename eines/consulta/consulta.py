# Descarrega els camins d'OSM (Overpass) i les teselles del heatmap de Strava d'una zona (bbox) per analitzar-les fora de línia.
import json, os, sys, math, urllib.request, urllib.parse, time
pet=json.load(open(sys.argv[1])); out=sys.argv[2]; os.makedirs(out,exist_ok=True)
S,W,N,E=pet['bbox']; log=[]
def get(u,data=None,t=90):
    rq=urllib.request.Request(u,data=data,headers={'User-Agent':'petjada-consulta/1.0'}); return urllib.request.urlopen(rq,timeout=t).read()
q=f'[out:json][timeout:80];(way["highway"]({S},{W},{N},{E});node["natural"~"peak|saddle"]({S},{W},{N},{E});node["amenity"="parking"]({S},{W},{N},{E});way["amenity"="parking"]({S},{W},{N},{E}););out geom tags;'
for srv in ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter']:
    try: open(f'{out}/osm.json','wb').write(get(srv,urllib.parse.urlencode({'data':q}).encode())); log.append('osm ok '+srv); break
    except Exception as e: log.append(f'osm ko {srv}: {e}')
K,P,G=(os.environ.get(x,'') for x in ('STRAVA_KEY_PAIR_ID','STRAVA_POLICY','STRAVA_SIGNATURE'))
def tiles(z):
    n=2**z; f=lambda la,lo:((lo+180)/360*n,(1-math.log(math.tan(math.radians(la))+1/math.cos(math.radians(la)))/math.pi)/2*n)
    x0,y0=f(N,W); x1,y1=f(S,E); return [(z,x,y) for x in range(int(x0),int(x1)+1) for y in range(int(y0),int(y1)+1)]
os.makedirs(f'{out}/strava',exist_ok=True)
for z in pet.get('zooms',[12,15]):
    for (z,x,y) in tiles(z):
        us=[]
        if K and P and G: us.append(f'https://heatmap-external-a.strava.com/tiles-auth/all/hot/{z}/{x}/{y}.png?px=256&Key-Pair-Id={K}&Policy={P}&Signature={G}')
        us.append(f'https://heatmap-external-a.strava.com/tiles/all/hot/{z}/{x}/{y}.png?px=256')
        for u in us:
            try: b=get(u,t=30); open(f'{out}/strava/{z}_{x}_{y}.png','wb').write(b); log.append(f'strava {z}/{x}/{y} ok {"auth" if "auth" in u else "pub"} {len(b)}'); break
            except Exception as e: log.append(f'strava {z}/{x}/{y} ko: {e}')
for k,u in enumerate(pet.get('urls',[])):
    try:
        rq=urllib.request.Request(u,headers={'User-Agent':'petjada-consulta/1.0','Origin':'https://stosalca.github.io'}); r=urllib.request.urlopen(rq,timeout=60); b=r.read()
        open(f'{out}/url{k}.bin','wb').write(b); open(f'{out}/url{k}.headers.txt','w').write(u+'\n'+str(r.status)+'\n'+str(r.headers)); log.append(f'url{k} ok {len(b)} {r.headers.get("Content-Type")} ACAO={r.headers.get("Access-Control-Allow-Origin")}')
    except Exception as e: log.append(f'url{k} ko {e}')
json.dump(pet,open(f'{out}/peticio.json','w')); open(f'{out}/log.txt','w').write('\n'.join(log)+'\n'); print('\n'.join(log))
