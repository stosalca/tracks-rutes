// Petjada · ❄️ Neu i alta muntanya: butlletí d'allaus (EAWS), condicions de neu per punts (Open-Meteo),
// pendents del recorregut i per sobre (model del terreny), mètode de reducció de Munter, neu humida,
// ritme amb neu, material d'hivern i capa de pendents al mapa.
// Eina d'ajuda: no substitueix el butlletí oficial ni l'observació sobre el terreny.
"use strict";
(function(){
const T=s=>(window.t?window.t(s):s), Tf=(s,...a)=>{ let i=0; return T(s).replace(/\{\}/g,()=>{ const v=a[i++]; return v==null?'':v; }); };
const el=id=>document.getElementById(id);
const LC=window.LOC||'ca-ES';
const K_MODE='petjada-neu-mode-'+RUTA.id, K_MAN='petjada-neu-manual-'+RUTA.id, K_GRUP='petjada-neu-grup-'+RUTA.id, K_MET='petjada-neu-met-'+RUTA.id, K_BUL='petjada-neu-bul-'+RUTA.id;
const llegeix=(k,d)=>{ try{ const v=JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch(e){ return d; } };
const escriu=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
const rad=x=>x*Math.PI/180, deg=x=>x*180/Math.PI;
const SECT=['N','NE','E','SE','S','SW','W','NW'], SECT_CA={N:'N',NE:'NE',E:'E',SE:'SE',S:'S',SW:'SO',W:'O',NW:'NO'};
const sectorDe=a=>SECT[Math.round(((a%360)+360)%360/45)%8];
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const hm=t=>new Date(t).toLocaleTimeString(LC,{hour:'2-digit',minute:'2-digit'});
const kmT=m=>(m/1000).toFixed(2).replace('.',',');

// ---------- dades bàsiques de la ruta ----------
const dataDia=d=>(typeof DATA_DIA!=='undefined'&&DATA_DIA[d])||ymd(new Date());
function zMaxRuta(){ let z=0; for(const d of DIES){ const RR=rDia(d); for(let i=0;i<RR.n;i++) z=Math.max(z,RR.p[i][2]||0); } return z; }
function mode(){ return llegeix(K_MODE,'auto'); }
// mode hivern: automàtic si la ruta passa per sobre de 1.500 m entre novembre i maig, o si hi ha neu als punts
function actiu(){ const m=mode(); if(m==='si') return true; if(m==='no') return false;
  const mes=+dataDia(DIES[0]).slice(5,7), z=zMaxRuta(), met=llegeix(K_MET,null);
  const neuPunts=met&&met.pts&&Object.values(met.pts).some(p=>(p.h.snow_depth||[]).some(v=>v>0.05));
  return (z>=1500&&(mes>=11||mes<=5))||!!neuPunts; }

// ---------- 1. Butlletí d'allaus (EAWS: avalanches.org) ----------
const PREF={cat:['ES-CT','ES-CT-L','AD','ES','FR'],es:['ES','ES-CT-L','ES-CT','AD','FR'],ad:['AD','ES-CT','ES-CT-L','FR'],fr:['FR','AD','ES-CT-L','ES-CT','CH','IT-23','IT-21'],
  ch:['CH','IT-23','IT-21','FR','AT-08','IT-32-BZ'],it:['IT-23','IT-21','IT-25','IT-32-BZ','IT-32-TN','IT-34','IT-36','IT-57','IT-52','CH','FR','AT-07','SI'],
  at:['AT-07','AT-02','AT-03','AT-04','AT-05','AT-06','AT-08','IT-32-BZ','DE-BY'],de:['DE-BY','AT-07','AT-08'],si:['SI','IT-36','AT-02'],no:['NO'],mon:[]};
const OFICIAL=[ // on llegir el butlletí oficial (enllaços sempre visibles)
  {p:/^ES-CT-L/,n:'Conselh Generau d\'Aran · Lauegi',u:'https://lauegi.conselharan.org/'},
  {p:/^ES-CT/,n:'ICGC · Butlletí de perill d\'allaus del Pirineu de Catalunya',u:'https://bpa.icgc.cat/'},
  {p:/^AD/,n:'Andorra · Butlletí de perill d\'allaus',u:'https://www.meteo.ad/'},
  {p:/^ES/,n:'AEMET · Predicció de perill d\'allaus (Pirineu navarrès i aragonès)',u:'https://www.aemet.es/es/eltiempo/prediccion/montana/aludes'},
  {p:/^FR/,n:'Météo-France · Bulletin d\'estimation du risque d\'avalanche',u:'https://meteofrance.com/meteo-montagne'},
  {p:/^CH/,n:'SLF · White Risk / Lawinenbulletin',u:'https://whiterisk.ch/'},
  {p:/^(AT-07|IT-32)/,n:'Euregio Tirol · Alto Adige · Trentino',u:'https://avalanche.report/'},
  {p:/^IT/,n:'AINEVA · Bollettini valanghe',u:'https://bollettini.aineva.it/'},
  {p:/^AT/,n:'Lawinenwarndienste Österreich',u:'https://lawinen.report/'},
  {p:/./,n:'EAWS · Mapa europeu de perill d\'allaus',u:'https://www.avalanches.org/'}];
const NIVELL={low:1,moderate:2,considerable:3,high:4,very_high:5,no_snow:0,no_rating:-1};
const NOM_NIV=['Sense neu','1 · Feble','2 · Moderat','3 · Marcat','4 · Fort','5 · Molt fort'];
const COL_NIV=['#ddd','#ccff66','#ffff00','#ff9900','#ff0000','#a00'];
const PROB={new_snow:'Neu nova',wind_slab:'Neu ventada (plaques de vent)',persistent_weak_layers:'Capes febles persistents',wet_snow:'Neu humida',gliding_snow:'Lliscament basal',cornices:'Cornises',favourable_situation:'Situació favorable',no_distinct_avalanche_problem:'Sense problema definit'};

async function jsonCache(url,ms,maxAge){ const key='https://petjada.local/eaws/'+encodeURIComponent(url);
  try{ const c=await caches.open('petjada-rutes-mapes-v1'); const h=await c.match(key);
    if(h){ const j=await h.json(); if(!maxAge||Date.now()-(j._ts||0)<maxAge) return j.d; }
    const r=await fetchT(url,ms); if(!r.ok) return null; const d=await r.json(); await c.put(key,new Response(JSON.stringify({_ts:Date.now(),d}))); return d;
  }catch(e){ try{ const r=await fetchT(url,ms); return r.ok?await r.json():null; }catch(x){ return null; } } }
function dinsAnell(lat,lon,r){ let ok=false; for(let i=0,j=r.length-1;i<r.length;j=i++){ const [xi,yi]=r[i],[xj,yj]=r[j]; if(((yi>lat)!==(yj>lat))&&(lon<(xj-xi)*(lat-yi)/(yj-yi)+xi)) ok=!ok; } return ok; }
function dinsPol(lat,lon,poly){ return dinsAnell(lat,lon,poly[0])&&!poly.slice(1).some(h=>dinsAnell(lat,lon,h)); }
function dinsGeom(lat,lon,g){ if(!g) return false; const P=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]; return P.some(p=>dinsPol(lat,lon,p)); }
async function regioEAWS(){ const desat=llegeix(K_BUL,null); if(desat&&desat.reg&&desat.v===1) return desat.reg;
  const P=paisRuta(), pref=PREF[P.id]||[]; const mostres=[]; for(const d of DIES){ const RR=rDia(d); let im=0; for(let i=0;i<RR.n;i++) if(RR.p[i][2]>RR.p[im][2]) im=i; mostres.push(RR.p[im],RR.p[0]); }
  for(const pf of pref){ const g=await jsonCache(`https://regions.avalanches.org/micro-regions/${pf}_micro-regions.geojson.json`,30000,30*864e5); if(!g||!g.features) continue;
    for(const q of mostres){ const f=g.features.find(f=>dinsGeom(q[0],q[1],f.geometry)); if(f){ const reg={id:f.properties.id,pf}; escriu(K_BUL,{v:1,reg}); return reg; } } }
  return null; }
function bulletiPer(json,id){ const b=(json&&json.bulletins)||[]; return b.find(x=>(x.regions||[]).some(r=>r.regionID===id))||null; }
async function carregaButlleti(){ const reg=await regioEAWS(); if(!reg) return {reg:null};
  const avui=new Date(), dm=new Date(Date.now()+864e5), dSort=dataDia(dia), dates=[];
  if(dSort<=ymd(dm)) dates.push(dSort); dates.push(ymd(avui), ymd(new Date(Date.now()-864e5)));
  for(const d of [...new Set(dates)]){ const j=await jsonCache(`https://static.avalanche.report/eaws_bulletins/${d}/${d}-${reg.pf}.json`,20000,3*3600e3); const b=bulletiPer(j,reg.id);
    if(b) return {reg,b,data:d}; }
  for(const d of [ymd(avui),ymd(new Date(Date.now()-864e5))]){ const j=await jsonCache(`https://static.avalanche.report/eaws_bulletins/${d}/${d}.ratings.json`,20000,3*3600e3);
    const m=j&&j.maxDangerRatings; if(m){ const ks=Object.keys(m).filter(k=>k===reg.id||k.startsWith(reg.id+':')); if(ks.length) return {reg,max:Math.max(...ks.map(k=>m[k])),data:d}; } }
  return {reg}; }
// valors de perill: nivell segons l'altitud; per sobre/sota del límit (en metres o «treeline» ≈ 2.000 m al Pirineu, 2.200 als Alps)
const cotaVal=v=>v==null?null:v==='treeline'?(['cat','es','ad'].includes(paisRuta().id)?2000:2200):+v;
function nivellA(BUL,z){ const man=llegeix(K_MAN,null); if(man&&man.niv!=null&&man.on) return +man.niv;
  if(BUL&&BUL.b){ let n=-1; (BUL.b.dangerRatings||[]).forEach(r=>{ const lo=cotaVal(r.elevation&&r.elevation.lowerBound), up=cotaVal(r.elevation&&r.elevation.upperBound);
      if((lo==null||z>=lo)&&(up==null||z<up)) n=Math.max(n,NIVELL[r.mainValue]??-1); }); return n; }
  if(BUL&&BUL.max!=null) return BUL.max; return null; }
function problemes(BUL){ const man=llegeix(K_MAN,null); if(man&&man.on&&man.asp&&man.asp.length) return [{t:man.tipus||'wind_slab',asp:man.asp,lo:man.lo!==''&&man.lo!=null?+man.lo:null,up:null,man:true}];
  if(!BUL||!BUL.b) return []; return (BUL.b.avalancheProblems||[]).map(p=>({t:p.problemType,asp:(p.aspects||[]).map(a=>a.toUpperCase()),lo:cotaVal(p.elevation&&p.elevation.lowerBound),up:cotaVal(p.elevation&&p.elevation.upperBound),per:p.validTimePeriod})); }

// ---------- 2. Condicions de neu als punts (Open-Meteo) ----------
async function carregaMet(){ if(!navigator.onLine) return false;
  const P=[]; for(const d of DIES){ const RR=rDia(d); RR.wp.forEach(w=>{ const q=RR.p[w.i]; P.push({id:d+':'+w.k,d,k:w.k,lat:+q[0].toFixed(4),lon:+q[1].toFixed(4),e:Math.round(q[2])}); }); }
  const v='temperature_2m,snowfall,snow_depth,freezing_level_height,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation';
  const u='https://api.open-meteo.com/v1/forecast?latitude='+P.map(p=>p.lat).join(',')+'&longitude='+P.map(p=>p.lon).join(',')+'&elevation='+P.map(p=>p.e).join(',')+'&hourly='+v+'&past_days=3&forecast_days=10&timezone=auto&wind_speed_unit=kmh';
  try{ const r=await fetchT(u,25000); if(!r.ok) return false; const j=await r.json(); const a=Array.isArray(j)?j:[j]; const pts={};
    P.forEach((p,i)=>{ if(a[i]) pts[p.id]={...p,h:a[i].hourly}; }); escriu(K_MET,{ts:Date.now(),pts}); return true; }catch(e){ return false; } }
function hIdx(h,t){ const d=new Date(t+30*60e3); const k=ymd(d)+'T'+String(d.getHours()).padStart(2,'0')+':00'; return h.time.indexOf(k); }
function condPunt(MET,d,k,t){ const p=MET&&MET.pts[d+':'+k]; if(!p) return null; const h=p.h, i=hIdx(h,t); if(i<0) return null;
  const sum=(n,a,b)=>{ let s=0; for(let j=Math.max(0,a);j<=b;j++) s+=h[n][j]||0; return s; };
  let vMax=0,vDir=null; for(let j=Math.max(0,i-48);j<=i;j++){ const ws=h.wind_speed_10m[j]||0; if(ws>vMax){ vMax=ws; vDir=h.wind_direction_10m[j]; } }
  let humida=null; for(let j=i-12;j<=i+12;j++){ if(j<0||j>=h.time.length) continue; if((h.temperature_2m[j]??-9)>0.5&&h.time[j].slice(0,10)===h.time[i].slice(0,10)){ humida=h.time[j].slice(11,16); break; } }
  return {e:p.e,t:h.temperature_2m[i],gruix:Math.round((h.snow_depth[i]||0)*100),n24:Math.round(sum('snowfall',i-24,i)),n72:Math.round(sum('snowfall',i-72,i)),
    iso:h.freezing_level_height[i],ws:h.wind_speed_10m[i],wd:h.wind_direction_10m[i],vMax:Math.round(vMax),vDir,humida}; }
// la neu que el vent arrossega es diposita a sotavent: a l'altra banda d'on ve el vent
const sotavent=dir=>dir==null?[]:[0,-45,45].map(o=>sectorDe(dir+180+o));

// ---------- 3. Pendents del recorregut i per sobre (model del terreny) ----------
function pendentGraus(lat,lon,h){ h=h||20; const dl=h/110540, dn=h/(111320*Math.cos(rad(lat))), A=window.altDEM;
  const zx=(A(lat,lon+dn)-A(lat,lon-dn))/(2*h), zy=(A(lat+dl,lon)-A(lat-dl,lon))/(2*h); if(isNaN(zx)||isNaN(zy)) return null;
  return {g:deg(Math.atan(Math.hypot(zx,zy))),asp:(deg(Math.atan2(-zx,-zy))+360)%360}; }
async function analitzaPendents(d,log){ const RR=rDia(d); let S=90,N=-90,W=180,E=-180; for(let i=0;i<RR.n;i++){ const [a,o]=RR.p[i]; S=Math.min(S,a); N=Math.max(N,a); W=Math.min(W,o); E=Math.max(E,o); }
  const m=0.004; await window.carregaDEM(S-m,W-m,N+m,E+m,log);
  const mostres=[]; let seg=0, j=0; const tot=RR.cd[RR.n-1];
  for(let dd=0; dd<=tot; dd+=20){ while(j<RR.n-1&&RR.cd[j+1]<dd) j++; const q=RR.p[j], z=window.altDEM(q[0],q[1]); const p=pendentGraus(q[0],q[1]); if(!p) continue;
    // per sobre: el pendent més fort dels vessants que hi ha just per damunt (a 40–120 m), d'on podria baixar una allau
    let sob=0, sobAsp=null; for(let k=0;k<8;k++){ const az=k*45; for(const r of [40,80,120]){ const la=q[0]+r*Math.cos(rad(az))/110540, lo=q[1]+r*Math.sin(rad(az))/(111320*Math.cos(rad(q[0])));
        const zz=window.altDEM(la,lo); if(!(zz>z+r*0.4)) continue; const pp=pendentGraus(la,lo); if(pp&&pp.g>sob){ sob=pp.g; sobAsp=pp.asp; } } }
    mostres.push({d:dd,i:j,lat:q[0],lon:q[1],z:q[2]||z,g:p.g,asp:p.asp,sob,sobAsp}); }
  // trams seguits en terreny d'allaus (≥ 30° al camí o per sobre)
  const trams=[]; let cur=null;
  mostres.forEach(s=>{ const fort=s.g>=30||s.sob>=30; if(fort){ if(cur&&s.d-cur.d1<=60){ cur.d1=s.d; cur.m.push(s); } else { cur={d0:s.d,d1:s.d,m:[s]}; trams.push(cur); } } });
  return trams.filter(tr=>tr.m.length>=2||Math.max(...tr.m.map(s=>Math.max(s.g,s.sob)))>=33).map(tr=>{
    const gMax=Math.max(...tr.m.map(s=>s.g)), sMax=Math.max(...tr.m.map(s=>s.sob)), pes=tr.m.map(s=>Math.max(s.g,s.sob));
    let sx=0,cx=0; tr.m.forEach((s,k)=>{ const a=s.g>=s.sob?s.asp:(s.sobAsp??s.asp); sx+=Math.sin(rad(a))*pes[k]; cx+=Math.cos(rad(a))*pes[k]; });
    const asp=(deg(Math.atan2(sx,cx))+360)%360, zs=tr.m.map(s=>s.z);
    let wk=RR.wp[0]; RR.wp.forEach(w=>{ if(RR.cd[w.i]<=tr.d0) wk=w; });
    return {d0:tr.d0,d1:tr.d1,gMax:Math.round(gMax),sMax:Math.round(sMax),max:Math.round(Math.max(gMax,sMax)),asp,sec:sectorDe(asp),zMin:Math.round(Math.min(...zs)),zMax:Math.round(Math.max(...zs)),wk:wk.k,mig:tr.m[Math.floor(tr.m.length/2)]}; }); }
// hora prevista de pas a una distància (interpolada entre les hores de pas dels punts)
function horaA(d,dist){ const RR=rDia(d), rows=horesPas(d).rows; for(let k=0;k<rows.length-1;k++){ const a=RR.cd[rows[k].w.i], b=RR.cd[rows[k+1].w.i];
    if(dist>=a&&dist<=b){ const f=b>a?(dist-a)/(b-a):0; return rows[k].t+(rows[k+1].t-rows[k].t)*f; } } return rows.length?rows[rows.length-1].t:null; }

// ---------- 4. Mètode de reducció (Munter): risc residual orientatiu d'un tram ----------
function munter(niv,tr,crit,grup){ if(niv==null||niv<1) return null;
  if(niv>=5) return {res:Infinity,txt:T('Perill 5: no s\'entra en terreny d\'allaus.'),f:[]};
  const pot=[0,2,4,8,16][niv], f=[];
  const g=tr.max; const f1=g>=40?1:g>=35?2:g>=30?3:4; f.push([f1,f1===1?T('pendent de 40° o més: sense reducció'):Tf('pendent més fort {}°',g)]);
  const nord=['NW','N','NE'].includes(tr.sec), meitatN=['W','NW','N','NE','E'].includes(tr.sec);
  let f2=1, t2=T('orientació crítica o nord: sense reducció');
  if(crit&&crit.includes(tr.sec)){ f2=1; t2=T('orientació crítica segons el butlletí: sense reducció'); }
  else if(crit&&crit.length){ f2=4; t2=T('fora de les orientacions crítiques del butlletí'); } else if(!meitatN){ f2=3; t2=T('fora de la meitat nord'); } else if(!nord){ f2=2; t2=T('fora del sector nord'); }
  f.push([f2,t2]);
  const n=grup.n, f3=n<=4&&grup.dist?3:n<=4?2:grup.dist?2:1; f.push([f3,f3===1?T('grup gran sense distàncies: sense reducció'):n<=4?(grup.dist?T('grup petit amb distàncies'):T('grup petit')):T('grup gran amb distàncies de seguretat')]);
  const res=pot/(f1*f2*f3); let lim='';
  if(niv>=3&&g>=40) lim=T('Amb perill 3 o més, evitar pendents de 40° o més.'); if(niv>=4&&g>=35) lim=T('Amb perill 4, evitar pendents de 35° o més.');
  return {pot,res,f,lim}; }

// ---------- capa de pendents per al mapa ----------
const PCACHE=new Map();
window.pendTile=async function(z,x,y){ const key=z+'/'+x+'/'+y; if(PCACHE.has(key)) return PCACHE.get(key);
  const pr=(async()=>{ const zz=Math.min(z,15); try{
      const r=await fetchT(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${zz}/${x}/${y}.png`,20000); if(!r.ok) return null;
      const bm=await createImageBitmap(await r.blob()); const cv=document.createElement('canvas'); cv.width=cv.height=256; const g=cv.getContext('2d',{willReadFrequently:true}); g.drawImage(bm,0,0);
      const d=g.getImageData(0,0,256,256), px=d.data, A=new Float32Array(65536); for(let k=0;k<65536;k++) A[k]=px[k*4]*256+px[k*4+1]+px[k*4+2]/256-32768;
      const lat=deg(Math.atan(Math.sinh(Math.PI*(1-2*(y+0.5)/2**zz)))), mpp=40075016.686*Math.cos(rad(lat))/(256*2**zz);
      const at=(i,j)=>A[Math.min(255,Math.max(0,j))*256+Math.min(255,Math.max(0,i))], out=g.createImageData(256,256), o=out.data;
      for(let j=0;j<256;j++) for(let i=0;i<256;i++){ // Horn 3x3
        const dzdx=((at(i+1,j-1)+2*at(i+1,j)+at(i+1,j+1))-(at(i-1,j-1)+2*at(i-1,j)+at(i-1,j+1)))/(8*mpp), dzdy=((at(i-1,j+1)+2*at(i,j+1)+at(i+1,j+1))-(at(i-1,j-1)+2*at(i,j-1)+at(i+1,j-1)))/(8*mpp);
        const s=deg(Math.atan(Math.hypot(dzdx,dzdy))), k=(j*256+i)*4;
        const c=s>=45?[150,60,200]:s>=40?[230,30,30]:s>=35?[255,140,0]:s>=30?[255,225,0]:null; if(c){ o[k]=c[0]; o[k+1]=c[1]; o[k+2]=c[2]; o[k+3]=120; } }
      g.putImageData(out,0,0); const b=await new Promise(res=>cv.toBlob(res,'image/png')); return b?URL.createObjectURL(b):null;
    }catch(e){ return null; } })();
  PCACHE.set(key,pr); return pr; };

// ---------- pantalla ----------
const ROSA=(asp,acc)=>{ const s=(asp||[]).map(a=>a.toUpperCase()); const cx=34,cy=34,r=30;
  return `<svg viewBox="0 0 68 68" width="68" height="68" aria-label="${s.join(', ')}">`+SECT.map((n,i)=>{ const a0=rad(i*45-22.5-90), a1=rad(i*45+22.5-90);
    return `<path d="M${cx} ${cy}L${cx+r*Math.cos(a0)} ${cy+r*Math.sin(a0)}A${r} ${r} 0 0 1 ${cx+r*Math.cos(a1)} ${cy+r*Math.sin(a1)}Z" fill="${s.includes(n)?(acc||'#1f2a2e'):'#fff'}" stroke="#999" stroke-width=".8"/>`; }).join('')+
    `<text x="${cx}" y="10" text-anchor="middle" font-size="9" font-weight="700" fill="${s.includes('N')?'#fff':'#333'}">N</text></svg>`; };
const xip=(n,txt)=>`<span style="display:inline-block;padding:3px 9px;border-radius:12px;background:${COL_NIV[n]||'#eee'};color:${n>=4?'#fff':'#111'};font-weight:800;border:1px solid #0002">${txt}</span>`;
let BUL=null, TRAMS={}, MET=llegeix(K_MET,null), OCUPAT=false;

function htmlButlleti(){ const man=llegeix(K_MAN,{on:false,niv:2,asp:[],tipus:'wind_slab',lo:''});
  let h=''; const reg=BUL&&BUL.reg, of=[...(reg?[OFICIAL.find(o=>o.p.test(reg.id))]:[]),OFICIAL[OFICIAL.length-1]].filter((o,i,a)=>o&&a.indexOf(o)===i);
  if(!BUL) h+=`<p class="nota">${T('Buscant el butlletí d\'allaus de la zona…')}</p>`;
  else if(!reg) h+=`<p class="nota">${T('Aquesta ruta no és dins de cap zona amb butlletí d\'allaus europeu (EAWS), o no s\'ha pogut consultar. Mira el butlletí oficial del país.')}</p>`;
  else if(BUL.b){ const b=BUL.b, rs=b.dangerRatings||[], pub=b.publicationTime?new Date(b.publicationTime).toLocaleString(LC,{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
    const nivs=rs.map(r=>{ const n=NIVELL[r.mainValue]??-1, lo=r.elevation&&r.elevation.lowerBound, up=r.elevation&&r.elevation.upperBound;
      const cota=lo?Tf('per sobre de {}',lo==='treeline'?T('el límit del bosc'):lo+' m'):up?Tf('per sota de {}',up==='treeline'?T('el límit del bosc'):up+' m'):'';
      return `<div style="margin:4px 0">${xip(Math.max(0,n),T(NOM_NIV[Math.max(0,n)]||r.mainValue))} ${cota?`<span class="nota">${esc(cota)}</span>`:''}${r.validTimePeriod&&r.validTimePeriod!=='all_day'?` <span class="nota">(${esc(r.validTimePeriod==='earlier'?T('matí'):T('tarda'))})</span>`:''}</div>`; }).join('');
    const pr=(b.avalancheProblems||[]).map(p=>{ const lo=p.elevation&&p.elevation.lowerBound, up=p.elevation&&p.elevation.upperBound;
      return `<div style="display:flex;gap:10px;align-items:center;margin:6px 0">${ROSA(p.aspects,'#c0392b')}<div><b>${esc(T(PROB[p.problemType]||p.problemType))}</b><br><span class="nota">${lo?esc(Tf('per sobre de {}',lo==='treeline'?T('el límit del bosc'):lo+' m')):''}${up?esc(Tf('per sota de {}',up==='treeline'?T('el límit del bosc'):up+' m')):''}${!lo&&!up?esc(T('totes les altituds')):''} · ${esc((p.aspects||[]).map(a=>SECT_CA[a.toUpperCase()]||a).join(' '))}</span></div></div>`; }).join('');
    const txt=[b.highlights,b.avalancheActivity&&b.avalancheActivity.highlights,b.avalancheActivity&&b.avalancheActivity.comment,b.snowpackStructure&&b.snowpackStructure.comment,b.travelAdvisory&&b.travelAdvisory.comment].filter(Boolean);
    h+=`<p style="margin:0 0 6px"><b>${esc(reg.id)}</b> · ${esc(b.source&&b.source.provider&&b.source.provider.name||'EAWS')}${pub?` · ${esc(Tf('publicat {}',pub))}`:''}</p>${nivs}${pr?`<p class="nota" style="margin:8px 0 0">${T('Problemes d\'allaus (orientacions en vermell)')}</p>${pr}`:''}`+
      (txt.length?`<details style="margin-top:6px"><summary class="nota">${T('Text del butlletí (en l\'idioma del servei)')}</summary>${txt.map(x=>`<p class="nota" data-noi18n>${esc(String(x).replace(/<[^>]+>/g,' '))}</p>`).join('')}</details>`:'')+
      (BUL.data!==dataDia(dia)?`<p class="nota">${esc(Tf('Butlletí del {}: el de la data de la sortida surt la vigília. Torna-hi el dia abans.',BUL.data))}</p>`:'');
  } else if(BUL.max!=null){ h+=`<p><b>${esc(reg.id)}</b> · ${T('grau màxim del dia')}: ${xip(BUL.max,T(NOM_NIV[BUL.max]||'?'))}</p><p class="nota">${T('Només tenim el grau màxim; per als detalls (orientacions, altituds, problemes) obre el butlletí oficial.')}</p>`; }
  else h+=`<p class="nota">${Tf('Zona {}: avui no hi ha butlletí publicat (o encara no es pot consultar).',esc(reg.id))}</p>`;
  h+=`<p class="nota" style="margin-top:8px">${T('Butlletí oficial')}: ${of.slice(0,2).map(o=>`<a href="${o.u}" target="_blank" rel="noopener">${esc(o.n)}</a>`).join(' · ')}</p>`;
  // entrada manual (el guia la pot fer servir sempre: la seva lectura del butlletí o de l'observació)
  h+=`<details ${man.on?'open':''} style="margin-top:6px"><summary><b>${T('Fer servir la meva valoració')}</b> <span class="nota">${T('si no hi ha dades o vols ajustar-les')}</span></summary>
    <label style="display:block;margin:6px 0"><input type="checkbox" id="nu-man-on" ${man.on?'checked':''}> ${T('Fer servir aquests valors en lloc dels del butlletí')}</label>
    <label class="camp">${T('Grau de perill')} <select id="nu-man-niv">${[1,2,3,4,5].map(n=>`<option value="${n}" ${+man.niv===n?'selected':''}>${T(NOM_NIV[n])}</option>`).join('')}</select></label>
    <label class="camp">${T('Problema principal')} <select id="nu-man-t">${Object.keys(PROB).filter(k=>!['favourable_situation','no_distinct_avalanche_problem'].includes(k)).map(k=>`<option value="${k}" ${man.tipus===k?'selected':''}>${T(PROB[k])}</option>`).join('')}</select></label>
    <p class="nota" style="margin:6px 0 2px">${T('Orientacions crítiques')}</p><div>${SECT.map(s=>`<label style="display:inline-block;margin:2px 6px 2px 0"><input type="checkbox" class="nu-asp" value="${s}" ${(man.asp||[]).includes(s)?'checked':''}> ${SECT_CA[s]}</label>`).join('')}</div>
    <label class="camp">${T('A partir de (m d\'altitud, buit = totes)')} <input id="nu-man-lo" type="number" step="50" value="${esc(man.lo??'')}"></label></details>`;
  return h; }

function htmlPunts(){ MET=llegeix(K_MET,null); if(!MET) return `<p class="nota">${T('Encara no hi ha dades de neu per punts: cal cobertura.')}</p>`;
  let h=''; const AV={neu:[],vent:new Map()};
  for(const d of DIES){ const RR=rDia(d), rows=horesPas(d).rows; const fil=rows.map(r=>{ const c=condPunt(MET,d,r.w.k,r.t); if(!c) return `<tr><td>${esc(r.w.k)}</td><td colspan="6" class="nota">${T('fora de l\'abast de la previsió')}</td></tr>`;
      const iso=c.iso!=null?Math.round(c.iso/50)*50:null, gel=iso!=null&&iso<r.alt;
      if(c.n72>=20) AV.neu.push([r.w.k,c.n72]);
      if(c.vMax>=30&&(c.n72>=5||c.gruix>=10)){ const sv=sotavent(c.vDir).map(s=>SECT_CA[s]).join(' '), ka=SECT_CA[sectorDe(c.vDir)]+'|'+sv; if(!AV.vent.has(ka)) AV.vent.set(ka,{pts:[],v:0,de:SECT_CA[sectorDe(c.vDir)],sv}); const o=AV.vent.get(ka); o.pts.push(r.w.k); o.v=Math.max(o.v,c.vMax); }
      return `<tr><td><b>${esc(r.w.k)}</b><br><span class="nota">${Math.round(r.alt)} m · ${hm(r.t)}</span></td><td>${c.gruix} cm</td><td>${c.n24} / ${c.n72} cm</td><td${gel?' style="color:#1f5fa8;font-weight:700"':''}>${iso!=null?iso.toLocaleString(LC)+' m':'–'}</td><td>${c.t!=null?Math.round(c.t)+' °C':'–'}</td><td>${c.vMax} km/h${c.vDir!=null?' '+SECT_CA[sectorDe(c.vDir)]:''}</td><td>${c.humida&&c.t>0?`<span style="color:#c0392b">${esc(Tf('des de les {}',c.humida))}</span>`:'–'}</td></tr>`; }).join('');
    h+=`${DIES.length>1?`<p style="margin:8px 0 2px"><b>${esc(T('Dia'))} ${DIES.indexOf(d)+1}</b></p>`:''}<div style="overflow-x:auto"><table class="t"><thead><tr><th>${T('Punt')}</th><th>${T('Gruix')}</th><th>${T('Neu nova 24 / 72 h')}</th><th>${T('Isoterma 0 °C')}</th><th>${T('Temp.')}</th><th>${T('Vent màx. 48 h')}</th><th>${T('Neu humida')}</th></tr></thead><tbody>${fil}</tbody></table></div>`; }
  const nP=DIES.reduce((a,d)=>a+rDia(d).wp.length,0), quins=L=>L.length>=nP?T('a tots els punts'):L.join(', ');
  const alerta=[...(AV.neu.length?[Tf('Neu nova en 72 h: fins a {} cm ({})',Math.max(...AV.neu.map(x=>x[1])),quins(AV.neu.map(x=>x[0])))]:[]),
    ...[...AV.vent.values()].map(o=>Tf('Vent fort del {} (fins a {} km/h) amb neu disponible: plaques a sotavent, orientacions {} ({})',o.de,o.v,o.sv,quins(o.pts)))];
  return (alerta.length?`<ul>${alerta.map(a=>`<li><b>${esc(a)}</b></li>`).join('')}</ul>`:'')+h+
    `<p class="nota">${Tf('Model Open-Meteo a l\'altitud de cada punt i a l\'hora de pas prevista (consultat el {}). L\'isoterma en blau vol dir que el punt és per sobre: neu dura o glaç a primera hora. «Neu humida»: hora en què la temperatura passa de 0 °C aquell dia.',new Date(MET.ts).toLocaleString(LC,{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}))}</p>`; }

function htmlTrams(d){ const tr=TRAMS[d]; if(tr===undefined) return `<p class="nota">${T('Analitzant els pendents amb el model del terreny…')}</p>`; if(tr===null) return `<p class="nota">${T('No s\'ha pogut descarregar el model del terreny (cal cobertura).')}</p>`;
  if(!tr.length) return `<p>✅ ${T('Cap tram del recorregut passa per pendents de 30° o més, ni en té just per sobre.')}</p><p class="nota">${T('Comprova-ho igualment al mapa amb la capa de pendents: el model del terreny no veu les canals estretes ni les cornises.')}</p>`;
  const grup=llegeix(K_GRUP,{n:Math.max(2,((RUTA.fitxa&&+RUTA.fitxa.persones)||6)+1),dist:true}), crit=[...new Set(problemes(BUL).flatMap(p=>p.asp))];
  const files=tr.map((s,i)=>{ const niv=nivellA(BUL,s.zMax), probs=problemes(BUL).filter(p=>p.asp.includes(s.sec)&&(p.lo==null||s.zMax>=p.lo)&&(p.up==null||s.zMin<p.up));
    const mu=munter(niv,s,crit,grup), t=horaA(d,s.d0), cls=s.max>=35?['#7d1f1f',T('Complex')]:['#b36b00',T('Exigent')];
    const ok=mu?mu.res<=1&&!mu.lim:null, c=condPunt(MET,d,s.wk,t), solell=['E','SE','S','SW','W'].includes(s.sec);
    const hum=c&&c.humida&&solell?Tf('Vessant assolellat: la neu s\'humiteja a partir de les {} (temperatura > 0 °C). Passeu-hi abans.',c.humida):'';
    return `<div class="caixa" style="border-left:5px solid ${probs.length?'#c0392b':cls[0]};margin:8px 0">
      <div style="display:flex;gap:10px;align-items:flex-start">${ROSA([s.sec],probs.length?'#c0392b':'#555')}<div style="flex:1">
      <b>${esc(Tf('Tram {}',i+1))} · km ${kmT(s.d0)}–${kmT(s.d1)}</b> <span class="nota">(${esc(Tf('després de {}',s.wk))}${t?' · ≈ '+hm(t):''})</span><br>
      ${esc(Tf('{}–{} m · orientació {} · pendent al camí {}°, per sobre {}°',s.zMin.toLocaleString(LC),s.zMax.toLocaleString(LC),SECT_CA[s.sec],s.gMax,s.sMax))}<br>
      <span style="color:${cls[0]};font-weight:700">${esc(Tf('Terreny {}',cls[1].toLowerCase()))}</span>${niv!=null&&niv>=0?' · '+xip(Math.max(0,niv),T(NOM_NIV[Math.max(0,niv)])):''}
      ${probs.length?`<div style="color:#c0392b;font-weight:700;margin-top:4px">⚠️ ${esc(Tf('Coincideix amb: {}',probs.map(p=>T(PROB[p.t]||p.t)).join(', ')))}</div>`:''}
      ${hum?`<div class="nota" style="color:#c0392b">${esc(hum)}</div>`:''}
      ${mu?`<details style="margin-top:4px"><summary>${T('Mètode de reducció')}: <b style="color:${ok?'#2e7d32':'#c0392b'}">${mu.res===Infinity?'∞':mu.res.toFixed(2).replace('.',',')} ${ok?'· '+T('acceptable'):'· '+T('no acceptable')}</b></summary>
        <p class="nota">${esc(Tf('Potencial de perill {} ÷ ({}) = {}',mu.pot,mu.f.map(x=>x[0]).join(' × '),mu.res===Infinity?'∞':mu.res.toFixed(2).replace('.',',')))}</p><ul>${mu.f.map(x=>`<li class="nota">${x[0]} · ${esc(x[1])}</li>`).join('')}</ul>${mu.lim?`<p style="color:#c0392b">${esc(mu.lim)}</p>`:''}</details>`:`<p class="nota">${T('Sense grau de perill: no es pot calcular el risc residual.')}</p>`}
      </div></div></div>`; }).join('');
  return files+`<p class="nota">${T('Pendents calculats amb el model del terreny (~30 m): «per sobre» és el vessant més dret que hi ha fins a 120 m per damunt del camí, d\'on podria baixar una allau. Mètode de reducció de Munter: orientatiu, risc acceptable si és 1 o menys.')}</p>`; }

function htmlGrup(){ const g=llegeix(K_GRUP,{n:Math.max(2,((RUTA.fitxa&&+RUTA.fitxa.persones)||6)+1),dist:true});
  return `<label class="camp">${T('Persones del grup (amb el guia)')} <input id="nu-gn" type="number" min="1" max="30" value="${g.n}"></label>
    <label style="display:block;margin:4px 0"><input type="checkbox" id="nu-gd" ${g.dist?'checked':''}> ${T('Distàncies de seguretat (≥ 10 m pujant, d\'un en un als pendents forts)')}</label>`; }

function htmlRitme(){ let o={}; try{ o=JSON.parse(localStorage.getItem(NEU_RITME_KEY))||{}; }catch(e){}
  const OP=[[1,'Sense neu (×1)'],[1.15,'Neu dura, crampons (×1,15)'],[1.3,'Raquetes, neu trepitjada (×1,3)'],[1.6,'Neu tova, obrir traça (×1,6)'],[2,'Neu profunda (×2)']];
  return DIES.map((d,i)=>`<label class="camp">${DIES.length>1?esc(T('Dia'))+' '+(i+1)+' · ':''}${T('Condicions de la neu')} <select class="nu-rit" data-d="${esc(d)}">${OP.map(([v,n])=>`<option value="${v}" ${(+o[d]||1)===v?'selected':''}>${T(n)}</option>`).join('')}</select></label>`).join('')+
    `<p class="nota">${T('Multiplica tots els temps de marxa del dia (trams, hores límit, plans B i fitxes).')}</p>`; }

function htmlMaterial(){ const M=['DVA (ARVA), pala i sonda per a cada persona','Crampons i piolet (segons condicions)','Raquetes de neu','Ulleres de sol de categoria 4 i màscara','Guants i roba d\'abric de recanvi','Termo amb beguda calenta','Frontal amb piles de recanvi'];
  return `<ul>${M.map(x=>`<li>${T(x)}</li>`).join('')}</ul><p style="margin:6px 0 2px"><b>${T('Protocol abans de sortir')}</b></p><ol>
    <li>${T('Test de DVA de grup a la sortida: tothom en emissió, el guia comprova la recepció d\'un en un.')}</li>
    <li>${T('Repàs ràpid de rescat: qui busca, qui sonda, qui pala.')}</li>
    <li>${T('Llegir el butlletí d\'allaus del dia i decidir els trams on caldrà distàncies o canviar de pla.')}</li>
    <li>${T('Dir a algú de fora la ruta i l\'hora de tornada.')}</li></ol>`; }

function pinta(){ const v=el('vneu'); if(!v) return;
  const ac=actiu(), m=mode();
  v.innerHTML=`<section class="card"><h2>${T('Neu i allaus')} <b>${ac?T('mode hivern activat'):T('mode hivern desactivat')}</b></h2>
      <label class="camp">${T('Mode hivern')} <select id="nu-mode"><option value="auto" ${m==='auto'?'selected':''}>${T('Automàtic (més de 1.500 m de novembre a maig, o si hi ha neu)')}</option><option value="si" ${m==='si'?'selected':''}>${T('Sempre')}</option><option value="no" ${m==='no'?'selected':''}>${T('Mai')}</option></select></label>
      <p class="nota">${T('Amb el mode hivern, el briefing i la fitxa del client inclouen el material d\'hivern. Eina d\'ajuda: no substitueix el butlletí oficial, l\'observació del mantell ni el criteri del guia.')}</p></section>
    <section class="card"><h2>${T('Butlletí de perill d\'allaus')}</h2><div id="nu-bul">${htmlButlleti()}</div></section>
    <section class="card"><h2>${T('Neu als punts de pas')} <b>${T('a l\'hora prevista')}</b></h2><div id="nu-met">${htmlPunts()}</div></section>
    <section class="card"><h2>${T('Trams en terreny d\'allaus')} <b>${T('pendents ≥ 30°')}</b></h2>${htmlGrup()}<div id="nu-trams">${DIES.map(d=>`${DIES.length>1?`<p style="margin:10px 0 2px"><b>${esc(T('Dia'))} ${DIES.indexOf(d)+1}</b></p>`:''}${htmlTrams(d)}`).join('')}</div>
      <p class="nota">${T('Al mapa de la pestanya Ruta pots activar la capa «Pendents de més de 30°»: groc 30–35°, taronja 35–40°, vermell 40–45°, lila més de 45°.')}</p></section>
    <section class="card"><h2>${T('Ritme amb neu')}</h2>${htmlRitme()}</section>
    <section class="card"><h2>${T('Material i protocol d\'hivern')}</h2>${htmlMaterial()}</section>`;
  el('nu-mode').onchange=e=>{ escriu(K_MODE,e.target.value); pinta(); };
  const desaMan=()=>{ escriu(K_MAN,{on:el('nu-man-on').checked,niv:+el('nu-man-niv').value,tipus:el('nu-man-t').value,asp:[...document.querySelectorAll('.nu-asp:checked')].map(x=>x.value),lo:el('nu-man-lo').value}); pinta(); };
  ['nu-man-on','nu-man-niv','nu-man-t','nu-man-lo'].forEach(id=>{ const x=el(id); if(x) x.onchange=desaMan; }); document.querySelectorAll('.nu-asp').forEach(x=>x.onchange=desaMan);
  const dg=()=>{ escriu(K_GRUP,{n:Math.max(1,+el('nu-gn').value||1),dist:el('nu-gd').checked}); pinta(); }; el('nu-gn').onchange=dg; el('nu-gd').onchange=dg;
  document.querySelectorAll('.nu-rit').forEach(s=>s.onchange=()=>{ let o={}; try{ o=JSON.parse(localStorage.getItem(NEU_RITME_KEY))||{}; }catch(e){} o[s.dataset.d]=+s.value; try{ localStorage.setItem(NEU_RITME_KEY,JSON.stringify(o)); }catch(e){} location.reload(); });
}
async function carrega(){ if(OCUPAT) return; OCUPAT=true;
  try{ const [b]=await Promise.all([carregaButlleti().catch(()=>({reg:null})),(!MET||Date.now()-MET.ts>3*3600e3)?carregaMet():Promise.resolve(true)]); BUL=b; pinta();
    for(const d of DIES){ if(TRAMS[d]!==undefined) continue; try{ TRAMS[d]=await analitzaPendents(d); }catch(e){ TRAMS[d]=null; } pinta(); }
  }finally{ OCUPAT=false; } }

// pestanya i navegació
(function(){ const nav=document.querySelector('nav.vistes'), met=nav&&nav.querySelector('button[data-v="vmet"]'); if(!nav||el('vneu')) return;
  const b=document.createElement('button'); b.dataset.v='vneu'; b.innerHTML='<b>❄️</b>'+T('Neu'); met.after(b);
  const m=document.createElement('main'); m.id='vneu'; m.hidden=true; el('vmet').after(m);
  b.addEventListener('click',()=>{ document.querySelectorAll('main').forEach(x=>x.hidden=x.id!=='vneu'); nav.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); window.scrollTo(0,0); pinta(); carrega(); });
  nav.querySelectorAll('button').forEach(x=>{ if(x!==b) x.addEventListener('click',()=>{ m.hidden=true; b.classList.remove('on'); }); });
})();

// el mapa es pot haver dibuixat abans que aquest mòdul: si la capa de pendents és activa, el tornem a dibuixar
try{ if(typeof mapesOn==='function'&&mapesOn().some(L=>L.gen)&&typeof dibuixaMapa==='function') dibuixaMapa(); }catch(e){}

// per a la fitxa del guia i el briefing
window.NEU={actiu,
  resumHTML(){ if(!actiu()) return ''; const reg=BUL&&BUL.reg; const pr=problemes(BUL);
    const niv=(()=>{ let n=null; DIES.forEach(d=>{ const RR=rDia(d); let z=0; for(let i=0;i<RR.n;i++) z=Math.max(z,RR.p[i][2]); const v=nivellA(BUL,z); if(v!=null) n=Math.max(n??-1,v); }); return n; })();
    const tr=DIES.flatMap(d=>(TRAMS[d]||[]).map(s=>({...s,d})));
    return `<h2>${T('Neu i allaus')}</h2><p>${reg?esc(Tf('Zona del butlletí: {}.',reg.id))+' ':''}${niv!=null&&niv>=0?esc(Tf('Grau de perill a la cota màxima: {}.',T(NOM_NIV[niv]))):esc(T('Grau de perill: consultar el butlletí oficial.'))}${pr.length?' '+esc(Tf('Problemes: {}.',pr.map(p=>T(PROB[p.t]||p.t)+' ('+p.asp.map(a=>SECT_CA[a]||a).join(' ')+')').join('; '))):''}</p>`+
      (tr.length?`<table class="t"><thead><tr><th>${T('Tram')}</th><th>km</th><th>${T('Altitud')}</th><th>${T('Orientació')}</th><th>${T('Pendent')}</th></tr></thead><tbody>${tr.map((s,i)=>`<tr><td>${DIES.length>1?(DIES.indexOf(s.d)+1)+'.':''}${i+1} · ${esc(Tf('després de {}',s.wk))}</td><td>${kmT(s.d0)}–${kmT(s.d1)}</td><td>${s.zMin}–${s.zMax} m</td><td>${SECT_CA[s.sec]}</td><td>${s.gMax}° / ${T('per sobre')} ${s.sMax}°</td></tr>`).join('')}</tbody></table>`:`<p class="nota">${T('Obre la pestanya ❄️ Neu amb cobertura abans de generar la fitxa per incloure-hi els trams en terreny d\'allaus.')}</p>`); } };
// en carregar: si el mode hivern és actiu, precarrega en segon pla (per al briefing i la fitxa del guia)
setTimeout(()=>{ if(actiu()&&navigator.onLine) carrega(); },2500);
})();
