
"use strict";
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const ST_KEY='petjada-ruta-st-'+RUTA.id;
// ritme amb neu, per dia (1 = sense neu): el tria el guia a la pestanya ❄️ Neu
const NEU_RITME_KEY='petjada-neu-ritme-'+RUTA.id; let RITME=null;
function ritmeNeu(d){ if(!RITME){ try{ RITME=JSON.parse(localStorage.getItem(NEU_RITME_KEY))||{}; }catch(e){ RITME={}; } } return +RITME[d]||1; }
let st=load();
let dia=DIES.includes(st.dia)?st.dia:DIES[0];
let provaHora=null, INI=null, provaManual=null;
const PRINT=null;
let R=null, pos=null, gpsWatch=null, lastFix=null, wake=null, prova=false;

function load(){try{return JSON.parse(localStorage.getItem(ST_KEY))||{}}catch(e){return {}}}
function save(){try{localStorage.setItem(ST_KEY,JSON.stringify(st))}catch(e){}}
function ds(){st[dia]=st[dia]||{};return st[dia]}

// ---------- Preparació del track ----------
const rad=x=>x*Math.PI/180;
function hav(a,b){const R=6371000,p1=rad(a[0]),p2=rad(b[0]),dp=p2-p1,dl=rad(b[1]-a[1]);
  return 2*R*Math.asin(Math.sqrt(Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2));}
function prepara(key){
  const r=RUTES[key], p=r.pts, n=p.length;
  const cd=new Float64Array(n), cu=new Float64Array(n), cn=new Float64Array(n);
  for(let i=1;i<n;i++) cd[i]=cd[i-1]+hav(p[i-1],p[i]);
  // desnivell amb filtre de 5 m, aplicat tram a tram (com a la fitxa)
  const wp=r.wp; let U=0,D=0;
  const inf=(typeof INFO!=='undefined'&&INFO[key])||{};
  wp.forEach(w=>{ const t=inf[w.k]; w.info=t||null; if(t) w.n=(w.k==='X'?'':w.k+' · ')+t.titol; });
  for(let w=0;w<wp.length-1;w++){
    const a=wp[w].i,b=wp[w+1].i; let ref=p[a][2],u=0,d=0;
    for(let i=a;i<=b;i++){
      const e=p[i][2];
      if(e-ref>=5){u+=e-ref;ref=e}else if(ref-e>=5){d+=ref-e;ref=e}
      if(i===b){ if(e>ref)u+=e-ref; else d+=ref-e; }
      cu[i]=U+u; cn[i]=D+d;
    }
    U+=u;D+=d;
  }
  const lat0=rad(p[0][0]);
  const xy=p.map(q=>[ (q[1]-p[0][1])*111320*Math.cos(lat0), (q[0]-p[0][0])*110540 ]);
  const trams=[]; for(let w=0;w<wp.length-1;w++){const a=wp[w].i,b=wp[w+1].i;
    trams.push({de:wp[w].n,a:wp[w+1].n,ia:a,ib:b,km:(cd[b]-cd[a])/1000,up:cu[b]-cu[a],dn:cn[b]-cn[a]});}
  trams.forEach(t=>t.h=hores(t.km,t.up,t.dn)/ritmeNeu(dia)*ritmeNeu(key));
  const pb=((typeof PLANSB!=='undefined'&&PLANSB[key])||[]).filter(b=>b.pts.length>1).map(b=>{
    const q=b.pts, m=q.length, bd=new Float64Array(m), bu=new Float64Array(m), bn=new Float64Array(m); let ref=q[0][2];
    for(let i=1;i<m;i++){ bd[i]=bd[i-1]+hav(q[i-1],q[i]); const e=q[i][2]; bu[i]=bu[i-1]; bn[i]=bn[i-1];
      if(e-ref>=5){bu[i]+=e-ref;ref=e}else if(ref-e>=5){bn[i]+=ref-e;ref=e} }
    return {...b,m,bd,bu,bn,xy:q.map(z=>[(z[1]-p[0][1])*111320*Math.cos(lat0),(z[0]-p[0][0])*110540])}; });
  return {key,r,p,n,cd,cu,cn,xy,wp,trams,lat0,lon0:p[0][1],lat00:p[0][0],pb};
}
function hores(km,up,dn){ if(km<=0) return 0; return Math.max(km/3.5, up/300+dn/400)*1.2*ritmeNeu(dia); }

// ---------- Parades previstes (editables, per dia; es desen al mòbil) ----------
function paradesDia(){ st.par=st.par||{};
  if(!st.par[dia]){ const w=R.wp.length>2?R.wp[1]:null; st.par[dia]=w?{[w.k]:{m:10,t:'Primera parada: beure aigua i treure capes si escau'}}:{}; save(); }
  return st.par[dia]; }
// hores de parada previstes entre la distància d0 (m) i l'índex i1 del track (no compta la parada del punt i1)
function paradesEntre(d0,i1){ const P=paradesDia(); let m=0;
  for(const w of R.wp){ const p=P[w.k]; if(!p||!p.m) continue; if(R.cd[w.i]>=d0-30&&w.i<i1&&w.i>0) m+=+p.m; } return m/60; }
function textParades(){ const P=paradesDia(); const L=R.wp.filter(w=>P[w.k]&&P[w.k].m>0).map(w=>`${w.k} ${P[w.k].m} min${P[w.k].t?' ('+P[w.k].t+')':''}`); return L.length?L.join(' · '):'cap'; }

// ---------- Situar la posició sobre el track ----------
function toXY(lat,lon){return [(lon-R.lon0)*111320*Math.cos(R.lat0),(lat-R.lat00)*110540];}
// temps de marxa previst (h) entre dues distàncies del track, sumant per trams com a la fitxa
function horesEntre(i0,i1){
  if(i1<=i0) return 0; let h=0;
  for(const x of R.trams){ const a=Math.max(i0,x.ia), b=Math.min(i1,x.ib); if(b<=a) continue;
    h+=hores((R.cd[b]-R.cd[a])/1000, R.cu[b]-R.cu[a], R.cn[b]-R.cn[a]); }
  return h;
}
function locate(lat,lon){
  const P=toXY(lat,lon), s=ds(), last=s.seg||0;
  // hores des de l'última posició bona (p. ex. si has dut el mòbil bloquejat)
  const gap=s.lastTs?Math.max(0,(Date.now()-s.lastTs)/3600e3):0;
  const segs=[];
  for(let i=0;i<R.n-1;i++){
    const A=R.xy[i],B=R.xy[i+1],dx=B[0]-A[0],dy=B[1]-A[1],L=dx*dx+dy*dy;
    let t=L?((P[0]-A[0])*dx+(P[1]-A[1])*dy)/L:0; t=Math.max(0,Math.min(1,t));
    const X=A[0]+t*dx,Y=A[1]+t*dy; segs.push({i,t,d:Math.hypot(P[0]-X,P[1]-Y)});
  }
  // candidats: llocs del track a menys de 50 m (n'hi pot haver més d'un on el camí es repeteix,
  // com el Xalet: P3 i P6). Agrupem per trossos i ens quedem el millor de cada tros.
  const cands=[]; let cur=null;
  segs.forEach(g=>{ if(g.d<50){ if(cur&&g.i-cur.last<=3){ cur.last=g.i; if(g.d<cur.b.d) cur.b=g; } else { cur={last:g.i,b:g}; cands.push(cur); } } });
  // venim d'un pla B: ens quedem amb el lloc on el pla B torna al pla A
  if(s.b){ const pb=R.pb.find(x=>x.id===s.b.id); if(pb&&pb.ib!=null){ const c=cands.map(c=>c.b).find(c=>Math.abs(c.i-pb.ib)<60); if(c) return c; } }
  const fwd=cands.map(c=>c.b).filter(c=>c.i>=last-40);
  if(fwd.length){
    // el més llunyà que s'hagi pogut caminar en el temps passat (marge 1,3×); si cap, el més proper endavant
    const possibles=fwd.filter(c=>horesEntre(last,c.i)<=gap*1.3+0.1);
    return possibles.length?possibles[possibles.length-1]:fwd[0];
  }
  // fora del track: el punt més proper, preferint no tornar enrere
  let best=null;
  segs.forEach(g=>{ const sc=g.d+(g.i<last-40?250:0); if(!best||sc<best.sc) best={...g,sc}; });
  return best;
}
// posició sobre algun track de pla B (el més proper)
function locateB(lat,lon){
  const P=toXY(lat,lon); let best=null;
  for(const b of R.pb) for(let i=0;i<b.m-1;i++){
    const A=b.xy[i],B=b.xy[i+1],dx=B[0]-A[0],dy=B[1]-A[1],L=dx*dx+dy*dy;
    let t=L?((P[0]-A[0])*dx+(P[1]-A[1])*dy)/L:0; t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(P[0]-A[0]-t*dx,P[1]-A[1]-t*dy); if(!best||d<best.d) best={b,i,t,d};
  }
  return best;
}
function estatB(b,i,t){ const j=Math.min(i+1,b.m-1), L=a=>a[i]+(a[j]-a[i])*t;
  return {d:L(b.bd),u:L(b.bu),n:L(b.bn),lat:b.pts[i][0]+(b.pts[j][0]-b.pts[i][0])*t,lon:b.pts[i][1]+(b.pts[j][1]-b.pts[i][1])*t}; }
function estatEn(seg,t){ // valors acumulats a la posició (segment seg, fracció t)
  const i=seg, j=Math.min(seg+1,R.n-1);
  const lerp=(a)=>a[i]+(a[j]-a[i])*t;
  return {d:lerp(R.cd),u:lerp(R.cu),n:lerp(R.cn),e:R.p[i][2]+(R.p[j][2]-R.p[i][2])*t,
    lat:R.p[i][0]+(R.p[j][0]-R.p[i][0])*t, lon:R.p[i][1]+(R.p[j][1]-R.p[i][1])*t};
}

// ---------- Format ----------
const km=m=>(m/1000).toLocaleString((window.LOC||'ca-ES'),{minimumFractionDigits:m<10000?2:1,maximumFractionDigits:m<10000?2:1});
const mts=m=>Math.round(m).toLocaleString((window.LOC||'ca-ES'))+' m';
function hm(h){ if(!isFinite(h)) return '–'; const t=Math.round(h*60), H=Math.floor(t/60), M=t%60; return H?`${H} h ${String(M).padStart(2,'0')}`:`${M} min`; }
function rel(d){return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function hora(str){const [h,m]=str.split(':').map(Number);return h+m/60;}
const $=id=>document.getElementById(id);
function set(id,html){$(id).innerHTML=html}

// ---------- Pintar ----------
// ---------- cap on mirem: brúixola del mòbil (o, si no n'hi ha, la direcció de marxa del GPS) ----------
const RUMB={bru:null,tsB:0,gps:null,tsG:0,ok:false};
function rumbActual(){ const t=Date.now(); if(RUMB.bru!=null&&t-RUMB.tsB<4000) return Math.round(RUMB.bru); if(RUMB.gps!=null&&t-RUMB.tsG<20000) return Math.round(RUMB.gps); return null; }
function suau(vell,nou,k){ if(vell==null) return nou; let d=((nou-vell+540)%360)-180; return (vell+d*k+360)%360; }
function onBru(e){ let h=null;
  if(e.webkitCompassHeading!=null&&!isNaN(e.webkitCompassHeading)) h=e.webkitCompassHeading; // iPhone: ja és el rumb respecte del nord
  else if(e.absolute&&e.alpha!=null) h=360-e.alpha; // Android: alpha absoluta, en sentit antihorari
  if(h==null) return; if(!e.senseRot) h=(h+((screen.orientation&&screen.orientation.angle)||window.orientation||0)+360)%360;
  RUMB.bru=suau(RUMB.bru,h,0.25); RUMB.tsB=Date.now(); posaRumb(); }
let RUMB_PINT=0;
function posaRumb(){ const t=Date.now(); if(t-RUMB_PINT<120) return; RUMB_PINT=t; const h=rumbActual(), f=document.getElementById('jo-fl'), c=document.getElementById('jo-con');
  if(h==null) return; if(!f){ if(typeof dibuixaMapa==='function'&&lastFix&&!prova) try{ dibuixaMapa(); }catch(e){} return; }
  f.setAttribute('transform','rotate('+h+')'); if(c){ c.setAttribute('transform','rotate('+h+')'); c.setAttribute('opacity','.16'); }
  if(M.follow&&(M.hDib==null||Math.abs(((h-M.hDib+540)%360)-180)>30)&&t-(M.tDib||0)>1500){ M.tDib=t; try{ dibuixaMapa(); }catch(e){} } }
let RUMB_ESC=false;
function bruixolaOn(){ if(!RUMB_ESC){ RUMB_ESC=true; if('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute',onBru,true); window.addEventListener('deviceorientation',onBru,true); }
  if(RUMB.ok) return;
  if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){ // iPhone: cal permís, i només es pot demanar en tocar la pantalla
    DeviceOrientationEvent.requestPermission().then(r=>{ if(r==='granted') RUMB.ok=true; }).catch(()=>{}); }
  else RUMB.ok=true;
  sensorOn(); }
// Android: si el navegador no dona «deviceorientationabsolute», es prova el sensor d'orientació absoluta (Chrome)
let SENSOR=null;
function sensorOn(){ if(SENSOR||!('AbsoluteOrientationSensor' in window)) return;
  const arrenca=()=>{ try{ SENSOR=new AbsoluteOrientationSensor({frequency:20,referenceFrame:'screen'});
      SENSOR.addEventListener('reading',()=>{ if(Date.now()-RUMB.tsB<500&&!RUMB.viaSensor) return; const [x,y,z,w]=SENSOR.quaternion; const al=Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))*180/Math.PI;
        RUMB.viaSensor=true; onBru({absolute:true,alpha:(al+360)%360,senseRot:true}); });
      SENSOR.addEventListener('error',()=>{ SENSOR=null; }); SENSOR.start(); }catch(e){ SENSOR=null; } };
  if(navigator.permissions&&navigator.permissions.query) Promise.all(['accelerometer','magnetometer','gyroscope'].map(n=>navigator.permissions.query({name:n}).catch(()=>({state:'granted'})))).then(r=>{ if(r.every(x=>x.state!=='denied')) arrenca(); });
  else arrenca(); }
// a l'iPhone el permís de la brúixola només es pot demanar en tocar: es demana al primer toc a la pantalla
document.addEventListener('click',function pr(){ bruixolaOn(); if(RUMB.ok) document.removeEventListener('click',pr,true); },true);
// botó 🧭 del mapa: demana el permís (iPhone) i comprova que arribin dades de la brúixola
function avisMapa(t,ms){ const e=document.getElementById('m-avis'); if(!e) return; e.textContent=t; e.hidden=false; clearTimeout(avisMapa.t); avisMapa.t=setTimeout(()=>{ e.hidden=true; },ms||6000); }
function botoBru(){ const b=document.getElementById('m-bru'); if(!b) return; b.classList.toggle('on',RUMB.bru!=null&&Date.now()-RUMB.tsB<4000); }
setInterval(botoBru,3000);
document.addEventListener('click',e=>{ if(!e.target.closest||!e.target.closest('#m-bru')) return;
  const t0=Date.now(); RUMB.ok=false; RUMB_ESC=false; bruixolaOn(); avisMapa('Activant la brúixola…',3000);
  setTimeout(()=>{ botoBru(); const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent); if(RUMB.tsB>t0){ avisMapa('Brúixola activa: la fletxa blava apunta cap on mira el mòbil. Si s\'equivoca, fes un 8 a l\'aire amb el mòbil per calibrar-la.'); if(lastFix&&!prova) dibuixaMapa(); }
    else if(iOS) avisMapa('L\'iPhone no dona la brúixola: torna a tocar 🧭 i respon «Permetre». Si abans vas dir «No permetre», tanca l\'app del tot, torna-la a obrir i toca 🧭. Mentrestant, la fletxa sortirà quan caminis.',12000);
    else avisMapa('El mòbil no dona la brúixola a l\'app ara mateix. Prova-ho amb Chrome (a Android és el que funciona millor) i mira que l\'app tingui permís de «Sensors de moviment» (Configuració del lloc). Igualment, quan caminis la fletxa apuntarà cap on vas, amb la direcció del GPS.',12000); },2500); },true);

// ---------- posició real i fora de ruta ----------
const FORA_M=45;
function gpsBo(){ return lastFix&&!prova&&lastFix.acc<=100&&Date.now()-lastFix.ts<3*60e3; }
function rumb(a,b){ const y=Math.sin(rad(b[1]-a[1]))*Math.cos(rad(b[0])), x=Math.cos(rad(a[0]))*Math.sin(rad(b[0]))-Math.sin(rad(a[0]))*Math.cos(rad(b[0]))*Math.cos(rad(b[1]-a[1])); return (Math.atan2(y,x)*180/Math.PI+360)%360; }
function foraRuta(E){ if(!gpsBo()||!E) return null; const a=[lastFix.lat,lastFix.lon], b=[E.lat,E.lon], d=hav(a,b);
  if(d<=FORA_M) return null; return {d, cap:ventDir(rumb(a,b)).c, h:hores(d/1000,0,0)}; }
function render(){
  const s=ds(), now=prova&&provaHora?+provaHora:Date.now();
  INI=prova&&provaHora?+sortidaPrevista(provaHora):s.inici; // en mode prova, sortida a l'hora prevista del dia
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.d===dia));
  $('b-inici').textContent=s.inici?'Inici: '+rel(new Date(s.inici))+' (tocar per canviar)':'Iniciar ruta';
  $('sortida').textContent='sortida prevista '+R.r.sortida;
  set('final-nom',lb(R.wp[R.wp.length-1]));
  const BB=pos?pos.b:s.b, PB=BB?R.pb.find(x=>x.id===BB.id):null;
  const seg=PB?Math.min(PB.ia,R.n-2):pos?pos.seg:(s.seg||0), t=PB?(PB.ia>=R.n-1?1:0):pos?pos.t:(s.t||0);
  const E=estatEn(seg,t), tot=R.cd[R.n-1];
  let EB=null; if(PB){ EB=estatB(PB,BB.i,BB.t); E.lat=EB.lat; E.lon=EB.lon; }
  const DV=(!PB&&s.desv)||null; // pla B ja fet: correcció del que s'ha caminat
  // punt següent
  let w=R.wp.findIndex(x=>x.i>seg);
  if(w<0) w=R.wp.length-1;
  const nx=R.wp[w], trIdx=Math.max(0,w-1), tr=R.trams[trIdx];
  const dSeg=Math.max(0,R.cd[nx.i]-E.d), uSeg=Math.max(0,R.cu[nx.i]-E.u), nSeg=Math.max(0,R.cn[nx.i]-E.n);
  const F=foraRuta(E), hSeg=hores(dSeg/1000,uSeg,nSeg)+(F?F.h:0);
  set('seg-nom',nx.n); set('tram',`tram ${tr.de.split(' ·')[0]} → ${tr.a.split(' ·')[0]}`);
  set('seg-km',km(dSeg+(F?F.d:0))+'<small>km</small>'); set('seg-t',hm(hSeg));
  set('seg-up','+'+mts(uSeg)); set('seg-dn','−'+mts(nSeg));
  set('seg-hora',`Arribada prevista: <b>${rel(new Date(now+hSeg*3600e3))}</b> · ${esc(lb(nx))} a ${mts(R.p[nx.i][2])}`);
  // fet
  set('f-km',km(E.d)+'<small>km</small>');
  set('f-t',INI?hm((now-INI)/3600e3):'–');
  set('f-up','+'+mts(E.u)); set('f-dn','−'+mts(E.n));
  const pct=E.d/tot*100; $('barra').style.width=pct.toFixed(1)+'%'; set('pct',Math.round(pct)+' %');
  // fins al final
  let hRest=hSeg; for(let k=w;k<R.trams.length;k++) hRest+=R.trams[k].h;
  const dR=tot-E.d+(F?F.d:0), uR=R.cu[R.n-1]-E.u, nR=R.cn[R.n-1]-E.n;
  const pRest=paradesEntre(E.d,R.n-1);
  set('r-km',km(dR)+'<small>km</small>'); set('r-t',hm(hRest+pRest));
  set('r-up','+'+mts(uR)); set('r-dn','−'+mts(nR));
  const arr=new Date(now+(hRest+pRest)*3600e3), lim=LIMIT[dia];
  const limD=new Date(now); limD.setHours(...lim.h.split(':').map(Number),0,0);
  const marge=(limD-arr)/3600e3;
  set('r-hora',`Arribada prevista <b>${rel(arr)}</b> (${hm(hRest)} de marxa + ${hm(pRest)} de parades previstes) · ${lim.txt} ${lim.h} → `+
    (marge>=0?`<b style="color:var(--ok)">marge ${hm(marge)}</b>`:`<b style="color:var(--ter)">vas ${hm(-marge)} tard</b>`));
  // ritme respecte a la fitxa
  let hFet=0; for(let k=0;k<trIdx;k++) hFet+=R.trams[k].h;
  hFet+=Math.max(0,tr.h-hSeg); hFet+=paradesEntre(0,Math.max(1,R.wp[w].i));
  if(INI && E.d>300){
    const real=(now-INI)/3600e3, dif=real-hFet;
    set('ritme',`Segons la fitxa hauries trigat ${hm(hFet)} (amb les parades previstes): `+
      (Math.abs(dif)<5/60?'<b>vas al ritme previst</b>':dif>0?`<b class="up">${hm(dif)} més</b>`:`<b style="color:var(--ok)">${hm(-dif)} menys</b>`));
  } else set('ritme', INI?'':'Toca «Iniciar ruta» per comptar el temps.');
  if(PB) pintaModeB(PB,EB,E,now);
  else if(DV){ // després d'un pla B: el fet inclou el pla B i no el tros de pla A saltat
    const fk=E.d+DV.km, tt=tot+DV.km; set('f-km',km(fk)+'<small>km</small>'); set('f-up','+'+mts(E.u+DV.u)); set('f-dn','−'+mts(E.n+DV.n));
    $('barra').style.width=(fk/tt*100).toFixed(1)+'%'; set('pct',Math.round(fk/tt*100)+' %');
    if(INI&&E.d>300){ const pbx=R.pb.find(x=>x.id===DV.id), real=(now-INI)/3600e3, hf=hFet+DV.h-(pbx&&pbx.ib!=null?paradesEntre(R.cd[pbx.ia]+40,pbx.ib):0), dif=real-hf;
      set('ritme',`Segons la fitxa (amb el pla ${DV.id}) hauries trigat ${hm(hf)} (amb les parades previstes): `+
        (Math.abs(dif)<5/60?'<b>vas al ritme previst</b>':dif>0?`<b class="up">${hm(dif)} més</b>`:`<b style="color:var(--ok)">${hm(-dif)} menys</b>`)); }
  }
  { const av=$('avis'); av.classList.toggle('on',!!F);
    if(F) av.innerHTML=`Fora de ruta: el camí és a <b>${F.d<1000?Math.round(F.d)+' m':km(F.d)+' km'} cap al ${F.cap}</b> · uns ${Math.max(1,Math.round(F.h*60))} min per tornar-hi (la línia discontínua del mapa). Els temps ja ho inclouen.`; }
  // trams
  const base=INI?new Date(INI):(()=>{const d=new Date();const [h,m]=R.r.sortida.split(':');d.setHours(+h,+m,0,0);return d})();
  let acc=0, rows=''; const PAR=paradesDia();
  { const w0=R.wp[0]; rows+=`<tr class="${trIdx>0||E.d>30?'fet':''}"><td>${esc(lb(w0))}<br><small class="acu">(${mts(R.p[0][2])})</small></td><td>0,00</td><td>0</td><td>0</td><td>–</td><td><b>${rel(base)}</b><br><small class="acu">sortida</small></td><td>${INI?rel(new Date(INI)):''}</td><td></td></tr>`; }
  R.trams.forEach((x,k)=>{acc+=x.h; const real=(s.pas||{})[k], salt=(s.salt||{})[k], wk=R.wp[k+1], pm=(PAR[wk.k]&&+PAR[wk.k].m)||0, arrP=+base+(acc+paradesEntre(0,x.ib))*3600e3;
    rows+=`<tr class="${k<trIdx?'fet':k===trIdx?'act':''}"><td>${esc(lb(R.wp[k+1]))}<br><small class="acu">(${mts(R.p[x.ib][2])})</small></td><td>${x.km.toFixed(2).replace('.',',')}<br><small class="acu">${(R.cd[x.ib]/1000).toFixed(2).replace('.',',')}</small></td><td>${Math.round(x.up)}<br><small class="acu">${Math.round(R.cu[x.ib])}</small></td><td>${Math.round(x.dn)}<br><small class="acu">${Math.round(R.cn[x.ib])}</small></td><td>${hm(x.h)}<br><small class="acu">${hm(acc)}</small></td><td>${rel(new Date(arrP))}${pm&&k<R.trams.length-1?`<br><small>+${pm} min</small>`:''}</td><td${salt?' style="color:#C55A11;font-weight:700"':''}${real&&real>limitEn(R.wp[k+1].i,real)?' style="color:var(--ter);font-weight:700"':''}>${salt?'pla '+salt:real?((s.est||{})[k]?'≈':'')+rel(new Date(real)):''}</td><td>${rel(new Date(limitEn(R.wp[k+1].i,now)))}</td></tr>`;});
  let H=R.trams.reduce((a,x)=>a+x.h,0), HP=paradesEntre(0,R.n-1);
  rows+=`<tr><td><b>Total</b></td><td><b>${(tot/1000).toFixed(2).replace('.',',')}</b></td><td><b>${Math.round(R.cu[R.n-1])}</b></td><td><b>${Math.round(R.cn[R.n-1])}</b></td><td><b>${hm(H)}</b></td><td><b>${rel(new Date(+base+(H+HP)*3600e3))}</b></td><td></td><td></td></tr>`+
    `<tr><td colspan="8" class="nota">Marxa ${hm(H)} + parades ${hm(HP)} = <b>${hm(H+HP)}</b>. Parades: ${esc(textParades())}.</td></tr>`;
  set('trams',rows);
  LASTE=E; dibuixaPerfil(E); dibuixaMapa(E); pintaPasTots();
  pintaGuio(E,w); pintaVessant(E); pintaPlansB(E,seg,now); pintaFinsA(E,now,PB);
}


// ---------- Fins a un punt (el que triïs) ----------
function pintaFinsA(E,now,PB){ const el=$('fa-sel'); if(!el||!E) return; const s=ds();
  if(el.dataset.k!==dia){ el.dataset.k=dia; el.innerHTML=R.wp.map(w=>`<option value="${esc(w.k)}">${esc(w.n)}</option>`).join('');
    el.onchange=()=>{ ds().fa=el.value; save(); render(); }; }
  let w=R.wp.find(x=>x.k===s.fa);
  if(!w){ w=R.wp.find(x=>R.cd[x.i]>E.d+20)||R.wp[R.wp.length-1]; }
  el.value=w.k;
  const passat=R.cd[w.i]<=E.d+20;
  if(passat){ // tornant enrere pel mateix camí: la pujada feta es baixa i al revés
    const d=E.d-R.cd[w.i], up=Math.max(0,E.n-R.cn[w.i]), dn=Math.max(0,E.u-R.cu[w.i]), h=hores(d/1000,up,dn);
    set('fa-km',km(d)+'<small>km</small>'); set('fa-t',hm(h)); set('fa-up','+'+mts(up)); set('fa-dn','−'+mts(dn));
    set('fa-hora',`<b style="color:#C55A11">Tornant enrere</b> pel mateix camí: arribada prevista <b>${rel(new Date(now+h*3600e3))}</b> (${hm(h)} de marxa, sense parades· ${esc(lb(w))} a ${mts(R.p[w.i][2])}`+
      ((s.pas||{})[R.wp.indexOf(w)-1]?` · hi vau passar a les ${rel(new Date(s.pas[R.wp.indexOf(w)-1]))}`:'')+
      (PB?'<br><span class="nota">Calculat sobre el pla A des de la cruïlla del pla B.</span>':'')); return; }
  const d=R.cd[w.i]-E.d, up=Math.max(0,R.cu[w.i]-E.u), dn=Math.max(0,R.cn[w.i]-E.n), h=horesDesE(E,w.i), p=paradesEntre(E.d,w.i);
  set('fa-km',km(d)+'<small>km</small>'); set('fa-t',hm(h+p)); set('fa-up','+'+mts(up)); set('fa-dn','−'+mts(dn));
  const arr=new Date(now+(h+p)*3600e3), lim=limitEn(w.i,now);
  set('fa-hora',`Arribada prevista <b>${rel(arr)}</b> (${hm(h)} de marxa`+(p?` + ${hm(p)} de parades`:'')+`· ${esc(lb(w))} a ${mts(R.p[w.i][2])}`+
    (w.i<R.n-1?` · límit ${rel(new Date(lim))} → `+(+arr<=lim?`<b style="color:var(--ok)">a temps</b>`:`<b style="color:var(--ter)">${hm((arr-lim)/3600e3)} tard</b>`):'')+
    (PB?'<br><span class="nota">Calculat pel pla A des de la cruïlla del pla B.</span>':''));
}

$('trams').addEventListener('click',e=>{ const tr=e.target.closest('tr'); if(!tr) return; const k=[...$('trams').children].indexOf(tr)-1; if(k<-1||k>=R.trams.length) return;
  ds().fa=R.wp[k+1].k; save(); render(); $('fa').scrollIntoView({behavior:'smooth',block:'center'}); });
// ---------- Heatmap de Strava (capa per sobre del mapa) ----------
// Sense compte: fins al zoom 12. Amb les claus del teu compte (CloudFront), fins al 16. Les claus caduquen (≈ 1-2 setmanes).
const STRAVA_KEY='petjada-strava';
function stravaAcc(){ try{ const o=JSON.parse(localStorage.getItem(STRAVA_KEY)); return o&&o.k&&o.p&&o.s?o:null; }catch(e){ return null; } }
function stravaLlegeix(t){ const g=re=>{ const m=t.match(re); return m?m[1]:''; };
  const k=g(/Key-Pair-Id["'\s:=]+([A-Za-z0-9]+)/i), p=g(/Policy["'\s:=]+([A-Za-z0-9_\-~=]+)/i), s=g(/Signature["'\s:=]+([A-Za-z0-9_\-~=]+)/i);
  return k&&p&&s?{k,p,s}:null; }
function capaStrava(L){ const a=stravaAcc();
  return {...L,zmax:a?16:12,url:a?`https://heatmap-external-a.strava.com/tiles-auth/all/hot/{z}/{x}/{y}.png?px=256&Key-Pair-Id=${a.k}&Policy=${a.p}&Signature=${a.s}`:'https://heatmap-external-a.strava.com/tiles/all/hot/{z}/{x}/{y}.png?px=256'}; }
function pintaStrava(){ const el=$('c-strava'); if(!el) return; const a=stravaAcc();
  el.innerHTML=`<details><summary>Strava amb tot el detall ${a?'<b style="color:var(--ok)">✓ activat</b>':'(opcional)'}</summary>
    <p class="nota">Sense compte, Strava només deixa veure el heatmap fins al zoom 12 (es veu, però gruixut). Per veure'l de prop: a l'ordinador, entra a strava.com, obre <b>heatmap-external-a.strava.com/auth</b> i, a les eines del navegador (F12 → Aplicació → Galetes), copia els valors de <b>CloudFront-Key-Pair-Id</b>, <b>CloudFront-Policy</b> i <b>CloudFront-Signature</b>. Enganxa'ls aquí (tal com surtin, amb els noms). Caduquen al cap d'una o dues setmanes: llavors, torna-ho a fer.</p>
    <textarea id="sv-t" rows="3" placeholder="CloudFront-Key-Pair-Id=… CloudFront-Policy=… CloudFront-Signature=…" style="width:100%;font:13px/1.35 inherit;font-family:inherit;border:1px solid #d9d3c6;border-radius:8px;padding:6px"></textarea>
    <div class="botons" style="margin-top:6px"><button class="btn s" id="sv-ok">Desar</button>${a?'<button class="btn s" id="sv-x">Treure les claus</button>':''}</div><p class="nota" id="sv-msg"></p></details>`;
  const refresca=()=>{ for(const [k,img] of M.imgs) img.remove(); M.imgs.clear(); dibuixaMapa(); try{estatMapes()}catch(e){} };
  $('sv-ok').onclick=()=>{ const o=stravaLlegeix($('sv-t').value); if(!o){ set('sv-msg','No hi trobo les tres claus (Key-Pair-Id, Policy i Signature).'); return; }
    try{localStorage.setItem(STRAVA_KEY,JSON.stringify(o))}catch(e){} pintaStrava(); refresca(); };
  if($('sv-x')) $('sv-x').onclick=()=>{ try{localStorage.removeItem(STRAVA_KEY)}catch(e){} pintaStrava(); refresca(); };
}

// ---------- Plans B i hores límit ----------
// quan caminem per un pla B: següent punt = enllaç amb el pla A (o final), fet i fins al final pel pla B
function nomEnllac(i){ const w=R.wp.find(x=>x.i>=i)||R.wp[R.wp.length-1], d=R.cd[w.i]-R.cd[i];
  return d<60?lb(w):`${km(d)} km abans de ${lb(w)}`; }
function pintaModeB(b,EB,E,now){
  const s=ds(), fi=b.ib!=null?'Enllaç amb el pla A · '+nomEnllac(b.ib):(b.fi||'final');
  const dB=b.bd[b.m-1]-EB.d, uB=Math.max(0,b.bu[b.m-1]-EB.u), nB=Math.max(0,b.bn[b.m-1]-EB.n), hB=hores(dB/1000,uB,nB);
  set('seg-nom',fi); set('tram',`pla ${b.id} · ${esc(b.nom)}`);
  set('seg-km',km(dB)+'<small>km</small>'); set('seg-t',hm(hB)); set('seg-up','+'+mts(uB)); set('seg-dn','−'+mts(nB));
  const zf=b.pts[b.m-1][2];
  set('seg-hora',`Arribada prevista: <b>${rel(new Date(now+hB*3600e3))}</b> · ${b.ib!=null?'enllaç':esc(b.fi||'')} a ${mts(zf)}`);
  const fk=E.d+EB.d, fu=E.u+EB.u, fn=E.n+EB.n;
  const kA=b.ib!=null?R.cd[R.n-1]-R.cd[b.ib]:0, uA=b.ib!=null?R.cu[R.n-1]-R.cu[b.ib]:0, nA=b.ib!=null?R.cn[R.n-1]-R.cn[b.ib]:0, hA=b.ib!=null?horesEntre(b.ib,R.n-1):0;
  const tt=fk+dB+kA;
  set('f-km',km(fk)+'<small>km</small>'); set('f-up','+'+mts(fu)); set('f-dn','−'+mts(fn));
  $('barra').style.width=(fk/tt*100).toFixed(1)+'%'; set('pct',Math.round(fk/tt*100)+' %');
  set('final-nom',b.fi||lb(R.wp[R.wp.length-1]));
  const pA=b.ib!=null?paradesEntre(R.cd[b.ib],R.n-1):0;
  set('r-km',km(dB+kA)+'<small>km</small>'); set('r-t',hm(hB+hA+pA)); set('r-up','+'+mts(uB+uA)); set('r-dn','−'+mts(nB+nA));
  const arr=new Date(now+(hB+hA+pA)*3600e3), lim=LIMIT[dia], limD=new Date(now); limD.setHours(...lim.h.split(':').map(Number),0,0);
  const marge=(limD-arr)/3600e3;
  set('r-hora',`Pla ${b.id} · arribada prevista <b>${rel(arr)}</b> · ${lim.txt} ${lim.h} → `+
    (marge>=0?`<b style="color:var(--ok)">marge ${hm(marge)}</b>`:`<b style="color:var(--ter)">vas ${hm(-marge)} tard</b>`));
  if(INI){ const hf=horesEntre(0,b.ia)+paradesEntre(0,b.ia+1)+hores(EB.d/1000,EB.u,EB.n), dif=(now-INI)/3600e3-hf;
    set('ritme',`Segons la fitxa (amb el pla ${b.id}) hauries trigat ${hm(hf)} (amb les parades previstes): `+
      (Math.abs(dif)<5/60?'<b>vas al ritme previst</b>':dif>0?`<b class="up">${hm(dif)} més</b>`:`<b style="color:var(--ok)">${hm(-dif)} menys</b>`)); }
}
function plansB(){ return (typeof PLANSB!=='undefined'&&PLANSB[dia])||[]; }
// pla A+: ampliació opcional (es fa només si aneu bé de temps)
function aplus(){ return (typeof APLUS!=='undefined'&&APLUS[dia])||[]; }
function aplusInfo(a,now){ const ia=Math.min(a.ia,R.n-1), ib=Math.min(a.ib,R.n-1), hA=hores(a.km,a.up,a.dn), rest=horesEntre(ib,R.n-1)+paradesEntre(R.cd[ib],R.n-1);
  const w=R.wp.reduce((b,x)=>Math.abs(x.i-ia)<Math.abs(b.i-ia)?x:b,R.wp[0]), wb=R.wp.reduce((b,x)=>Math.abs(x.i-ib)<Math.abs(b.i-ib)?x:b,R.wp[0]);
  return {hA,w,wb,extraKm:a.km-(R.cd[ib]-R.cd[ia])/1000,extraH:hA-horesEntre(ia,ib),lim:+objectiu(now)-(hA+rest+0.25)*3600e3,pas:+sortidaPrevista(now)+(horesEntre(0,ia)+paradesEntre(0,ia))*3600e3}; }
function aplusHtml(now){ return aplus().map(a=>{ const I=aplusInfo(a,now), ok=I.pas<=I.lim;
  return `<div class="pb" style="border-left:4px solid #2e8b57;padding-left:8px;margin-bottom:10px"><b style="color:#2e8b57">Pla ${esc(a.id)} · ampliació opcional</b> <span class="nota">(${esc(a.nom)})</span><br>
    Surt de <b>${esc(lb(I.w))}</b> i torna a la ruta a <b>${esc(lb(I.wb))}</b>: ${a.km.toFixed(1).replace('.',',')} km · +${Math.round(a.up)} / −${Math.round(a.dn)} m · ${hm(I.hA)} (${I.extraH>=0?'+':''}${hm(Math.abs(I.extraH))} més que el pla A).<br>
    Feu-la només si sou a ${esc(lb(I.w))} abans de les <b>${rel(new Date(I.lim))}</b> (pas previst ${rel(new Date(I.pas))}${ok?'':' · <b style="color:var(--ter)">amb l\'horari previst no hi arribeu</b>'}).</div>`; }).join(''); }
function sortidaPrevista(ref){ const d=new Date(ref); const [h,m]=R.r.sortida.split(':'); d.setHours(+h,+m,0,0); return d; }
function objectiu(ref){ const d=new Date(ref); const [h,m]=LIMIT[dia].h.split(':'); d.setHours(+h,+m,0,0); return d; }
// marge de l'hora límit: 1 h 30, o menys si amb aquest retard no s'arriba a l'hora objectiu
function margeLimit(ref){ const arr=+sortidaPrevista(ref)+(horesEntre(0,R.n-1)+paradesEntre(0,R.n-1))*3600e3; return Math.max(0,Math.min(1.5*3600e3,+objectiu(ref)-arr)); }
function limitEn(i,ref){ return +sortidaPrevista(ref)+(horesEntre(0,i)+paradesEntre(0,i))*3600e3+margeLimit(ref); }
// temps de marxa des de la posició actual (E) fins a l'índex i1 del track, per trams
function horesDesE(E,i1){ let h=0;
  for(const x of R.trams){ const b=Math.min(i1,x.ib); if(R.cd[b]<=E.d) continue;
    const a=E.d>R.cd[x.ia]?E:{d:R.cd[x.ia],u:R.cu[x.ia],n:R.cn[x.ia]};
    h+=hores((R.cd[b]-a.d)/1000,Math.max(0,R.cu[b]-a.u),Math.max(0,R.cn[b]-a.n)); }
  return h; }
const nomPunt=k=>k;
// etiqueta visible d'un punt: el nom que hi ha posat l'usuari o, si no, el codi
function lb(w){ return w&&(w.e||w.k)||''; }
function nomCruilla(i){ if(i>=R.n-1) return nomPunt(R.wp[R.wp.length-1].k);
  const w=[...R.wp].reverse().find(x=>x.i<=i), d=R.cd[i]-R.cd[w.i], nm=lb(w);
  return d<60?nm:`${nm} + ${km(d)} km`; }
// ---------- plans B visibles al mapa (un a un; es desa per ruta i dia) ----------
const PBOFF_KEY='petjada-rutes-pboff-'+RUTA.id;
function pbOff(){ try{ return (JSON.parse(localStorage.getItem(PBOFF_KEY))||{})[dia]||[]; }catch(e){ return []; } }
function pintaPbChips(){ const el=$('c-pbs'); if(!el) return; const L=plansB(), off=pbOff();
  el.hidden=M.pb===false||!L.length;
  el.innerHTML=L.map(b=>`<label class="pbchip${off.includes(b.id)?' off':''}"><input type="checkbox" value="${b.id}" ${off.includes(b.id)?'':'checked'}>${b.id}</label>`).join('')+
    (L.length>1?`<button class="pbtots" type="button">${off.length?'Tots':'Cap'}</button>`:'');
  const desa=o=>{ let all={}; try{ all=JSON.parse(localStorage.getItem(PBOFF_KEY))||{}; }catch(e){} all[dia]=o; try{localStorage.setItem(PBOFF_KEY,JSON.stringify(all))}catch(e){} pintaPbChips(); dibuixaMapa(); };
  el.querySelectorAll('input').forEach(i=>i.onchange=()=>desa([...el.querySelectorAll('input:not(:checked)')].map(x=>x.value)));
  const bt=el.querySelector('.pbtots'); if(bt) bt.onclick=()=>desa(off.length?[]:L.map(b=>b.id)); }

// ---------- GPX per descarregar ----------
// GPX amb els punts de pas com a waypoints (TwoNav / Land, Wikiloc, etc.). trks: [{nom,pts,tipus}], wps: [{lat,lon,ele,nom,desc}]
function gpxText(nom,trks,wps){ const e=esc, n=v=>(+v).toFixed(6);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Petjada" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${e(nom)}</name></metadata>\n`+
    (wps||[]).map(w=>`<wpt lat="${n(w.lat)}" lon="${n(w.lon)}">${w.ele!=null?`<ele>${Math.round(w.ele)}</ele>`:''}<name>${e(w.nom)}</name>${w.desc?`<cmt>${e(w.desc)}</cmt><desc>${e(w.desc)}</desc>`:''}<sym>Waypoint</sym></wpt>\n`).join('')+
    trks.map(t=>`<trk><name>${e(t.nom)}</name>${t.tipus?`<type>${e(t.tipus)}</type>`:''}<trkseg>`+t.pts.map(p=>`<trkpt lat="${n(p[0])}" lon="${n(p[1])}">${p[2]!=null?`<ele>${Math.round(p[2])}</ele>`:''}</trkpt>`).join('')+`</trkseg></trk>\n`).join('')+`</gpx>\n`; }
// punts de pas d'un dia en format waypoint: «P3 Castellsapera» i la descripció
function wpsDia(r){ return r.wp.map(w=>{ const p=r.pts[w.i], parts=(w.n||w.k).split(' · '), nom=parts.length>1&&parts[0]===w.k?w.k+' '+parts[1]:parts[0]||w.k;
  return {lat:p[0],lon:p[1],ele:p[2],nom,desc:w.desc||parts.slice(2).join(' · ')}; }); }
window.gpxText=gpxText; window.wpsDia=wpsDia;
function gpxURL(nom,pts,wps){ return URL.createObjectURL(new Blob([gpxText(nom,[{nom,pts}],wps)],{type:'application/gpx+xml'})); }
const nomFitxer=t=>(RUTA.nom+'_'+t).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'_')+'.gpx';
const GPXU={};
function trkLink(b,txt){ const nm=RUTES[dia].curt+(b?' '+b.id:' pla A'), k=dia+'|'+nm;
  if(!GPXU[k]) GPXU[k]=gpxURL(nm,b?b.pts:R.p,b?null:wpsDia(RUTES[dia]));
  return `<a class="trk" href="${GPXU[k]}" download="${nomFitxer(nm)}">⬇ ${esc(txt)} (GPX)</a>`; }

// Un pla B només es recomana si, saltant-se'l, ni amb el pla A ni amb un pla B posterior s'arriba a l'hora objectiu.
function pintaPlansB(E,seg,now){
  if($('trk-dia')&&$('trk-dia').dataset.k!==dia){ $('trk-dia').dataset.k=dia; $('trk-dia').innerHTML=trkLink(null,'Track del dia · pla A'); }
  const L=plansB(); const el=$('pb-llista'); if(!el) return;
  if(!L.length){ el.innerHTML=aplusHtml(now)+'<p class="nota">Sense plans B per a aquest dia.</p>'; return; }
  const objTxt='les '+LIMIT[dia].h; set('pb-obj','objectiu: arribar abans de les '+LIMIT[dia].h);
  const fiA=R.n-1, fiNom=nomPunt(R.wp[R.wp.length-1].k), obj=+objectiu(now), S=ds();
  const enRuta=!!(pos||prova||S.inici), ATUR=5/60;
  const tPlaA=i=>({km:(R.cd[fiA]-R.cd[i])/1000,up:R.cu[fiA]-R.cu[i],dn:R.cn[fiA]-R.cn[i],h:horesEntre(i,fiA)+paradesEntre(R.cd[i],fiA)});
  const tAmbB=b=>{ const hB=hores(b.km,b.up,b.dn); if(b.ib==null) return {km:b.km,up:b.up,dn:b.dn,h:hB};
    const t=tPlaA(b.ib); return {km:b.km+t.km,up:b.up+t.up,dn:b.dn+t.dn,h:hB+t.h}; };
  const tAmbBm=b=>{ const hB=hores(b.km,b.up,b.dn); if(b.ib==null) return {km:b.km,up:b.up,dn:b.dn,h:hB};
    const i=b.ib; return {km:b.km+(R.cd[fiA]-R.cd[i])/1000,up:b.up+R.cu[fiA]-R.cu[i],dn:b.dn+R.cn[fiA]-R.cn[i],h:hB+horesEntre(i,fiA)}; };
  const acabaAlFinal=b=>b.ib!=null||(!!b.fi&&b.fi===fiNom);
  // cadena de decisions: plans B que acaben al final de la ruta
  const chain=L.filter(b=>!b.limitPropi&&acabaAlFinal(b)).sort((x,y)=>x.ia-y.ia);
  const trajecte=(i,j)=>horesEntre(i,j)+paradesEntre(R.cd[i],j);
  const alt=i=>{ let best={h:tPlaA(i).h,via:'el pla A'};
    for(const c of chain) if(c.ia>i){ const h=trajecte(i,c.ia)+ATUR+tAmbB(c).h; if(h<best.h) best={h,via:'el '+c.id}; } return best; };
  const passat=b=>!(S.b&&S.b.id===b.id)&&seg>=b.ia&&b.ia<fiA&&!(b.ia===0&&E.d<100);
  const eta=i=>now+(horesDesE(E,i)+paradesEntre(E.d,i))*3600e3;
  let rec='', recId=null;
  if(enRuta){
    const arrA=eta(fiA);
    if(S.b) rec=`<div class="pbrec ok">Feu el <b>${S.b.id}</b>.</div>`;
    else if(arrA<=obj){ const nx=chain.find(b=>!passat(b));
      rec=`<div class="pbrec ok">Amb el pla A arribeu cap a les <b>${rel(new Date(arrA))}</b>, abans de ${objTxt}: <b>seguiu el pla A</b>.`+
        (nx?` Propera cruïlla: <b>${nomCruilla(nx.ia)}</b> (${nx.id}), cap a les ${rel(new Date(eta(nx.ia)))}.`:'')+`</div>`; }
    else{
      const op=L.filter(b=>!passat(b)&&!b.limitPropi).map(b=>{ const e=eta(b.ia); return {b,eta:e,arr:e+(ATUR+tAmbB(b).h)*3600e3,fi:acabaAlFinal(b)}; });
      const ok=op.filter(o=>o.arr<=obj&&o.fi).sort((x,y)=>y.b.ia-x.b.ia);
      const ara=o=>o.eta-now<3*60e3;
      if(ok.length){ const o=ok[0]; recId=o.b.id;
        rec=`<div class="pbrec">Amb el pla A arribaríeu a les <b>${rel(new Date(arrA))}</b>, després de ${objTxt}. `+(ara(o)?`Agafeu el <b>${o.b.id}</b> ara (${nomCruilla(o.b.ia)}): arribada <b>${rel(new Date(o.arr))}</b>.`:
          `Podeu seguir fins a <b>${nomCruilla(o.b.ia)}</b> (cap a les ${rel(new Date(o.eta))}) i agafar el <b>${o.b.id}</b>: arribada <b>${rel(new Date(o.arr))}</b>.`+(ok.length>1?` <span style="opacity:.85">Abans d'aquesta cruïlla no cal desviar-se.</span>`:''))+`</div>`; }
      else{ const o2=op.filter(o=>o.arr<=obj).sort((x,y)=>x.arr-y.arr)[0];
        if(o2){ recId=o2.b.id; rec=`<div class="pbrec">Amb el pla A arribaríeu a les <b>${rel(new Date(arrA))}</b>. Cap pla B fins al final hi arriba a temps; el <b>${o2.b.id}</b> us porta a <b>${esc(o2.b.fi||'')}</b> a les ${rel(new Date(o2.arr))} (cal transport des d'allà).</div>`; }
        else if(op.length){ const o=op.sort((x,y)=>x.arr-y.arr)[0]; recId=o.b.id;
          rec=`<div class="pbrec">Amb el pla A arribaríeu a les <b>${rel(new Date(arrA))}</b>. Cap pla B us fa arribar abans de ${objTxt}; el que arriba abans és el <b>${o.b.id}</b> (${rel(new Date(o.arr))}). Escurceu parades, valoreu-ho amb el grup i, si cal, truqueu al 112.</div>`; }
        else rec=`<div class="pbrec">Amb el pla A arribaríeu a les <b>${rel(new Date(arrA))}</b>, després de ${objTxt}, i ja no queden plans B per davant: escurceu parades i, si cal, truqueu al 112.</div>`; }
    }
  }
  const fila=(n,t,arr)=>`<tr><td>${n}</td><td>${km(t.km*1000)}</td><td>${Math.round(t.up)}</td><td>${Math.round(t.dn)}</td><td>${hm(t.h)}</td>${arr!==undefined?`<td>${arr}</td>`:''}</tr>`;
  el.innerHTML=aplusHtml(now)+rec+L.map(b=>{
    const alFinal=acabaAlFinal(b), fi=alFinal?fiNom:(b.fi||fiNom), tB=tAmbBm(b), enC=S.b&&S.b.id===b.id, fet=S.desv&&S.desv.id===b.id, ps=passat(b);
    const pas=+sortidaPrevista(now)+(horesEntre(0,b.ia)+paradesEntre(0,b.ia))*3600e3, enCadena=chain.includes(b);
    let dec, lim;
    if(!enCadena){ lim=obj-(ATUR+tAmbB(b).h)*3600e3; dec=`pas previst ${rel(new Date(pas))} · per arribar a ${esc(fi)} abans de ${objTxt}, cal agafar-lo abans de les <b>${rel(new Date(lim))}</b>`; }
    else{ const a=alt(b.ia); lim=obj-a.h*3600e3;
      dec=`pas previst ${rel(new Date(pas))} · <b class="lim">decisió ${rel(new Date(lim))}</b><br><span class="nota">Si hi passeu més tard, agafeu el ${b.id}; abans, saltant-vos-el encara arribeu a temps amb ${a.via}.</span>`; }
    const viu=enRuta&&!ps&&!enC&&!fet, base=viu?eta(b.ia):null;
    const arrB=viu?rel(new Date(base+(ATUR+tAmbB(b).h)*3600e3)):undefined, tA=alFinal?tPlaA(b.ia):null;
    const tAm=tA?{km:tA.km,up:tA.up,dn:tA.dn,h:horesEntre(b.ia,fiA)}:null, arrA=viu&&tA?rel(new Date(base+tA.h*3600e3)):undefined;
    const cls=enC?'ok':fet||ps?'passat':recId===b.id?'alerta':'', st=enC?'en curs':fet?'fet':ps?'cruïlla passada':recId===b.id?'recomanat':'';
    return `<div class="pb ${cls}"><div class="pb-h"><span class="id">${b.id}</span>${esc(b.nom)}${st?`<span class="st">${st}</span>`:''}</div>
      <div class="nota">${esc(b.desc)}</div>
      <div class="sub" style="margin-top:4px">Cruïlla: <b>${nomCruilla(b.ia)}</b> · ${dec}</div>
      <table><thead><tr><th>De la cruïlla a ${esc(fi)}</th><th>km</th><th>D+</th><th>D−</th><th>Marxa</th>${viu?'<th>Arribada</th>':''}</tr></thead><tbody>
      ${fila('Amb el '+b.id,tB,arrB)}${tAm?fila('Seguint el pla A',tAm,arrA):''}</tbody></table>
      ${viu?'':`<div class="nota" style="margin-top:4px">Si l'agafeu a les ${rel(new Date(lim))}: a ${esc(fi)} a les <b>${rel(new Date(lim+(ATUR+tAmbB(b).h)*3600e3))}</b>.</div>`}
      ${b.q?`<div class="pbq">${b.q.corriol?`<span>corriol ${b.q.corriol}%</span>`:''}${b.q.pista?`<span>pista ${b.q.pista}%</span>`:''}${b.q.carretera?`<span>carretera ${b.q.carretera}%</span>`:''}${b.q.plaA?`<span>pla A ${b.q.plaA}%</span>`:''}${b.q.strava_pct!=null?`<span>transitat ${b.q.strava_pct}% (Strava)</span>`:''}<span>pendent màx. ${b.q.pmax}%</span><a href="${b.q.strava}" target="_blank" rel="noopener">Heatmap Strava ↗</a></div>`:''}${b.coment?`<p class="nota" style="margin-top:4px" data-noi18n>🤖 ${esc(b.coment)}</p>`:''}
      <div style="margin-top:6px">${trkLink(b,'Track '+b.id)}</div></div>`;
  }).join('')+`<p class="nota" style="margin-top:6px">Un pla B només es recomana si, saltant-vos-el, ni amb el pla A ni amb un pla B posterior arribaríeu abans de ${objTxt}. «Decisió» = hora més tardana per passar per la cruïlla i saltar-vos-el, comptant les parades previstes i 5 min d'aturada quan s'agafa un pla B. Taules: temps de marxa; «Arribada» des d'on sou ara, amb parades.</p>`;
}


// ---------- Pestanya 112 ----------
const TELS=[
  ['Emergències',[['Emergències (sanitat, bombers, policia)','112',1]]],
  ...((RUTA.tels&&RUTA.tels.length)?[['Telèfons de la zona (generats amb Claude: verifica\'ls)',RUTA.tels.map(t=>[t.nom+(t.nota?' · '+t.nota:''),String(t.tel).replace(/[^0-9+]/g,'')])]]:[]),
  ...(CONF.guiaTel?[['Guia',[[CONF.guiaNom||'Guia',CONF.guiaTel.replace(/[^0-9+]/g,'')]]]]:[])
];
const fmtTel=t=>/^\d{9}$/.test(t)?t.replace(/(\d{3})(\d{2})(\d{2})(\d{2})/,'$1 $2 $3 $4'):t;
function pintaTels(){
  let ext={}; try{ext=JSON.parse(localStorage.getItem('petjada-rutes-ext')||'{}')}catch(e){}
  let h=''; TELS.forEach(([g,ll])=>{ h+=`<tr class="grup"><td colspan="2">${esc(g)}</td></tr>`;
    ll.forEach(([n,t,u])=>{ h+=`<tr><td>${esc(n)}</td><td><a class="${u?'urg':''}" href="tel:${esc(t)}">${esc(fmtTel(t))}</a></td></tr>`; }); });
  if(ext.tel) h+=`<tr class="grup"><td colspan="2">Contacte extern</td></tr><tr><td>${esc(ext.nom||'')}</td><td><a href="tel:${esc(ext.tel.replace(/\s/g,''))}">${esc(ext.tel)}</a></td></tr>`;
  
  $('e-tels').innerHTML=h; $('e-acces').innerHTML=''; if(RUTA.acces){ $('e-acces').innerHTML='<b>Accés amb vehicle:</b> <span data-noi18n></span>'; $('e-acces').lastChild.textContent=RUTA.acces; } $('e-nota-tels').textContent=RUTA.notaTels||''; $('e-ext').value=ext.tel||''; $('e-ext-nom').value=ext.nom||'';
}
// WGS84 → UTM (fus 31N); ETRS89 i WGS84 coincideixen a efectes pràctics
function utm(lat,lon,zona=31){
  const a=6378137,f=1/298.257223563,k0=0.9996,e2=f*(2-f),ep2=e2/(1-e2),r=Math.PI/180;
  const l0=((zona-1)*6-180+3)*r,ph=lat*r,la=lon*r,N=a/Math.sqrt(1-e2*Math.sin(ph)**2),T=Math.tan(ph)**2,C=ep2*Math.cos(ph)**2,A=Math.cos(ph)*(la-l0);
  const M=a*((1-e2/4-3*e2*e2/64-5*e2**3/256)*ph-(3*e2/8+3*e2*e2/32+45*e2**3/1024)*Math.sin(2*ph)+(15*e2*e2/256+45*e2**3/1024)*Math.sin(4*ph)-(35*e2**3/3072)*Math.sin(6*ph));
  const x=k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120)+500000;
  const y=k0*(M+N*Math.tan(ph)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720));
  return [Math.round(x),Math.round(y)];
}
function gms(v,p,n){ const s=v<0?n:p; v=Math.abs(v); const g=Math.floor(v), m=Math.floor((v-g)*60), sg=((v-g)*60-m)*60; return `${g}°${String(m).padStart(2,'0')}'${sg.toFixed(1).padStart(4,'0')}"${s}`; }
function puntsTots(){ const L=[]; for(const k of DIES){ const r=RUTES[k]; r.wp.forEach(w=>{ const p=r.pts[w.i];
  if(L.some(x=>Math.abs(x.lat-p[0])<2e-4&&Math.abs(x.lon-p[1])<2e-4&&x.k===w.k)) return;
  const t=(w.e?w.n.split(' · ').slice(w.n.startsWith(w.k+' · ')?1:0).join(' · '):null)||((INFO[k]||{})[w.k]||{}).titol||w.n.split(' · ').slice(1).join(' · ')||w.n; L.push({k:w.k,n:t.split(' · ')[0].replace(/\s*\((≈|sortida|arribada)\)/g,'').trim(),lat:p[0],lon:p[1],z:p[2],dia:k}); }); } return L; }
function textCoord(){ if(!lastFix) return ''; const [x,y]=utm(lastFix.lat,lastFix.lon), pr=puntMesProper();
  return `Som a ${lastFix.lat.toFixed(5)}, ${lastFix.lon.toFixed(5)} (UTM 31N ${x} ${y})`+(lastFix.alt!=null?`, ${Math.round(lastFix.alt)} m`:'')+(pr?`. A ${pr.d<1000?Math.round(pr.d)+' m':km(pr.d)+' km'} de ${pr.p.k} ${pr.p.n}`:'')+`. Ruta: ${RUTA.nom}.`; }
function puntMesProper(){ if(!lastFix) return null; let b=null; for(const p of puntsTots()){ const d=hav([lastFix.lat,lastFix.lon],[p.lat,p.lon]); if(!b||d<b.d) b={p,d}; } return b; }
function pinta112(){
  if($('v112').hidden) return;
  const el=$('e-on');
  if(!lastFix){ el.innerHTML='<p class="nota">Activa el GPS per veure les coordenades (funciona sense cobertura).</p>'; }
  else{ const [x,y]=utm(lastFix.lat,lastFix.lon), pr=puntMesProper(), edat=Math.round((Date.now()-lastFix.ts)/60000);
    el.innerHTML=`<div class="coord">${lastFix.lat.toFixed(5)}, ${lastFix.lon.toFixed(5)}<small>Graus decimals (WGS84)</small></div>
      <div class="coord" style="margin-top:6px">${gms(lastFix.lat,'N','S')} ${gms(lastFix.lon,'E','O')}<small>Graus, minuts i segons</small></div>
      <div class="coord" style="margin-top:6px">31T ${x} ${y}<small>UTM fus 31N (X, Y)</small></div>
      <p class="sub" style="margin-top:8px">${lastFix.alt!=null?'Alçada GPS '+Math.round(lastFix.alt)+' m · ':''}precisió ±${Math.round(lastFix.acc)} m · ${edat<1?'ara mateix':'fa '+edat+' min'}</p>`+
      (pr?`<p class="sub">Punt més proper: <b>${pr.p.k} ${esc(pr.p.n)}</b> a ${pr.d<1000?Math.round(pr.d)+' m':km(pr.d)+' km'}</p>`:'');
    $('e-sms').href='sms:?body='+encodeURIComponent(textCoord()); }
  if(!$('e-punts').dataset.ok){ $('e-punts').dataset.ok=1;
    $('e-punts').innerHTML='<table class="punts112"><thead><tr><th>Codi</th><th>Punt</th><th>WGS84</th><th>UTM 31N</th><th>Cota</th></tr></thead><tbody>'+
      puntsTots().map(p=>{const [x,y]=utm(p.lat,p.lon); return `<tr><td><b>${p.k}</b></td><td>${esc(p.n)}</td><td>${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</td><td>${x} ${y}</td><td>${Math.round(p.z)} m</td></tr>`;}).join('')+'</tbody></table>'; }
}
document.querySelectorAll('nav.vistes button').forEach(b=>b.onclick=()=>{
  const v=b.dataset.v;
  document.querySelectorAll('nav.vistes button').forEach(x=>x.classList.toggle('on',x===b));
  if(v==='vlib') return; for(const id of ['vruta','vguio','vmet','v112','vlib','vfit','vedit','vconf']){ const e=$(id); if(e) e.hidden=id!==v; } if(v==='vconf'&&window.pintaMem) pintaMem();
  document.querySelector('header .tabs').style.display=(v==='vruta'||v==='vguio')?'':'none';
  window.scrollTo(0,0); if(v==='vguio'&&$('bri-cap').open) pintaBriefing(); if(v==='v112'){ pinta112(); pintaCob(); } if(v==='vmet'){ try{pintaMeteo()}catch(e){} try{pintaAvisos()}catch(e){} pintaPasTots(); if(navigator.onLine) carregaMeteo(false); } });
$('e-gps').onclick=()=>{ gpsOn(); };
$('e-copia').onclick=async()=>{ const t=textCoord(); if(!t){ $('e-copia').textContent='Encara no hi ha posició'; return; }
  try{ await navigator.clipboard.writeText(t); $('e-copia').textContent='Copiat ✓'; }catch(e){ prompt('Copia aquest text:',t); }
  setTimeout(()=>$('e-copia').textContent='Copiar coordenades',2500); };
$('e-sms').onclick=e=>{ if(!lastFix){ e.preventDefault(); gpsOn(); } };
const desaExt=()=>{ try{localStorage.setItem('petjada-rutes-ext',JSON.stringify({nom:$('e-ext-nom').value.trim(),tel:$('e-ext').value.trim()}))}catch(e){} pintaTels(); };
$('e-ext').onchange=desaExt; $('e-ext-nom').onchange=desaExt;
pintaTels();

// ---------- Serveis a prop (OpenStreetMap) i Viquipèdia, si la ruta no té guió de Claude ----------
// Overpass: POST (sense límit de llargada d'adreça), diversos servidors alhora; torna el primer que respongui bé
async function ovQ(q,ms){ const S=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
  const una=async u=>{ const c=new AbortController(), t=setTimeout(()=>c.abort(),ms); try{ const r=await fetch(u,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'content-type':'application/x-www-form-urlencoded'},signal:c.signal}); if(!r.ok) throw new Error(r.status); const j=await r.json(); if(j.remark&&/runtime error|timed out/i.test(j.remark)&&!(j.elements||[]).length) throw new Error('remark'); return j; } finally{ clearTimeout(t); } };
  try{ return await Promise.any(S.map(una)); }catch(e){ await new Promise(r=>setTimeout(r,1500)); return await Promise.any(S.slice(0,2).map(una)); } }
// si la clau de Claude no té saldo o no és vàlida, no la tornem a provar en 12 h (les cerques van directes a les fonts lliures)
const IA_KO='petjada-ia-ko';
const iaKO=()=>{ try{ return Date.now()-(+localStorage.getItem(IA_KO)||0)<12*3600e3; }catch(e){ return false; } };
const fT=async(u,ms,opt={})=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{return await fetch(u,{...opt,signal:c.signal});}finally{clearTimeout(t);}};
const SERV_KEY='petjada-ruta-serveis2-'+RUTA.id, WIKI_KEY='petjada-ruta-wiki-'+(window.LANG||'ca')+'-'+RUTA.id;
const SERV_TIPUS=[['hosp','Hospitals',3],['cap','CAP i centres de salut',3],['farm','Farmàcies',2],['pol','Policia',2],['taxi','Taxis',3],['info','Oficines de turisme',2],['ref','Refugis guardats',2]];
function tipusServei(t){ const a=t.amenity, hc=t.healthcare;
  if(a==='hospital'||hc==='hospital') return 'hosp'; if(a==='clinic'||a==='doctors'||hc==='centre'||hc==='clinic'||hc==='doctor') return /\bCAP\b|consultori|centre (de )?salut|atenci[óo] prim|ambulatori|centro de salud|urg[eè]nci/i.test(t.name||'')?'cap':null;
  if(a==='pharmacy') return 'farm'; if(a==='police') return 'pol'; if(a==='taxi'||t.taxi==='yes'||/taxi/i.test(t.name||'')) return (/taxi/i.test(t.name||'')||t.phone||t['contact:phone'])?'taxi':null;
  if(t.tourism==='information') return 'info'; if(t.tourism==='alpine_hut') return 'ref'; return null; }
function puntsRuta(){ const P=[]; RUTA.dies.forEach(d=>{ const p=d.pts; [p[0],p[Math.floor(p.length/2)],p[p.length-1]].forEach(q=>P.push([q[0],q[1]])); }); return P; }
async function carregaServeis(){
  let c=null; try{c=JSON.parse(localStorage.getItem(SERV_KEY)||'null')}catch(e){}
  if(c) pintaServeis(c);
  if(!navigator.onLine||(c&&Date.now()-c.ts<30*864e5)) return;
  const P=puntsRuta(), a=P[0], around=(r)=>P.map(q=>`(around:${r},${q[0].toFixed(5)},${q[1].toFixed(5)})`);
  const sel=(f,r)=>around(r).map(x=>`nwr${f}${x};`).join('');
  const q=`[out:json][timeout:40];(${sel('["amenity"="hospital"]',45000)}${sel('["healthcare"="hospital"]',45000)}${sel('["amenity"~"^(clinic|doctors)$"]',20000)}${sel('["healthcare"~"^(centre|clinic)$"]',20000)}${sel('["amenity"~"^(pharmacy|police|taxi)$"]',15000)}${sel('["tourism"="information"]["information"="office"]',15000)}${sel('["tourism"="alpine_hut"]',10000)});out center tags;`;
  for(const ep of ['https://overpass-api.de/api/interpreter']){
    try{ const r=await fT(ep,25000,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'}}); if(!r.ok) continue;
      const j=await r.json(), vist=new Set(), L=[];
      for(const e of j.elements||[]){ const t=e.tags||{}, k=tipusServei(t); if(!k||!t.name) continue;
        const lat=e.lat??(e.center&&e.center.lat), lon=e.lon??(e.center&&e.center.lon); if(lat==null) continue;
        const id=k+'|'+t.name.toLowerCase(); if(vist.has(id)) continue; vist.add(id);
        const d=Math.min(...P.map(p=>hav(p,[lat,lon])));
        L.push({k,nom:t.name,tel:(t.phone||t['contact:phone']||'').split(';')[0].trim(),lloc:t['addr:city']||t['addr:place']||'',urg:t.emergency==='yes',lat,lon,d:Math.round(d)}); }
      c={ts:Date.now(),L}; try{localStorage.setItem(SERV_KEY,JSON.stringify(c))}catch(e){} pintaServeis(c); return;
    }catch(e){}
  }
  // alternativa: Nominatim (cerques petites, una per segon)
  try{ const lat=P.map(p=>p[0]), lon=P.map(p=>p[1]), L=[], vist=new Set();
    const vb=m=>`${Math.min(...lon)-m},${Math.max(...lat)+m*.75},${Math.max(...lon)+m},${Math.min(...lat)-m*.75}`;
    const Q=[['amenity=hospital',.45],['amenity=clinic',.22],['amenity=doctors',.22],['amenity=pharmacy',.15],['amenity=police',.2],['amenity=taxi',.2],['q=tourist+information',.15],['q=alpine+hut',.12]];
    for(const [q,m] of Q){ try{ const r=await fT(`https://nominatim.openstreetmap.org/search?${q}&viewbox=${vb(m)}&bounded=1&format=jsonv2&extratags=1&addressdetails=1&limit=40&accept-language=${window.LANG||'ca'}`,15000); if(r.ok){
        for(const e of await r.json()){ const t={...(e.extratags||{}),name:e.name,[e.category]:e.type}; const k=tipusServei(t); if(!k||!e.name) continue;
          const id=k+'|'+e.name.toLowerCase(); if(vist.has(id)) continue; vist.add(id); const ll=[+e.lat,+e.lon];
          const ad=e.address||{}; L.push({k,nom:e.name,tel:(t.phone||t['contact:phone']||'').split(';')[0].trim(),lloc:ad.town||ad.village||ad.city||ad.municipality||'',urg:t.emergency==='yes',lat:ll[0],lon:ll[1],d:Math.round(Math.min(...P.map(p=>hav(p,ll))))}); } } }catch(e){}
      await new Promise(ok=>setTimeout(ok,1100)); }
    if(L.length){ c={ts:Date.now(),L}; try{localStorage.setItem(SERV_KEY,JSON.stringify(c))}catch(e){} pintaServeis(c); return; }
  }catch(e){}
  if(!c) set('e-serveis','<p class="nota">No s\'han pogut carregar ara (cal cobertura). Es tornarà a provar en obrir l\'app.</p>');
}
function pintaServeis(c){
  let h='<table class="tels">';
  SERV_TIPUS.forEach(([k,nom,n])=>{ let L=c.L.filter(x=>x.k===k).sort((a,b)=>(k==='hosp'?(b.urg-a.urg):0)||a.d-b.d).slice(0,n); if(!L.length) return;
    h+=`<tr class="grup"><td colspan="2">${nom}</td></tr>`+L.map(x=>`<tr><td>${esc(x.nom)}${x.urg?' · <b>urgències</b>':''}<br><small class="nota">${x.lloc?esc(x.lloc)+' · ':''}a ${km(x.d)} km de la ruta · <a href="https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lon}" target="_blank" rel="noopener" style="background:none;border:0;padding:0;color:inherit;text-decoration:underline;font-weight:400">com arribar-hi</a></small></td><td>${x.tel?`<a href="tel:${esc(x.tel.replace(/[^0-9+]/g,''))}">${esc(fmtTel(x.tel.replace(/[^0-9+]/g,'').replace(/^\+34/,'')))}</a>`:'<small class="nota">sense tel.</small>'}</td></tr>`).join(''); });
  h+='</table><p class="nota" style="margin-top:6px">Dades d\'OpenStreetMap (© col·laboradors d\'OSM), consultades el '+new Date(c.ts).toLocaleDateString((window.LOC||'ca-ES'))+'. Poden faltar serveis o telèfons: verifica-ho abans de la sortida, sobretot l\'horari d\'urgències dels CAP el dia de la ruta. Distància en línia recta.</p>';
  set('e-serveis',h);
}
async function carregaWiki(){
  const te=Object.values(RUTA.info||{}).some(o=>o&&Object.keys(o).length);
  $('sec-sense-guio').hidden=te; if(te) return;
  let c=null; try{c=JSON.parse(localStorage.getItem(WIKI_KEY)||'null')}catch(e){}
  if(c){ pintaWiki(c); return; }
  if(!navigator.onLine) return;
  const pts=[]; RUTA.dies.forEach((d,di)=>d.wp.forEach(w=>pts.push({dia:di,k:w.k,n:w.n,ll:d.pts[w.i]})));
  const per={}, ids=new Set();
  for(const p of pts.slice(0,30)){ try{ const r=await fT(`https://${window.LANG||'ca'}.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${p.ll[0]}|${p.ll[1]}&gsradius=2500&gslimit=4&format=json&origin=*`,12000);
      const j=await r.json(); per[p.dia+'|'+p.k]=(j.query&&j.query.geosearch||[]).map(g=>{ids.add(g.pageid);return {id:g.pageid,t:g.title,d:g.dist};}); }catch(e){} }
  const ex={}, L=[...ids];
  for(let i=0;i<L.length;i+=20){ try{ const r=await fT(`https://${window.LANG||'ca'}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=2&exlimit=20&pageids=${L.slice(i,i+20).join('|')}&format=json&origin=*`,15000);
      const j=await r.json(); Object.values(j.query&&j.query.pages||{}).forEach(p=>ex[p.pageid]=(p.extract||'').trim()); }catch(e){} }
  c={ts:Date.now(),punts:pts.map(p=>({dia:p.dia,k:p.k,n:p.n,art:(per[p.dia+'|'+p.k]||[]).map(a=>({...a,x:ex[a.id]||''}))}))};
  try{localStorage.setItem(WIKI_KEY,JSON.stringify(c))}catch(e){} pintaWiki(c);
}
let WIKI=null;
function wikiPerPunt(c){ // cada article, al punt més proper
  const best={}; c.punts.forEach((p,i)=>p.art.forEach(a=>{ if(a.x&&(!best[a.id]||a.d<best[a.id].d)) best[a.id]={i,d:a.d}; }));
  return c.punts.map((p,i)=>({...p,art:p.art.filter(a=>a.x&&best[a.id]&&best[a.id].i===i)}));
}
function pintaWiki(c){
  WIKI=wikiPerPunt(c); pintaGuioAra();
  set('wiki-punts', WIKI.map(p=>{ const A=p.art;
    return `<details class="det"><summary>${RUTA.dies.length>1?'Dia '+(p.dia+1)+' · ':''}${esc(p.n||p.k)}</summary>${A.length?'<ul>'+A.map(a=>`<li><b>${esc(a.t)}</b> <small class="nota">(${km(a.d)} km)</small>: ${esc(a.x)} <a href="https://${window.LANG||'ca'}.wikipedia.org/?curid=${a.id}" target="_blank" rel="noopener">Viquipèdia</a></li>`).join('')+'</ul>':'<p class="nota">No hi ha articles de la Viquipèdia a menys de 2,5 km.</p>'}</details>`; }).join('')+
    '<p class="nota" style="margin-top:6px">Fet sol per l\'app amb la Viquipèdia en català (CC BY-SA): llocs a menys de 2,5 km de cada punt. Contrasta-ho abans d\'explicar-ho. Si a «Rutes» poses una clau d\'API de Claude, l\'app hi afegeix sola el guió complet (fils conductors, zona i telèfons verificats) en crear cada ruta.</p>');
}

// ---------- Notes del guia i info del web per a cada punt ----------
const NP_KEY='petjada-ruta-notes-'+RUTA.id;
function npLlegeix(){ try{ const r=carregaRutaG(RUTA.id); if(r&&r.notesPunts) return r.notesPunts; }catch(e){} try{ return JSON.parse(localStorage.getItem(NP_KEY))||{}; }catch(e){ return {}; } }
function npDesa(o){ try{ localStorage.setItem(NP_KEY,JSON.stringify(o)); }catch(e){} try{ const r=carregaRutaG(RUTA.id); if(r){ r.notesPunts=o; desaRutaG(r); } }catch(e){} }
const npPunts=()=>{ const L=[]; RUTA.dies.forEach((d,di)=>d.wp.forEach(w=>L.push({id:di+'|'+w.k,dia:di,k:w.k,n:w.n,ll:d.pts[w.i]}))); return L; };
function npHtmlInfo(x){ if(!x) return '<p class="nota">Encara no hi ha info del web.</p>';
  return `<p style="margin:4px 0">${esc(x.resum||'')}</p>`+(x.fonts&&x.fonts.length?`<p class="nota" style="margin:2px 0">Fonts: ${x.fonts.slice(0,4).map(f=>`<a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.t||f.u.replace(/^https?:\/\/(www\.)?/,'').split('/')[0])}</a>`).join(' · ')}</p>`:'')+`<p class="nota" style="margin:2px 0">${esc(x.via||'')} · ${x.ts?new Date(x.ts).toLocaleDateString('ca-ES'):''}. Contrasta-ho abans d'explicar-ho.</p>`; }
// nom editable: es manté el codi (P7 · …) i es canvia la resta
const npWp=id=>{ const [di,k]=id.split('|'); return RUTA.dies[+di].wp.find(w=>w.k===k); };
function npNomEd(p){ const w=npWp(p.id), n=w?w.n:p.n; return n.startsWith(p.k+' · ')?n.slice(p.k.length+3):n; } // (el nom que es veu: lb)
function npCanviaNom(id,v){ const w=npWp(id); if(!w) return; const k=id.split('|')[1], esP=/^P\d+[a-z]?$/.test(k);
  const nou=esP?k+' · '+v:v, et=esP?k+' '+v:v;
  w.n=nou; w.e=et; const r=carregaRutaG(RUTA.id)||RUTA; r.nomsPunts=Object.assign(r.nomsPunts||{},{[id]:{n:nou,e:et}}); RUTA.nomsPunts=r.nomsPunts;
  const [di]=id.split('|'); if(r.dies&&r.dies[+di]){ const ww=r.dies[+di].wp.find(x=>x.k===k); if(ww){ ww.n=nou; ww.e=et; } } desaRutaG(r);
  pintaNotes(); try{ R.trams.forEach((x,j)=>{ x.de=R.wp[j].n; x.a=R.wp[j+1].n; }); }catch(e){} try{ render(); }catch(e){} try{ dibuixaMapa(); }catch(e){} $('np-log').textContent='Nom desat: '+nou; }
function pintaNotes(){ const o=npLlegeix(), el=$('np-punts'); if(!el) return;
  el.innerHTML=npPunts().map(p=>{ const c=o[p.id]||{}; return `<details class="det" data-id="${esc(p.id)}"><summary>${RUTA.dies.length>1?'Dia '+(p.dia+1)+' · ':''}${esc(p.n||p.k)}${c.nota?' ✎':''}${c.web?' 🌐':''}</summary>
    <label class="nota">Nom del punt</label><input class="np-n" value="${esc(npNomEd(p))}" style="width:100%;font:inherit;font-weight:600;border:1px solid #d9d3c6;border-radius:8px;padding:7px;margin-bottom:6px">
    <label class="nota">Les meves notes</label><textarea class="np-t" rows="3" style="width:100%;font:inherit;border:1px solid #d9d3c6;border-radius:8px;padding:8px" placeholder="Què vull explicar aquí, anècdotes, avisos, preguntes per als clients…">${esc(c.nota||'')}</textarea>
    <div class="np-w">${npHtmlInfo(c.web)}</div><div class="botons"><button class="btn s np-b">Buscar info al web d'aquest punt</button></div></details>`; }).join('');
  el.querySelectorAll('details').forEach(d=>{ const id=d.dataset.id;
    d.querySelector('.np-n').onchange=e=>{ const v=e.target.value.trim(); if(!v) return; npCanviaNom(id,v); };
    d.querySelector('.np-t').oninput=e=>{ const o=npLlegeix(); o[id]=o[id]||{}; o[id].nota=e.target.value; npDesa(o); pintaGuioAra(); };
    d.querySelector('.np-b').onclick=async()=>{ const b=d.querySelector('.np-b'); b.disabled=true; b.textContent='Buscant…'; try{ await npBusca([npPunts().find(p=>p.id===id)]); }catch(e){ $('np-log').textContent='Error: '+e.message; } b.disabled=false; pintaNotes(); el.querySelector(`details[data-id="${CSS.escape(id)}"]`).open=true; }; });
}
// cerca: amb la clau de Claude, al web (diverses fonts); sense clau, Viquipèdia en diversos idiomes i Wikidata
function npPrompt(zona,llista){ return `Ets un guia de muntanya que prepara què explicarà als clients en una sortida de senderisme: ${zona}. Per a cada punt de la llista, busca al web (no només a la Viquipèdia: webs de parcs naturals, ajuntaments, centres excursionistes, patrimoni, geologia, fauna i flora, història local) i escriu en català un resum breu (3-4 frases) del que té d'interès per explicar-ho al punt: història, patrimoni, natura, geologia, paisatge, curiositats o llegendes. Si el punt és genèric (un coll, una cruïlla), parla del que s'hi veu o de l'entorn proper. No t'inventis res: si no trobes res fiable, digues-ho en una frase.
Punts (JSON): ${JSON.stringify(llista)}
Respon NOMÉS amb un JSON així: {"<id>":{"resum":"...","fonts":[{"t":"títol curt","u":"https://..."}]}}`; }
async function npBusca(pts){ const lg=t=>{ $('np-log').textContent=t; }; if(!navigator.onLine) throw new Error('cal connexió');
  const o=npLlegeix(), P=paisRuta(), zona=RUTA.nom+(P.id!=='mon'?' ('+P.nom+')':'');
  let avisIA='';
  if(window.teClauIA&&teClauIA()&&!iaKO()) try{
    for(let i=0;i<pts.length;i+=6){ const tr=pts.slice(i,i+6); lg(`Buscant al web amb Claude (${i+1}-${i+tr.length} de ${pts.length})…`);
      const llista=tr.map(p=>({id:p.id,nom:p.n,lat:+p.ll[0].toFixed(5),lon:+p.ll[1].toFixed(5),alcada:Math.round(p.ll[2]||0)}));
      const prompt=npPrompt(zona,llista);
      const j=await cridaClaude([{role:'user',content:prompt}],[{type:'web_search_20250305',name:'web_search',max_uses:Math.min(15,tr.length*3)}],6000);
      const txt=(j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join(''), m=txt.match(/\{[\s\S]*\}/); let r={}; try{ r=JSON.parse(m?m[0]:'{}'); }catch(e){}
      tr.forEach(p=>{ const x=r[p.id]; if(!x) return; o[p.id]=o[p.id]||{}; o[p.id].web={resum:x.resum,fonts:(x.fonts||[]).filter(f=>/^https?:/.test(f.u||'')),via:'Cerca al web amb Claude',ts:Date.now()}; });
      npDesa(o); }
    lg('Fet. Revisa els resums abans d\'explicar-los.'); return; }
  catch(e){ // saldo, clau no vàlida…: no la tornem a provar en 12 h i seguim sense Claude, sense espantar
    if(/saldo|credit|vàlida|valid|clau|401|403/i.test(e.message)) try{ localStorage.setItem(IA_KO,Date.now()); }catch(x){}
    avisIA='(Sense Claude: '+e.message.split(/[.(]/)[0].trim().toLowerCase()+'.) '; }
  // fonts lliures: Viquipèdia (català, castellà, anglès i l'idioma del país), Viquiviatges i OpenStreetMap — tot en paral·lel
  const idiomes=[...new Set(['ca','es','en',({fr:'fr',ch:'de',at:'de',de:'de',it:'it',si:'sl',pt:'pt',no:'no',gr:'el',tr:'tr'})[P.id]].filter(Boolean))];
  const jget=(u,ms)=>fT(u,ms).then(r=>r.ok?r.json():{}).catch(()=>({}));
  const osmP=ovQ('[out:json][timeout:25];('+pts.map(p=>`nwr(around:250,${p.ll[0]},${p.ll[1]})["name"]["description"];nwr(around:250,${p.ll[0]},${p.ll[1]})["name"]["heritage"];nwr(around:250,${p.ll[0]},${p.ll[1]})["name"]["historic"];`).join('')+');out center tags;',30000)
    .then(oj=>(oj.elements||[]).map(e=>({t:e.tags||{},ll:e.lat!=null?[e.lat,e.lon]:e.center?[e.center.lat,e.center.lon]:null})).filter(e=>e.ll)).catch(()=>[]);
  const HIST={farm:'mas antic',castle:'castell',ruins:'ruïnes',wayside_cross:'creu de terme',wayside_shrine:'capelleta',monument:'monument',memorial:'memorial',archaeological_site:'jaciment arqueològic',building:'edifici històric',tower:'torre',church:'església',chapel:'capella',monastery:'monestir',bridge:'pont antic',mine:'mina antiga',kiln:'forn antic',charcoal_pile:'sitja de carboners',lime_kiln:'forn de calç',boundary_stone:'fita'};
  let fets=0, ambInfo=0;
  const unPunt=async p=>{ const trob=[];
    const [vgs,wps]=await Promise.all([
      Promise.all(['ca','es','en'].map(l=>jget(`https://${l}.wikivoyage.org/w/api.php?action=query&generator=geosearch&ggscoord=${p.ll[0]}|${p.ll[1]}&ggsradius=1000&ggslimit=1&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=2&format=json&origin=*`,10000).then(g=>({l,g})))),
      Promise.all(idiomes.map(l=>jget(`https://${l}.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${p.ll[0]}|${p.ll[1]}&ggsradius=1500&ggslimit=3&prop=extracts|coordinates|info&inprop=url&exintro=1&explaintext=1&exsentences=3&format=json&origin=*`,12000).then(g=>({l,g}))))]);
    for(const {l,g} of vgs){ const a=Object.values(g.query&&g.query.pages||{}).find(a=>a.extract&&a.extract.length>40); if(a){ trob.push({t:a.title,x:a.extract.trim(),u:a.fullurl,d:900,l:l+' · Viquiviatges',vg:1}); break; } }
    for(const {l,g} of wps) Object.values(g.query&&g.query.pages||{}).forEach(a=>{ if(a.extract&&!trob.some(t=>t.t===a.title)) trob.push({t:a.title,x:a.extract.trim(),u:a.fullurl,d:a.coordinates?hav([p.ll[0],p.ll[1]],[a.coordinates[0].lat,a.coordinates[0].lon]):9e9,l}); });
    (await osmP).filter(e=>hav([p.ll[0],p.ll[1]],e.ll)<250).slice(0,2).forEach(e=>{ const tg=e.t, nm=tg['name:ca']||tg.name, ds=tg['description:ca']||tg.description||'';
      const tip=tg.historic?(HIST[tg.historic]||'element històric'):tg.heritage?'patrimoni protegit':''; const x=[ds,tip].filter(Boolean).join(' · ');
      if(x&&!trob.some(t=>t.t===nm)) trob.push({t:nm,x:x.endsWith('.')?x:x+'.',u:`https://www.openstreetmap.org/?mlat=${e.ll[0]}&mlon=${e.ll[1]}#map=18/${e.ll[0]}/${e.ll[1]}`,d:hav([p.ll[0],p.ll[1]],e.ll),l:'OpenStreetMap',osm:1}); });
    trob.sort((a,b)=>a.d-b.d); const sel=trob.filter(x=>!x.vg).slice(0,2).concat(trob.filter(x=>x.vg).slice(0,1));
    if(sel.length){ ambInfo++; o[p.id]=o[p.id]||{}; o[p.id].web={resum:sel.map(a=>`${a.t}: ${a.x}`).join(' '),fonts:sel.map(a=>({t:(a.osm||a.vg?a.l:'Viquipèdia ('+a.l+')')+' · '+a.t,u:a.u})),via:'Viquipèdia, Viquiviatges i OpenStreetMap (cerca automàtica sense Claude)',ts:Date.now()}; }
    fets++; lg(avisIA+`Buscant info (${fets} de ${pts.length})…`); };
  lg(avisIA+`Buscant info (0 de ${pts.length})…`);
  for(let i=0;i<pts.length;i+=4) await Promise.all(pts.slice(i,i+4).map(unPunt));
  npDesa(o);
  lg(avisIA+(ambInfo?`Fet: info trobada per a ${ambInfo} de ${pts.length} punts (Viquipèdia, Viquiviatges i OpenStreetMap). Revisa-la abans d'explicar-la.`:'No he trobat info a prop d\'aquests punts. Torna-ho a provar més tard o escriu les teves notes.')); }
// sense clau d'API: amb el xat de Claude (pla Pro/Max) copiant i enganxant
$('np-xat').onclick=async()=>{ const P=paisRuta(), zona=RUTA.nom+(P.id!=='mon'?' ('+P.nom+')':'');
  const llista=npPunts().map(p=>({id:p.id,nom:p.n,lat:+p.ll[0].toFixed(5),lon:+p.ll[1].toFixed(5),alcada:Math.round(p.ll[2]||0)}));
  const t=npPrompt(zona,llista); let ok=false; try{ await navigator.clipboard.writeText(t); ok=true; }catch(e){}
  $('np-xat-box').hidden=false; if(!ok){ $('np-xat-p').value=t; $('np-xat-p').hidden=false; }
  $('np-log').textContent=ok?'Petició copiada. Obre el xat de Claude, enganxa-la i envia-la; quan respongui, copia la resposta i enganxa-la aquí sota.':'Copia el text de la petició (aquí sota), enganxa\'l al xat de Claude i després enganxa la resposta.'; };
$('np-xat-desa').onclick=()=>{ const txt=$('np-xat-r').value, m=txt.match(/\{[\s\S]*\}/); let r=null; try{ r=JSON.parse(m?m[0]:''); }catch(e){}
  if(!r){ $('np-log').textContent='No he entès la resposta: ha de ser el bloc JSON que torna Claude (comença per { i acaba per }). Copia-la sencera.'; return; }
  const o=npLlegeix(); let n=0; npPunts().forEach(p=>{ const x=r[p.id]; if(!x||!x.resum) return; o[p.id]=o[p.id]||{}; o[p.id].web={resum:x.resum,fonts:(x.fonts||[]).filter(f=>/^https?:/.test(f.u||'')),via:'Cerca al web amb el xat de Claude',ts:Date.now()}; n++; });
  npDesa(o); pintaNotes(); $('np-xat-r').value=''; $('np-xat-box').hidden=true; $('np-log').textContent=`Desada la info de ${n} punts. Revisa-la abans d'explicar-la.`; };
$('np-tots').onclick=async()=>{ const b=$('np-tots'); b.disabled=true; try{ await npBusca(npPunts()); }catch(e){ $('np-log').textContent='Error: '+e.message; } b.disabled=false; pintaNotes(); };
pintaNotes();
carregaServeis(); carregaWiki();
window.addEventListener('online',()=>{ carregaServeis(); carregaWiki(); });

// ---------- Briefing (guió per a l'inici, a partir de les dades de la ruta) ----------
const BRI_KEY='petjada-ruta-bri-'+RUTA.id;
function briDades(){ try{return JSON.parse(localStorage.getItem(BRI_KEY))||{}}catch(e){return {}} }
function briDesa(d){ try{localStorage.setItem(BRI_KEY,JSON.stringify(d))}catch(e){} }
// sortida i posta del sol (hora local del mòbil) per a una data i un lloc
function solHores(dataStr,lat,lon){ if(!dataStr) return null; const d=new Date(dataStr+'T12:00');
  const N=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5), r=Math.PI/180, lh=lon/15;
  const calc=rise=>{ const t=N+((rise?6:18)-lh)/24, M=0.9856*t-3.289; let L=(M+1.916*Math.sin(M*r)+0.020*Math.sin(2*M*r)+282.634)%360;
    let RA=(Math.atan(0.91764*Math.tan(L*r))/r+360)%360; RA=(RA+Math.floor(L/90)*90-Math.floor(RA/90)*90)/15;
    const sd=0.39782*Math.sin(L*r), cd=Math.cos(Math.asin(sd)), ch=(Math.cos(90.833*r)-sd*Math.sin(lat*r))/(cd*Math.cos(lat*r));
    if(ch>1||ch<-1) return null; let H=(rise?360-Math.acos(ch)/r:Math.acos(ch)/r)/15;
    const UT=((H+RA-0.06571*t-6.622-lh)%24+24)%24, x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),0,0)+UT*3600e3);
    return rel(x); };
  return {surt:calc(true),posta:calc(false)}; }
function resumDia(k){ const q=prepara(k), keep=dia; dia=k; const keepR=R; R=q;
  const h=horesEntre(0,q.n-1), hp=paradesEntre(0,q.n-1), tp=textParades(); R=keepR; dia=keep;
  let zmax=-1e9, imax=0; q.wp.forEach(w=>{ const z=q.p[w.i][2]; if(z>zmax){zmax=z; imax=w.i;} });
  const top=q.wp.find(w=>w.i===imax);
  return {km:q.cd[q.n-1]/1000,up:q.cu[q.n-1],dn:q.cn[q.n-1],h,hp,tp,ini:q.wp[0],fi:q.wp[q.wp.length-1],top,zmax,q,sortida:RUTES[k].sortida}; }
function sumaHora(hh,h){ const [a,b]=hh.split(':').map(Number), t=Math.round(a*60+b+h*60); return Math.floor(t/60)%24+':'+String(t%60).padStart(2,'0'); }

// el briefing és un desplegable dins de «Què explicarem?»; es recorda si estava obert
{ const bc=$('bri-cap'); try{ bc.open=localStorage.getItem('petjada-bri-obert')==='1'; }catch(e){} bc.addEventListener('toggle',()=>{ try{ localStorage.setItem('petjada-bri-obert',bc.open?'1':'0'); }catch(e){} if(bc.open) pintaBriefing(); }); }
// ---------- Briefing: on som (comarca, municipi, espai protegit, serra) i què ens envolta (N, E, S, O), amb OpenStreetMap ----------
let BRI_AUTO=false;
async function briAuto(forca){ if(BRI_AUTO) return; BRI_AUTO=true; const st=t=>{ const n=$('bri-auto-n'); if(n) n.textContent=t; };
  try{ if(!navigator.onLine) throw new Error('cal connexió');
    // sempre sobre la ruta (no sobre on és el mòbil): centre de la ruta i punts d'inici, mig i final
    const P=DIES.flatMap(k=>RUTES[k].pts), A=P[0], Z=P[P.length-1], Mg=P[Math.floor(P.length/2)];
    let mnA=90,mxA=-90,mnO=180,mxO=-180; P.forEach(p=>{ mnA=Math.min(mnA,p[0]); mxA=Math.max(mxA,p[0]); mnO=Math.min(mnO,p[1]); mxO=Math.max(mxO,p[1]); });
    const la=(mnA+mxA)/2, lo=(mnO+mxO)/2;
    st(`Analitzant la zona de la ruta (${la.toFixed(3)}, ${lo.toFixed(3)})…`);
    const q=`[out:json][timeout:25];(is_in(${A[0]},${A[1]});is_in(${Mg[0]},${Mg[1]});is_in(${Z[0]},${Z[1]});)->.a;(area.a["boundary"~"^(protected_area|national_park)$"]["name"];area.a["leisure"="nature_reserve"]["name"];area.a["natural"~"^(mountain_range|massif)$"]["name"];)->.p;.p out tags;
(node(around:15000,${la},${lo})["natural"="peak"]["name"]["ele"];node(around:20000,${la},${lo})["place"~"^(city|town)$"]["name"];node(around:8000,${la},${lo})["place"="village"]["name"];way(around:4000,${A[0]},${A[1]})["natural"~"^(ridge|mountain_range)$"]["name"];way(around:4000,${Mg[0]},${Mg[1]})["natural"~"^(ridge|mountain_range)$"]["name"];node(around:12000,${la},${lo})["natural"="mountain_range"]["name"];);out center tags;`;
    // les dues consultes alhora; servidors d'Overpass en paral·lel (el primer que respongui)
    const nomP=fetchT(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&addressdetails=1&accept-language=ca&lat=${A[0]}&lon=${A[1]}`,15000).then(r=>r.json()).catch(()=>({}));
    const ovP=ovQ(q,35000).catch(()=>({elements:[],ko:1}));
    const [nj,oj]=await Promise.all([nomP,ovP]); const ad=nj.address||{}, els=oj.elements||[];
    const muni=ad.city||ad.town||ad.village||ad.municipality||ad.hamlet||'', com=ad.county||'', prov=ad.province||ad.state_district||'', reg=ad.state||ad.region||'', pais=ad.country||'';
    const tg=e=>e.tags||{}, nom=e=>tg(e)['name:ca']||tg(e).name;
    const esp=[...new Set(els.filter(e=>e.type==='area'&&(/protected_area|national_park/.test(tg(e).boundary||'')||tg(e).leisure==='nature_reserve')).map(nom))];
    const serres=[...new Set(els.filter(e=>(e.type==='area'||e.type==='way'||e.type==='node')&&/mountain_range|massif|ridge/.test(tg(e).natural||'')).map(nom))].slice(0,3);
    const capes=[pais,reg,prov&&prov!==reg?'província de '+prov:'',com?(/^(comarca|el |la |les |l')/i.test(com)?com:'comarca: '+com):'',muni?'municipi de '+muni:''].filter(Boolean);
    const onTxt=[capes.join(' › '),serres.length?'Serra / massís: '+serres.join(', '):'',esp.length?'Espai protegit: '+esp.join(', '):oj.ko?'':'Espai protegit: no n\'he trobat cap (comprova-ho)'].filter(Boolean).join('\n');
    // 3) el que ens envolta: per a cada punt cardinal, el cim més alt i el poble més important
    const rb=(a,b)=>{ const f1=la*Math.PI/180, f2=a*Math.PI/180, dl=(b-lo)*Math.PI/180; return (Math.atan2(Math.sin(dl)*Math.cos(f2),Math.cos(f1)*Math.sin(f2)-Math.sin(f1)*Math.cos(f2)*Math.cos(dl))*180/Math.PI+360)%360; };
    const sector=br=>br>=315||br<45?'N':br<135?'E':br<225?'S':'O', pos=e=>e.lat!=null?[e.lat,e.lon]:e.center?[e.center.lat,e.center.lon]:null;
    const kmT=d=>d<1000?Math.round(d)+' m':(d/1000).toFixed(d<10000?1:0).replace('.',',')+' km';
    const pes={city:3,town:2,village:1}, R4={N:[],E:[],S:[],O:[]};
    const dRuta=q=>{ let m=1e12; for(let i=0;i<P.length;i+=5){ const d=hav(P[i],q); if(d<m) m=d; } return m; };
    const cims=els.filter(e=>tg(e).natural==='peak'&&pos(e)).map(e=>{ const q=pos(e), d=hav([la,lo],q); return {t:'cim',n:nom(e),ele:parseFloat(String(tg(e).ele).replace(',','.'))||0,d,dr:dRuta(q),s:sector(rb(q[0],q[1]))}; }).filter(c=>c.dr>600);
    const pobles=els.filter(e=>tg(e).place&&pos(e)).map(e=>{ const q=pos(e), d=hav([la,lo],q); return {t:'poble',n:nom(e),w:pes[tg(e).place]||0,pop:+tg(e).population||0,d,s:sector(rb(q[0],q[1]))}; }).filter(c=>c.d>500&&c.n!==muni);
    ['N','E','S','O'].forEach(c=>{ const cm=cims.filter(x=>x.s===c).sort((a,b)=>(b.ele-b.d/200)-(a.ele-a.d/200))[0];
      const pb=pobles.filter(x=>x.s===c).sort((a,b)=>(b.w*10+Math.log10(b.pop+10)*3-b.d/3000)-(a.w*10+Math.log10(a.pop+10)*3-a.d/3000))[0];
      if(cm) R4[c].push(`${cm.n} (${Math.round(cm.ele)} m)`); if(pb) R4[c].push(`${pb.n} (a ${kmT(pb.d)} del centre de la ruta)`); });
    // si Overpass no respon: el poble més proper a uns 8 km cap a cada punt cardinal, amb Nominatim (una consulta per segon)
    if(oj.ko){ const off={N:[0.072,0],E:[0,0.072/Math.cos(la*Math.PI/180)],S:[-0.072,0],O:[0,-0.072/Math.cos(la*Math.PI/180)]};
      for(const c of ['N','E','S','O']){ st(`Overpass no respon; busco què hi ha cap al ${c} amb Nominatim…`);
        const [a,b]=[la+off[c][0],lo+off[c][1]]; const r=await fetchT(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=13&addressdetails=1&accept-language=ca&lat=${a}&lon=${b}`,12000).then(r=>r.json()).catch(()=>({}));
        const x=r.address||{}, n=x.village||x.town||x.city||x.hamlet||x.municipality||'';
        if(n&&n!==muni) R4[c].push(`${n} (a uns ${kmT(hav([la,lo],[+r.lat||a,+r.lon||b]))} del centre de la ruta)`);
        await new Promise(z=>setTimeout(z,1100)); } }
    const d=briDades(); let canvis=0;
    const posa=(k,v)=>{ if(v&&(forca||!d[k])){ d[k]=v; canvis++; } };
    posa('on',onTxt); ['N','E','S','O'].forEach(c=>posa('r'+c,R4[c].join(' · ')));
    d.autoTs=Date.now(); briDesa(d); BRI_AUTO=false; pintaBriefing();
    st('Omplert automàticament amb OpenStreetMap. Revisa-ho i retoca-ho si cal.'+(oj.ko?' (El servidor de cims i espais protegits no ha respost: torna a tocar el botó més tard per completar-ho.)':''));
  }catch(e){ st('No s\'ha pogut situar automàticament: '+e.message); }
  BRI_AUTO=false; }
function pintaBriefing(){ const el=$('bri'); if(!el) return; const B=briDades(), E=B.fet||{};
  const guia=CONF.guiaNom||'el vostre guia', tel=(CONF.guiaTel||'').trim();
  const dies=DIES.map((k,j)=>({k,j,r:resumDia(k)}));
  const nomW=w=>{ const p=(w.n||w.k).split(' · '); return esc(p[1]||p[0]); };
  const sec=(n,id,tit,cos)=>`<section class="card${E[id]?' fet':''}" data-s="${id}"><h2><span><i>${n}</i>${tit}</span><label><input type="checkbox" ${E[id]?'checked':''}>fet</label></h2>${cos}</section>`;
  const ta=(id,ph,rows=3)=>`<textarea class="bri-t" data-f="${id}" rows="${rows}" placeholder="${ph}">${esc(B[id]||'')}</textarea>`;
  const r0=dies[0].r, p0=r0.ini;
  el.innerHTML=`<p class="nota" style="margin:2px 2px 10px">Guió per al briefing abans de començar a caminar (≈ 10–15 min). Punts per dir amb les teves paraules, no per llegir. Els camps de text es desen en aquest mòbil.</p>`+
  sec(1,'jo','Em presento',`<ul><li>Sóc ${CONF.guiaNom?`en/na <b>${esc(guia)}</b>`:'el vostre guia'}, guia de muntanya.</li>
    ${tel?`<li>El meu telèfon: <a href="tel:${esc(tel.replace(/[^0-9+]/g,''))}"><b>${esc(tel)}</b></a>. Guardeu-lo ara al mòbil.</li>`:'<li class="nota">Posa el teu nom i telèfon a la pestanya ⚙️ Configuració.</li>'}
    <li>Avui fem: <b>${esc(RUTA.nom)}</b>${DIES.length>1?` (${DIES.length} dies)`:''}.</li></ul>`)+
  sec(2,'grup','Es presenta el grup',`<ul><li><b>Nom</b> i experiència prèvia en rutes semblants.</li><li>Alguna <b>molèstia, lesió</b>, al·lèrgia o medicació que hagi de saber? <span class="nota">(Qui ho prefereixi, m'ho pot dir a part.)</span></li></ul>${ta('notes','Notes del grup')}`)+
  sec(3,'on','On som, què ens envolta i on anem',`<p class="bri-s">On som (de més general a més concret)</p>
    <p class="nota">Som a <b>${nomW(p0)}</b>, a ${Math.round(r0.q.p[p0.i][2])} m.</p>${ta('on','País, serralada, comarca, municipi, espai protegit…')}
    <div class="botons" style="margin:4px 0"><button class="btn s" id="bri-auto">📍 Situar-nos automàticament</button></div><p class="nota" id="bri-auto-n">${B.autoTs?'Omplert automàticament el '+new Date(B.autoTs).toLocaleDateString('ca-ES')+' (OpenStreetMap). Revisa-ho i retoca-ho si cal.':''}</p>
    <p class="bri-s">Què ens envolta</p><div class="rosa">${['N','E','S','O'].map(c=>`<b>${c}</b><input class="bri-t" data-f="r${c}" value="${esc(B['r'+c]||'')}" placeholder="què hi ha cap al ${({N:'nord',E:'est',S:'sud',O:'oest'})[c]}">`).join('')}</div>
    <p class="bri-s">On anem</p><ul>${dies.map(({r,j})=>`<li>${DIES.length>1?`<b>Dia ${j+1}:</b> `:''}de ${nomW(r.ini)} a ${nomW(r.fi)} passant per ${r.q.wp.slice(1,-1).map(nomW).join(', ')||'—'}. Punt més alt: <b>${nomW(r.top)}</b> (${Math.round(r.zmax)} m).</li>`).join('')}</ul>`)+
  sec(4,'det','Detalls de la ruta',`<div class="xif">${dies.map(({k,j,r})=>{ const sol=solHores(DATES[k],r.q.p[0][0],r.q.p[0][1]);
      return `<div><strong>${esc(RUTES[k].curt)}</strong><span>${r.km.toFixed(1).replace('.',',')} km · +${Math.round(r.up)} / −${Math.round(r.dn)} m</span>
      <span>Marxa: <b>${hm(r.h)}</b> · amb parades: <b>${hm(r.h+r.hp)}</b></span><span>Sortida ${r.sortida} → arribada ≈ ${sumaHora(r.sortida,r.h+r.hp)}</span>
      <span class="nota">Objectiu: arribar abans de les ${LIMIT[k].h}${sol&&sol.posta?` · sol: ${sol.surt}–${sol.posta}`:''}</span><span class="nota">Parades: ${esc(r.tp)}</span>
      <span class="nota">Plans B previstos: ${(PLANSB[k]||[]).length}</span></div>`; }).join('')}</div>
    <ul><li>Els horaris són orientatius: si anem tard o el temps canvia, tenim alternatives (plans B) i les decideixo jo.</li></ul>${ta('aigua','Aigua i fonts, punts d\'interès, el que cal destacar…',2)}`)+
  sec(5,'mat','Repàs del material',`<p style="margin-bottom:6px">Encara som als cotxes: si falta alguna cosa, ara és el moment.</p><ul>
    <li><b>Roba per capes:</b> samarreta tècnica, folre, jaqueta impermeable i tallavents, gorra o gorro, guants si fa fred.</li>
    <li><b>Peus:</b> botes de muntanya; bastons si en feu servir.</li>
    <li><b>Aigua</b> (mínim 1,5–2 L) i menjar per a tot el dia.</li>
    <li><b>Frontal</b>, medicació pròpia, crema solar i ulleres de sol.</li>
    <li>DNI i targeta sanitària; mòbil carregat.</li>${window.NEU&&NEU.actiu()?`<li><b>❄️ Hivern:</b> DVA encès i comprovat amb el test de grup (emissió i recepció), pala i sonda; crampons i piolet; raquetes si cal; ulleres de categoria 4 i guants de recanvi.</li>`:''}</ul>${ta('mat','Material específic d\'aquesta ruta (corda, arnès, sac…)',2)}`)+
  sec(6,'fun','Funcionament del grup',`<ul><li>Jo vaig <b>davant</b> i marco el ritme. Ningú m'avança.</li>
    <li>Anem <b>junts</b>. Una persona va l'última i m'avisa si algú es despenja.</li>
    <li>Primera parada curta al primer punt per beure i treure capes; després, parades previstes. Si necessiteu parar, digueu-ho de seguida.</li>
    <li>Les instruccions dels trams delicats les donaré quan toqui. Els canvis d'itinerari els decideixo jo i us explicaré el perquè.</li>
    <li>Si algú es perd de vista: es queda quiet i em truca${tel?` (${esc(tel)})`:''}. Sense cobertura, el 112.</li>
    <li>No deixem rastre: les deixalles, a la motxilla. Dubtes? … Som-hi!</li></ul>`)+
  `<div class="botons"><button class="btn s" id="bri-reset">Desmarcar-ho tot</button></div>`;
  el.querySelectorAll('section[data-s] h2 input').forEach(c=>c.onchange=()=>{ const s=c.closest('section'), d=briDades(); d.fet=d.fet||{}; d.fet[s.dataset.s]=c.checked; s.classList.toggle('fet',c.checked); briDesa(d); });
  el.querySelectorAll('.bri-t').forEach(t=>t.oninput=()=>{ const d=briDades(); d[t.dataset.f]=t.value; briDesa(d); });
  $('bri-auto').onclick=()=>briAuto(true);
  if(!B.autoTs&&!B.on&&navigator.onLine) briAuto(false);
  $('bri-reset').onclick=()=>{ const d=briDades(); d.fet={}; briDesa(d); pintaBriefing(); };
}

// ---------- Cobertura del 112 (captura del mapa i resum, per ruta) ----------
const COB_KEY='petjada-ruta-cob-'+RUTA.id;
// lectura d'imatges (també a core.js; aquí per si el mòbil encara té el core.js antic a la memòria cau)
if(typeof window.llegeixImatge!=='function') window.llegeixImatge=async function(f,maxPx,q){ const dataURL=()=>new Promise((ok,ko)=>{ const r=new FileReader(); r.onload=()=>ok(r.result); r.onerror=ko; r.readAsDataURL(f); });
  let src=null, W=0, H=0;
  try{ src=await createImageBitmap(f,{imageOrientation:'from-image'}); W=src.width; H=src.height; }catch(e){}
  if(!src){ const u=URL.createObjectURL(f); src=new Image(); src.src=u; try{ await src.decode(); }catch(e){ await new Promise(r=>{ src.onload=r; src.onerror=r; }); } W=src.naturalWidth; H=src.naturalHeight; }
  if(!W||!H) return await dataURL();
  const k=Math.min(1,maxPx/Math.max(W,H)), cv=document.createElement('canvas'); cv.width=Math.max(1,Math.round(W*k)); cv.height=Math.max(1,Math.round(H*k));
  const x=cv.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,cv.width,cv.height); x.drawImage(src,0,0,cv.width,cv.height);
  // si ha sortit tota negra (alguns mòbils no deixen dibuixar la imatge), es fa servir l'original
  try{ const d=x.getImageData(0,0,cv.width,cv.height).data; let s=0,n=0; for(let i=0;i<d.length;i+=4*97){ s+=d[i]+d[i+1]+d[i+2]; n++; } if(n&&s/n<6){ const o=await dataURL(); if(o.length<4.5e6) return o; } }catch(e){}
  return cv.toDataURL('image/jpeg',q||0.8); };
// Cobertura del 112: mapa automàtic amb la cobertura teòrica oficial (Generalitat, CTTI) i la ruta a sobre, i trams sense cobertura
const COB_HIPER='https://sig.gencat.cat/visors/hipermapa.html#param=param&layers=TELCO_COBERTURA_112', COB_PALS='https://112.gencat.cat/ca/inici/';
function cobPunts(){ return DIES.map((d,j)=>({d,j,pts:RUTES[d].pts,wp:RUTES[d].wp,ap:(typeof APLUS!=='undefined'&&APLUS[d])||[]})); }
async function cobBitmap(u){ try{ const r=await fetchT(u,25000,{mode:'cors'}); if(!r.ok) return null; return await createImageBitmap(await r.blob()); }catch(e){ return null; } }
async function cobAnalitza(lg){ const D=cobPunts(), tots=D.flatMap(x=>x.pts.concat(...x.ap.map(a=>a.pts)));
  let la0=90,la1=-90,lo0=180,lo1=-180; tots.forEach(p=>{la0=Math.min(la0,p[0]);la1=Math.max(la1,p[0]);lo0=Math.min(lo0,p[1]);lo1=Math.max(lo1,p[1]);});
  let z=16,A,B; for(;z>9;z--){ A=wpx(la1,lo0,z); B=wpx(la0,lo1,z); if(B[0]-A[0]<=1300&&B[1]-A[1]<=1500) break; }
  let Fw=Math.max(B[0]-A[0]+120,700), Fh=B[1]-A[1]+120; if(Fh<0.62*Fw) Fh=0.62*Fw; if(Fh>1.15*Fw) Fw=Fh/1.15; Fw=Math.round(Fw); Fh=Math.round(Fh);
  const x0=(A[0]+B[0])/2-Fw/2, y0=(A[1]+B[1])/2-Fh/2, P=(la,lo)=>{ const q=wpx(la,lo,z); return [q[0]-x0,q[1]-y0]; };
  const cv=document.createElement('canvas'); cv.width=Fw; cv.height=Fh; const g=cv.getContext('2d'); g.fillStyle='#eee'; g.fillRect(0,0,Fw,Fh);
  // 1) mapa topogràfic de fons
  const p0=D[0].pts[0], base=aCatalunya(p0[0],p0[1])?MAPES.find(m=>m.id==='icgc'):MAPES.find(m=>m.id==='mtn'), T=[];
  for(let ty=Math.floor(y0/256);ty<=Math.floor((y0+Fh)/256);ty++) for(let tx=Math.floor(x0/256);tx<=Math.floor((x0+Fw)/256);tx++) T.push([tx,ty]);
  if(lg) lg('Baixant el mapa…'); const bs=await Promise.all(T.map(([tx,ty])=>cobBitmap(tileUrl(z,tx,ty,base)+(base.id==='icgc'?'?cob=1':'&cob=1'))));
  T.forEach(([tx,ty],k)=>{ if(bs[k]) g.drawImage(bs[k],tx*256-x0,ty*256-y0,256.5,256.5); });
  // 2) cobertura (una sola imatge WMS de tota la zona)
  if(lg) lg('Baixant la cobertura del 112…');
  const E=20037508.342789244, n=256*2**z, mx=px=>px/n*2*E-E, my=py=>E-py/n*2*E, k=Math.min(1,2048/Math.max(Fw,Fh)), Wc=Math.round(Fw*k), Hc=Math.round(Fh*k);
  const cb=await cobBitmap(COB_WMS+`&WIDTH=${Wc}&HEIGHT=${Hc}&BBOX=${[mx(x0),my(y0+Fh),mx(x0+Fw),my(y0)].map(v=>v.toFixed(2)).join(',')}`);
  if(!cb) throw new Error('no s\'ha pogut baixar la cobertura del 112 (cal connexió)');
  const cc=document.createElement('canvas'); cc.width=Wc; cc.height=Hc; const gc=cc.getContext('2d'); gc.drawImage(cb,0,0); const px=gc.getImageData(0,0,Wc,Hc).data;
  const te=(x,y)=>{ for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++){ const X=Math.round(x*k)+dx, Y=Math.round(y*k)+dy; if(X>=0&&Y>=0&&X<Wc&&Y<Hc&&px[(Y*Wc+X)*4+3]>0) return true; } return false; };
  g.globalAlpha=0.55; g.drawImage(cb,0,0,Fw,Fh); g.globalAlpha=1;
  // 3) ruta: on hi ha cobertura i on no
  const res=D.map(x=>{ const ok=x.pts.map(p=>{ const [a,b]=P(p[0],p[1]); return te(a,b); }); let tot=0,amb=0; const trams=[]; let cur=null;
    for(let i=1;i<x.pts.length;i++){ const d=hav(x.pts[i-1],x.pts[i]); tot+=d; if(ok[i]&&ok[i-1]) amb+=d;
      if(!ok[i]){ if(!cur) cur={i0:i-1,km:0}; cur.km+=d/1000; cur.i1=i; } else if(cur){ trams.push(cur); cur=null; } }
    if(cur) trams.push(cur);
    const nomW=i=>{ let a=x.wp[0],b=x.wp[x.wp.length-1]; x.wp.forEach(w=>{ if(w.i<=i) a=w; }); for(const w of x.wp) if(w.i>=i){ b=w; break; } return [a,b]; };
    return {d:x.d,j:x.j,pct:tot?Math.round(amb/tot*100):0,ok,
      trams:trams.filter(t=>t.km>=0.1).map(t=>{ const [a]=nomW(t.i0), [,b]=nomW(t.i1); return {de:a.k,a:b.k,km:+t.km.toFixed(2)}; }),
      wps:x.wp.map(w=>({k:w.k,ok:ok[w.i]}))}; });
  const L=(pts,st,wd,dash)=>{ g.beginPath(); pts.forEach((p,i)=>{ const [a,b]=P(p[0],p[1]); i?g.lineTo(a,b):g.moveTo(a,b); }); g.strokeStyle=st; g.lineWidth=wd; g.setLineDash(dash||[]); g.lineJoin='round'; g.lineCap='round'; g.stroke(); g.setLineDash([]); };
  D.forEach((x,j)=>{ x.ap.forEach(a=>{ L(a.pts,'#fff',6); L(a.pts,'#2e8b57',3.5,[2,6]); }); L(x.pts,'#fff',8); L(x.pts,'#5b2a86',4);
    const ok=res[j].ok; let seg=[]; x.pts.forEach((p,i)=>{ if(!ok[i]) seg.push(p); else { if(seg.length>1) L(seg,'#d0021b',6); seg=[]; } }); if(seg.length>1) L(seg,'#d0021b',6); });
  g.font='bold 13px Arial'; g.textBaseline='bottom';
  D.forEach((x,j)=>x.wp.forEach(w=>{ const [a,b]=P(x.pts[w.i][0],x.pts[w.i][1]), ok=res[j].ok[w.i];
    g.beginPath(); g.arc(a,b,5.5,0,7); g.fillStyle=ok?'#1f8a3b':'#d0021b'; g.fill(); g.lineWidth=2; g.strokeStyle='#fff'; g.stroke();
    g.lineWidth=3.5; g.strokeStyle='#fff'; g.strokeText(w.k,a+7,b-4); g.fillStyle='#222'; g.fillText(w.k,a+7,b-4); }));
  g.font='11px Arial'; g.textBaseline='alphabetic'; const at='Cobertura teòrica del 112 © Generalitat (CTTI) · Mapa © '+(base.id==='icgc'?'ICGC':'IGN');
  g.lineWidth=3; g.strokeStyle='#fff'; g.strokeText(at,8,Fh-8); g.fillStyle='#333'; g.fillText(at,8,Fh-8);
  // només s'hi dibuixen imatges baixades amb permís CORS, així el llenç es pot desar
  const img=cv.toDataURL('image/jpeg',0.8);
  return {img,res,ts:Date.now()}; }
function cobLlegeix(){ try{ return JSON.parse(localStorage.getItem(COB_KEY))||{}; }catch(e){ return {}; } }
function cobResumHTML(a){ if(!a||!a.res) return ''; return a.res.map(r=>`<p style="margin:6px 0">${DIES.length>1?`<b>Dia ${r.j+1}:</b> `:''}Cobertura teòrica al <b>${r.pct} %</b> del recorregut.`+
  (r.trams.length?` <b style="color:#d0021b">Sense cobertura:</b> ${r.trams.map(t=>`${esc(t.de)}–${esc(t.a)} (${t.km.toFixed(1).replace('.',',')} km)`).join(' · ')}.`:' Sense trams llargs sense cobertura.')+
  (r.wps.some(w=>!w.ok)?`<br><span class="nota">Punts sense cobertura: ${r.wps.filter(w=>!w.ok).map(w=>esc(w.k)).join(', ')}. Abans d'entrar-hi, avisa el contacte extern i acorda l'hora de tornada.</span>`:'')+'</p>').join(''); }
// la imatge del mapa de cobertura es desa a la memòria cau (Cache API): al localStorage no hi cap quan hi ha moltes rutes
const COB_IMG='https://petjada.local/cob-'+RUTA.id+'.jpg';
async function cobDesaImg(durl){ try{ const c=await caches.open('petjada-rutes-mapes-v1'); await c.put(COB_IMG,new Response(await (await fetch(durl)).blob(),{headers:{'Content-Type':'image/jpeg'}})); return true; }catch(e){ return false; } }
async function cobImg(){ const a=cobLlegeix().auto; if(!a) return null; if(a.img) return a.img;
  try{ const c=await caches.open('petjada-rutes-mapes-v1'), r=await c.match(COB_IMG); if(!r) return null; const b=await r.blob();
    return await new Promise(ok=>{ const f=new FileReader(); f.onload=()=>ok(f.result); f.onerror=()=>ok(null); f.readAsDataURL(b); }); }catch(e){ return null; } }
window.cobComposicio=cobImg;
// migració: les imatges antigues desades al localStorage passen a la memòria cau (allibera espai per a les rutes)
(async()=>{ try{ for(let i=localStorage.length-1;i>=0;i--){ const k=localStorage.key(i); if(!k||!k.startsWith('petjada-ruta-cob-')) continue;
  const o=JSON.parse(localStorage.getItem(k)||'{}'); if(!o.auto||!o.auto.img) continue;
  const c=await caches.open('petjada-rutes-mapes-v1'); await c.put('https://petjada.local/cob-'+k.slice(17)+'.jpg',new Response(await (await fetch(o.auto.img)).blob(),{headers:{'Content-Type':'image/jpeg'}}));
  o.auto.img=null; localStorage.setItem(k,JSON.stringify(o)); } }catch(e){} })();
window.cobText=()=>{ const c=cobLlegeix(); return [c.auto?cobResumHTML(c.auto).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim():'',c.txt||''].filter(Boolean).join('\n'); };
let COBBUSY=false;
function pintaCob(forca){ const el=$('cob'); if(!el) return; const c=cobLlegeix(), a=c.auto;
  { const P=paisRuta(); if(P.id!=='cat'){ el.innerHTML=`<div class="caixa"><b>Emergències a ${esc(P.nom)}: ${esc(P.emerg)}</b><br><span class="nota">El mapa de cobertura teòrica del 112 només existeix per a Catalunya. Aquí, comprova la cobertura sobre el terreny (o amb el mapa de cobertura de l'operador) i porta un comunicador per satèl·lit (inReach o similar) si la zona és aïllada.</span></div>
    <textarea id="cob-t" rows="3" placeholder="Notes de cobertura comprovades sobre el terreny" style="width:100%;margin-top:8px;font:inherit;border:1px solid #d9d3c6;border-radius:8px;padding:8px">${esc(c.txt||'')}</textarea>`;
    $('cob-t').oninput=()=>{ const o=cobLlegeix(); o.txt=$('cob-t').value; try{ localStorage.setItem(COB_KEY,JSON.stringify(o)); }catch(e){} }; return; } }
  el.innerHTML=`<div id="cob-img"></div>
    <div id="cob-res">${a?cobResumHTML(a):'<p class="nota">Encara no s\'ha calculat la cobertura d\'aquesta ruta.</p>'}</div>
    <p class="nota">Groc: cobertura teòrica del 112 (qualsevol operador). Ruta en lila; en <b style="color:#d0021b">vermell</b>, els trams sense cobertura. Punts verds amb cobertura, vermells sense.${a?` Calculat el ${new Date(a.ts).toLocaleDateString((window.LOC||'ca-ES'),{day:'numeric',month:'short'})}.`:''}</p>
    <div class="botons" style="margin:6px 0"><button class="btn s" id="cob-act">${a?'Tornar a calcular':'Calcular la cobertura'}</button><a class="btn s" href="${COB_PALS}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">Pals de cobertura del 112 ↗</a><a class="btn s" href="${COB_HIPER}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">Hipermapa ↗</a></div>
    <pre class="log" id="cob-log"></pre>
    <textarea id="cob-t" rows="3" placeholder="Notes de cobertura comprovades sobre el terreny (p. ex. «a P5 hi ha senyal de Movistar»)" style="width:100%;margin-top:8px;font:inherit;border:1px solid #d9d3c6;border-radius:8px;padding:8px">${esc(c.txt||'')}</textarea>
    <p class="nota" style="margin-top:6px">La cobertura és teòrica (càlcul dels operadors, no mesures sobre el terreny). També la pots veure com a capa al mapa de la ruta (Mapes i capes → Cobertura teòrica del 112). Queda desada al mòbil i surt a la fitxa tècnica del guia.</p>`;
  if(a) cobImg().then(src=>{ const d=$('cob-img'); if(d&&src) d.innerHTML=`<a href="${src}" target="_blank"><img src="${src}" style="width:100%;border-radius:8px;border:1px solid #d9d3c6" alt="Mapa de cobertura del 112 amb la ruta"></a>`;
    else if(d&&!COBBUSY) d.innerHTML='<p class="nota">El mapa de cobertura no s\'ha pogut desar al mòbil: toca «Tornar a calcular».</p>'; });
  $('cob-t').oninput=()=>{ const o=cobLlegeix(); o.txt=$('cob-t').value; try{localStorage.setItem(COB_KEY,JSON.stringify(o))}catch(e){} };
  const calcula=async()=>{ if(COBBUSY) return; COBBUSY=true; const lg=m=>{ const e=$('cob-log'); if(e) e.textContent=m; };
    try{ const r=await cobAnalitza(lg); const o=cobLlegeix(); delete o.img; delete o.ref;
      if(await cobDesaImg(r.img)) r.img=null; o.auto=r;
      try{ localStorage.setItem(COB_KEY,JSON.stringify(o)); }catch(e){ o.auto.img=null; localStorage.setItem(COB_KEY,JSON.stringify(o)); }
      COBBUSY=false; pintaCob(); }catch(e){ COBBUSY=false; lg('No s\'ha pogut calcular: '+e.message); } };
  $('cob-act').onclick=calcula;
  if((!a||forca)&&navigator.onLine) calcula(); }

// ---------- Obaga / solell, sol i confort del grup ----------
const DIRNOM={N:'nord',NE:'nord-est',E:'est',SE:'sud-est',S:'sud',SO:'sud-oest',O:'oest',NO:'nord-oest'};
const VTIPUS={
  obaga:{nom:'Obaga',col:'#3d6c86'}, solell:{nom:'Solell',col:'#C8553D'},
  llevant:{nom:'Vessant de llevant',col:'#b7791f'}, ponent:{nom:'Vessant de ponent',col:'#8a6d3b'},
  pla:{nom:'Pla o carena',col:'#6b7478'}
};
function vessants(){ return (typeof VESSANTS!=='undefined'&&VESSANTS[dia])||[]; }
function vessantA(d){ const v=vessants(); return v.find(s=>d>=s.d0&&d<s.d1)||v[v.length-1]; }
// Posició del sol (fórmula astronòmica simplificada, precisió d'1°)
function solPos(date,lat,lon){const r=Math.PI/180,d=(date-Date.UTC(2000,0,1,12))/864e5;const g=(357.529+0.98560028*d)*r,q=280.459+0.98564736*d,L=(q+1.915*Math.sin(g)+0.020*Math.sin(2*g))*r,e=(23.439-0.00000036*d)*r;
  const RA=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L));const GMST=((18.697374558+24.06570982441908*d)%24+24)%24;const H=(GMST*15+lon)*r-RA;const f=lat*r;
  const el=Math.asin(Math.sin(f)*Math.sin(dec)+Math.cos(f)*Math.cos(dec)*Math.cos(H));const az=Math.atan2(-Math.sin(H),Math.tan(dec)*Math.cos(f)-Math.sin(f)*Math.cos(H));return {el:el/r,az:((az/r)+360)%360};}
// Llum directa que rep el vessant (sense comptar l'ombra de muntanyes veïnes ni del bosc)
function solVessant(sg,date,lat,lon){
  const p=solPos(date,lat,lon); if(p.el<=0) return {k:'nit',el:p.el};
  const s=Math.atan((sg.sl||0)/100), r=Math.PI/180;
  const ci=Math.cos(s)*Math.sin(p.el*r)+Math.sin(s)*Math.cos(p.el*r)*Math.cos((p.az-(sg.asp||0))*r);
  return {k: ci<0.12?'ombra':ci<0.3?'feble':'sol', ci, el:p.el};
}
const SOLTXT={sol:'☀ al sol',feble:'⛅ sol feble (de biaix)',ombra:"🌑 a l'ombra",nit:'🌙 sense sol'};
function idxA(d){ let lo=0,hi=R.n-1; while(lo<hi){const m=(lo+hi)>>1; if(R.cd[m]<d) lo=m+1; else hi=m;} return lo; }
function pintaVessant(E){
  const v=vessants(); if(!v.length){$('vess').hidden=true;return}
  const now=prova&&provaHora?provaHora:new Date();
  const sg=vessantA(E.d), t=VTIPUS[sg.c], sol=solVessant(sg,now,E.lat,E.lon);
  const met=meteoEn(now,E.e);
  const tapat=met&&met.cc>=75;
  $('vess').style.setProperty('--vc',t.col);
  set('vess-nom',`${t.nom} · cara ${DIRNOM[sg.dir]} · ${tapat&&sol.k!=='nit'?'☁ cel tapat':SOLTXT[sol.k]}`);
  const nx=v[v.indexOf(sg)+1];
  set('vess-seg', nx?`en ${km(Math.max(0,nx.d0-E.d))} km → ${VTIPUS[nx.c].nom.toLowerCase()}`:'');
  set('conf-met', met?`Ara aquí (≈${mts(E.e)}): <b>${tC(met.t)} °C</b>, sensació <b>${tC(met.at)} °C</b> · vent ${met.ws.toFixed(0)} km/h (ratxes ${met.wg.toFixed(0)}) · núvols ${met.cc.toFixed(0)} %`
    :'<span class="nota">Sense previsió desada: actualitza la meteo amb cobertura per tenir temperatura i vent.</span>');
  const c=[];
  const fred=met?met.at<3:null, vent=met?met.wg>=35:false;
  // on som
  if(sol.k==='sol'&&!tapat) c.push(met&&met.wg>=30?'Al sol però amb vent: per parar, busca recer (bosc o fondalada).':'Al sol: <b>bon lloc per parar</b> i reagrupar.');
  else if(sol.k==='feble'&&!tapat) c.push('Sol de biaix: parada curta, s\'hi està bé si no fa vent.');
  else if(sol.k==='ombra'||tapat) c.push(fred?'<b>Ombra i fred</b> ('+tC(met.at)+' °C de sensació): evita parades llargues; si cal parar, capa d\'abric posada <i>abans</i> de refredar-se.':'A l\'ombra: aquí es refreda ràpid en parar; millor seguir fins a un lloc assolellat.');
  // què ve: pujades i baixades del proper km
  const i0=idxA(E.d), i1=idxA(Math.min(E.d+1000,R.cd[R.n-1]));
  const up=R.cu[i1]-R.cu[i0], dn=R.cn[i1]-R.cn[i0];
  const sgN=vessantA(Math.min(E.d+500,R.cd[R.n-1]));
  const solN=solVessant(sgN,new Date(+now+horesEntre(i0,idxA(Math.min(E.d+500,R.cd[R.n-1])))*3600e3),E.lat,E.lon);
  if(up>=70) c.push(`Ve una pujada (+${Math.round(up)} m el proper km)${solN.k==='sol'&&!tapat?' al sol':''}: <b>treure una capa abans de començar</b> per no suar.`);
  else if(dn>=70) c.push(`Ve una baixada (−${Math.round(dn)} m el proper km)${solN.k!=='sol'||tapat?" per l'ombra":''}: <b>posar-se una capa abans de baixar</b>.`);
  // vent als colls i carenes propers
  const wpN=R.wp.find(x=>R.cd[x.i]>E.d && R.cd[x.i]-E.d<800 && /coll|collada|carena|cim|moreneta|pilota|devesa/i.test(x.n));
  if(wpN&&met&&met.wg>=25) c.push(`A ${lb(wpN)} (${km(R.cd[wpN.i]-E.d)} km) serà més exposat al vent (ratxes ≈${met.wg.toFixed(0)} km/h): <b>tallavent a mà</b>.`);
  if(met&&met.pp>=40) c.push(`Probabilitat de precipitació ${met.pp.toFixed(0)} %: impermeable a punt.`);
  set('conf-cons',c.map(x=>`<li>${x}</li>`).join(''));
  // propera parada idònia (al sol i sense gaire vent), en els propers 4 km
  let par='';
  if(!(sol.k==='sol'&&!tapat)){
    let ventos=null;
    for(let d=E.d+200; d<=Math.min(E.d+4000,R.cd[R.n-1]); d+=100){
      const i=idxA(d), eta=new Date(+now+horesEntre(i0,i)*3600e3), sgx=vessantA(d), q=R.p[i];
      const sx=solVessant(sgx,eta,q[0],q[1]), mx=meteoEn(eta,q[2]);
      if(sx.k!=='sol' || (mx&&mx.cc>=60)) continue;
      const txt=`en ${km(d-E.d)} km (≈${rel(eta)}), ${VTIPUS[sgx.c].nom.toLowerCase()} cara ${DIRNOM[sgx.dir]}`;
      if(!mx||mx.wg<40){ par=`<b>Propera parada al sol:</b> ${txt}.`; break; }
      if(!ventos) ventos=`<b>Propera zona al sol:</b> ${txt}, però amb ratxes d'uns ${Math.round(mx.wg)} km/h: parada curta o a recer.`;
    }
    if(!par) par=ventos||'En els propers 4 km no hi ha cap tram al sol: per parar, busca recer del vent (bosc dens o fondalada).';
  }
  set('conf-parada',par);
}
function pintaResumVessants(){
  const v=vessants(); if(!v.length) return '';
  const T=R.cd[R.n-1];
  return `<details class="det"><summary>Obaga i solell al llarg de la ruta</summary><ul>`+v.filter(s=>s.d1-s.d0>=300).map(s=>`<li>km ${km(s.d0)}–${km(Math.min(s.d1,T))}: ${VTIPUS[s.c].nom.toLowerCase()} (cara ${DIRNOM[s.dir]})</li>`).join('')+`</ul>`+
    `<p class="nota">Orientació i pendent: model del terreny (Copernicus 90 m). El sol es calcula per a l'hora i el pendent, però no compta l'ombra de muntanyes veïnes ni del bosc.</p></details>`;
}

// ---------- Meteo (Open-Meteo), desada per anar sense cobertura ----------
const tC=x=>String(Math.round(x)||0);
const MET_KEY='petjada-ruta-meteo-'+RUTA.id;
const MET_PTS=RUTA.metPts;
let MET=null; try{ MET=JSON.parse(localStorage.getItem(MET_KEY)); }catch(e){}
let metDia=null;
const WMO={0:'serè',1:'poc núvol',2:'mig núvol',3:'tapat',45:'boira',48:'boira gebradora',51:'plugim',53:'plugim',55:'plugim fort',56:'plugim gelant',57:'plugim gelant',61:'pluja feble',63:'pluja',65:'pluja forta',66:'pluja gelant',67:'pluja gelant',71:'neu feble',73:'neu',75:'neu forta',77:'neu granulada',80:'ruixats',81:'ruixats',82:'ruixats forts',85:'ruixats de neu',86:'ruixats de neu',95:'tempesta',96:'tempesta i calamarsa',99:'tempesta i calamarsa'};
function diaSortida(){ const d=new Date(), k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); return Object.values(DATES).includes(k); }
function maxEdat(){ return diaSortida()?20*60e3:3600e3; }
// els dies de sortida es demanen pocs dies (resposta ~10 vegades més petita: entra amb cobertura feble)
function fDies(){ if(!diaSortida()) return 16; const last=Math.max(...Object.values(DATES).map(x=>+new Date(x+'T12:00'))); return Math.min(16,Math.max(2,Math.ceil((last-Date.now())/864e5)+2)); }
// es prova cada 2 min (si les dades són velles i hi ha xarxa); amb el mòbil bloquejat es prova en desbloquejar-lo
setInterval(()=>{ if(navigator.onLine&&!document.hidden) carregaMeteo(false); }, 2*60e3);
let METBUSY=false;
window.addEventListener('online',()=>carregaMeteo(false));
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') carregaMeteo(false); });
async function carregaMeteo(manual){
  const vM=!MET||Date.now()-MET.ts>maxEdat(), vP=typeof MPAS==='undefined'||!MPAS||Date.now()-MPAS.ts>maxEdat();
  if(!manual&&!vM&&!vP) return pintaMeteo();
  if(!navigator.onLine||METBUSY){ pintaMeteo(); if(!navigator.onLine) metSenseCob(); return; }
  METBUSY=true; let ok=true;
  try{
  const v='temperature_2m,apparent_temperature,precipitation_probability,precipitation,snowfall,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,weather_code,freezing_level_height';
  const u='https://api.open-meteo.com/v1/forecast?latitude='+MET_PTS.map(p=>p.lat).join(',')+'&longitude='+MET_PTS.map(p=>p.lon).join(',')+'&elevation='+MET_PTS.map(p=>p.e).join(',')+
    '&hourly='+v+'&daily=sunrise,sunset&timezone=Europe%2FMadrid&forecast_days='+fDies()+'&wind_speed_unit=kmh';
  $('met-act').textContent='actualitzant…';
  // primer la previsió per punts (la que fareu servir a la ruta), després la de la zona
  if(manual||vP){ if(!(await carregaPas())) ok=false; try{ pintaPasTots(); }catch(e){} }
  if(manual||vM){ try{ const r=await fetchT(u,20000); if(!r.ok) throw 0; const j=await r.json(); const arr=Array.isArray(j)?j:[j];
    MET={ts:Date.now(),pts:arr.map(x=>({h:x.hourly,d:x.daily}))};
    try{ localStorage.setItem(MET_KEY,JSON.stringify(MET)); }catch(e){}
  }catch(e){ ok=false; } }
  } finally { METBUSY=false; }
  pintaMeteo(); render(); if(!ok) metSenseCob();
  try{ carregaAvisosTxt(false); radarPrecarrega(); }catch(e){}
}
function metSenseCob(){ const el=$('met-act'); if(el&&!/^sense cobertura/.test(el.textContent)) el.textContent='sense cobertura ara · '+el.textContent+' · es torna a provar sol'; }
function hIdx(date){ if(!MET) return -1; const h=MET.pts[0].h.time; const k=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0')+'T'+String(date.getHours()).padStart(2,'0')+':00'; return h.indexOf(k); }
// condicions a una hora i alçada (interpolades entre els tres punts de previsió)
function meteoEn(date,alt){
  const i=hIdx(date); if(i<0) return null;
  const P=MET.pts, E=MET_PTS.map(p=>p.e);
  let a=0,b=1; if(alt>E[1]){a=1;b=2;}
  const f=Math.max(0,Math.min(1,(alt-E[a])/(E[b]-E[a])));
  const g=k=>{const x=P[a].h[k][i], y=P[b].h[k][i]; return (x==null||y==null)?(x??y??0):x+(y-x)*f;};
  return {t:g('temperature_2m'),at:g('apparent_temperature'),ws:g('wind_speed_10m'),wg:g('wind_gusts_10m'),cc:g('cloud_cover'),pp:g('precipitation_probability'),pr:g('precipitation'),code:P[b].h.weather_code[i]};
}
function diesMeteo(){
  if(!MET) return [];
  const d0=MET.pts[0].d.time, avui=new Date(), kd=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
  const DS=window.DS_L||['dg','dl','dt','dc','dj','dv','ds'];
  return d0.filter(k=>k>=kd(avui)&&k<=DATA_FI).map(k=>{const x=new Date(k+'T12:00:00');
    return {k,n:(k===kd(avui)?'Avui':DS[x.getDay()]+' '+x.getDate())+(DIES.filter(d=>DATES[d]===k).map(d=>' · '+RUTES[d].curt).join(''))};});
}
// direcció del vent: d'on bufa (graus) → punt cardinal, nom català i fletxa cap on va
const VENTS=[['N','tramuntana'],['NE','gregal'],['E','llevant'],['SE','xaloc'],['S','migjorn'],['SO','garbí'],['O','ponent'],['NO','mestral']];
function ventDir(g){ if(g==null||isNaN(g)) return null; const k=Math.round(((g%360)+360)%360/45)%8; return {c:VENTS[k][0],n:VENTS[k][1],g}; }
function fletxa(g,mida){ return `<span class="fv" style="transform:rotate(${(g+180)%360}deg);${mida?'font-size:'+mida+'px':''}" title="bufa de ${Math.round(g)}°">↑</span>`; }
function dirMitjana(a){ let x=0,y=0; a.forEach(([g,w])=>{ if(g==null) return; x+=Math.sin(g*Math.PI/180)*(w||1); y+=Math.cos(g*Math.PI/180)*(w||1); }); return (x||y)?(Math.atan2(x,y)*180/Math.PI+360)%360:null; }
// ---------- Radar de pluja (RainViewer) sobre mapa base, amb la ruta ----------
const RV={fr:null,ts:0,i:0,z:11,play:null,vista:'ruta'};
// a Catalunya: «Amb la ruta» (RainViewer, hi dibuixem la ruta) o «Meteocat» (més precís, però no s'hi pot dibuixar)
function rvSub(){ return esCat(...avisosCentre())?`<div style="position:absolute;left:8px;top:${RV.vista==='mc'?8:44}px;z-index:3;display:flex;gap:6px"><button class="btn s ${RV.vista==='ruta'?'on':''}" data-rv="ruta" style="padding:4px 10px">Amb la ruta</button><button class="btn s ${RV.vista==='mc'?'on':''}" data-rv="mc" style="padding:4px 10px">Meteocat</button></div>`:''; }
function rvSubLliga(){ document.querySelectorAll('#av-map [data-rv]').forEach(b=>b.onclick=()=>{ RV.vista=b.dataset.rv; radarAtura(); const el=$('av-map'); el.dataset.k=''; pintaAvisos(); }); }
async function radarFrames(){ if(RV.fr&&Date.now()-RV.ts<5*60e3) return RV.fr;
  const r=await fetchT('https://api.rainviewer.com/public/weather-maps.json',15000); const j=await r.json();
  RV.fr=(j.radar.past||[]).concat(j.radar.nowcast||[]).map(f=>({t:f.time*1000,u:j.host+f.path})); RV.ts=Date.now(); RV.i=RV.fr.length-1;
  try{ localStorage.setItem(RV_KEY,JSON.stringify({ts:RV.ts,fr:RV.fr})); }catch(e){} return RV.fr; }
// sense cobertura: els últims fotogrames desats (les imatges les guarda el service worker)
const RV_KEY='radar-rainviewer-ultim', RV_CACHE='petjada-rutes-radar-v1';
function radarDesat(){ try{ const d=JSON.parse(localStorage.getItem(RV_KEY)); if(d&&d.fr&&d.fr.length){ RV.fr=d.fr; RV.i=d.fr.length-1; RV.desat=d.ts; return true; } }catch(e){} return false; }
function rvGeo(z,W,H){ let a=[1e9,-1e9,1e9,-1e9]; R.p.forEach(q=>{const [x,y]=wpx(q[0],q[1],z); a=[Math.min(a[0],x),Math.max(a[1],x),Math.min(a[2],y),Math.max(a[3],y)];});
  const cx=(a[0]+a[1])/2, cy=(a[2]+a[3])/2; return {x0:cx-W/2,y0:cy-H/2}; }
function rvTiles(z,W,H,f){ const {x0,y0}=rvGeo(z,W,H), base=[], rad=[], noms=[];
  for(let tx=Math.floor(x0/256);tx<=Math.floor((x0+W)/256);tx++) for(let ty=Math.floor(y0/256);ty<=Math.floor((y0+H)/256);ty++)
    { const E='https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_'; base.push({u:`${E}Base/MapServer/tile/${z}/${ty}/${tx}`,x:tx*256-x0,y:ty*256-y0,s:256}); noms.push({u:`${E}Reference/MapServer/tile/${z}/${ty}/${tx}`,x:tx*256-x0,y:ty*256-y0,s:256}); }
  if(f){ const rz=Math.min(z,7), k=2**(z-rz), sz=256*k;
    for(let tx=Math.floor(x0/sz);tx<=Math.floor((x0+W)/sz);tx++) for(let ty=Math.floor(y0/sz);ty<=Math.floor((y0+H)/sz);ty++)
      rad.push({u:`${f.u}/256/${rz}/${tx}/${ty}/2/1_1.png`,x:tx*sz-x0,y:ty*sz-y0,s:sz}); }
  return {x0,y0,base,rad,noms}; }
// amb cobertura, en segon pla: es descarreguen els fotogrames de la zona perquè quedin desats
let RVPRE=0;
async function radarPrecarrega(){
  if(!navigator.onLine||Date.now()-RVPRE<10*60e3||typeof caches==='undefined') return; RVPRE=Date.now();
  try{ RV.ts=0; const fr=await radarFrames(), W=($('av-map')||{}).clientWidth||380, H=440, z=RV.z, us=new Set();
    fr.forEach(f=>{ const t=rvTiles(z,W,H,f); t.base.concat(t.rad,t.noms).forEach(x=>us.add(x.u)); });
    for(const u of us){ try{ await fetch(u,{mode:'no-cors'}); }catch(e){} }
    const c=await caches.open(RV_CACHE), ks=await c.keys(), vius=fr.map(f=>f.u);
    for(const k of ks){ if(k.url.includes('rainviewer')&&!vius.some(v=>k.url.startsWith(v))) c.delete(k); }
  }catch(e){} }
function radarPinta(){
  const el=$('av-map'), W=el.clientWidth, H=el.clientHeight, z=RV.z, p=R.p;
  const f=RV.fr&&RV.fr[RV.i], T=rvTiles(z,W,H,f), x0=T.x0, y0=T.y0;
  let h='';
  T.base.forEach(t=>{ h+=`<img src="${t.u}" style="position:absolute;left:${t.x}px;top:${t.y}px;width:256px;height:256px" alt="">`; });
  T.rad.forEach(t=>{ h+=`<img src="${t.u}" style="position:absolute;left:${t.x}px;top:${t.y}px;width:${t.s}px;height:${t.s}px;opacity:.8;image-rendering:auto" alt="">`; });
  T.noms.forEach(t=>{ h+=`<img src="${t.u}" style="position:absolute;left:${t.x}px;top:${t.y}px;width:256px;height:256px" alt="">`; });
  const pts=p.map(q=>{const [x,y]=wpx(q[0],q[1],z); return (x-x0).toFixed(1)+','+(y-y0).toFixed(1);}).join(' ');
  const [sx,sy]=wpx(p[0][0],p[0][1],z), [ex,ey]=wpx(p[p.length-1][0],p[p.length-1][1],z);
  let g=`<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="8" opacity=".95" stroke-linejoin="round"/><polyline points="${pts}" fill="none" stroke="#7a3cc8" stroke-width="4" stroke-linejoin="round"/>`+
    (()=>{ const la=p.reduce((a,q)=>a+q[0],0)/p.length, lo=p.reduce((a,q)=>a+q[1],0)/p.length, [cx,cy]=wpx(la,lo,z), [rx]=wpx(la,lo+5/(111.32*Math.cos(la*Math.PI/180)),z), r=rx-cx;
      return `<circle cx="${cx-x0}" cy="${cy-y0}" r="${r}" fill="none" stroke="#7a3cc8" stroke-width="1.5" stroke-dasharray="6 5" opacity=".8"/><text x="${cx-x0+r*0.72+4}" y="${cy-y0-r*0.72}" font-size="11" font-weight="700" fill="#7a3cc8" stroke="#fff" stroke-width="3" paint-order="stroke">5 km</text>`; })()+
    `<circle cx="${sx-x0}" cy="${sy-y0}" r="6" fill="#2e7d32" stroke="#fff" stroke-width="2"/><circle cx="${ex-x0}" cy="${ey-y0}" r="6" fill="#c0392b" stroke="#fff" stroke-width="2"/>`;
  if(lastFix&&!prova){ const [x,y]=wpx(lastFix.lat,lastFix.lon,z); g+=`<circle cx="${x-x0}" cy="${y-y0}" r="7" fill="#1f6fb2" stroke="#fff" stroke-width="3"/>`; }
  const bar=W/2-60;
  h+=`<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0">${g}</svg>`+
    `<div style="position:absolute;left:8px;top:8px;background:#fffd;border-radius:8px;padding:4px 8px;font-weight:700;font-size:13px">${f?new Date(f.t).toLocaleTimeString((window.LOC||'ca-ES'),{hour:'2-digit',minute:'2-digit'})+(!navigator.onLine?' · fa '+fmtFa(Date.now()-f.t)+' · sense cobertura':RV.i===RV.fr.length-1?' · ara':' · fa '+Math.round((RV.fr[RV.fr.length-1].t-f.t)/60000)+' min'):'carregant radar…'}</div>`+
    `<div style="position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px"><button class="btn s" data-rz="1" style="width:36px;flex:0 0 auto;padding:4px">+</button><button class="btn s" data-rz="-1" style="width:36px;flex:0 0 auto;padding:4px">−</button></div>`+
    `<div style="position:absolute;left:8px;right:8px;bottom:8px;display:flex;gap:8px;align-items:center;background:#fffd;border-radius:10px;padding:4px 8px"><button class="btn s" id="rv-play" style="padding:4px 10px;width:auto;flex:0 0 auto">${RV.play?'❚❚':'▶'}</button><input type="range" id="rv-sl" min="0" max="${RV.fr?RV.fr.length-1:0}" value="${RV.i}" style="flex:1"></div>`+
    `<div style="position:absolute;right:4px;bottom:52px;font-size:10px;background:#fffc;padding:1px 4px;border-radius:4px">© RainViewer · © Esri, HERE, Garmin, © OSM</div>`;
  el.innerHTML=h+rvSub(); rvSubLliga();
  el.querySelectorAll('[data-rz]').forEach(b=>b.onclick=()=>{RV.z=Math.max(6,Math.min(11,RV.z+ +b.dataset.rz)); radarPinta();});
  const sl=$('rv-sl'); if(sl) sl.oninput=()=>{RV.i=+sl.value; radarAtura(); radarPinta();};
  const pl=$('rv-play'); if(pl) pl.onclick=()=>{ if(RV.play) radarAtura(); else { RV.play=setInterval(()=>{ if(avZ!=='radar'||$('vmet').hidden){radarAtura();return;} RV.i=(RV.i+1)%RV.fr.length; radarPinta(); },700); } radarPinta(); };
}
// refresc automàtic del radar cada 6 min mentre es mira (Meteocat publica una imatge nova cada 6 min)
setInterval(()=>{ try{ if(avZ!=='radar'||$('vmet').hidden||document.hidden||!navigator.onLine) return;
  const el=$('av-map'); if(el.querySelector('iframe')){ el.dataset.k=''; pintaAvisos(); } else { RV.ts=0; if(!RV.play) radarMostra(); } }catch(e){} },6*60e3);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&avZ==='radar'&&!$('vmet').hidden){ const el=$('av-map'); el.dataset.k=''; RV.ts=0; pintaAvisos(); } });
function radarAtura(){ if(RV.play){ clearInterval(RV.play); RV.play=null; } }
function fmtFa(ms){ const m=Math.round(ms/60000); return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0'); }
async function radarMostra(){ const el=$('av-map'); el.dataset.k='radar';
  if(!navigator.onLine){ el.style.height='440px'; if(radarDesat()) radarPinta(); else el.innerHTML='<p class="nota" style="padding:14px">Sense connexió i sense cap radar desat: obre aquesta pestanya amb cobertura i quedarà guardat l\'últim.</p>'; return; }
  radarPinta(); try{ await radarFrames(); radarPinta(); }catch(e){ el.innerHTML='<p class="nota" style="padding:14px">No s\'ha pogut carregar el radar. Torna-ho a provar amb cobertura.</p>'; } }
// ---------- Mapes de fronts (Met Office: anàlisi + previsió fins a 5 dies) ----------
const FR={k:'fronts-metoffice',i:0,play:null,vista:'mo'};
// l'índex del Met Office no es pot llegir des de l'app (CORS); les imatges sí: provem les passades recents i els passos que existeixen
const FR_B='https://data.consumer-digital.api.metoffice.gov.uk/v1/surface-pressure/colour/';
const imgOk=u=>new Promise(ok=>{ const im=new Image(), t=setTimeout(()=>ok(false),10000); im.onload=()=>{clearTimeout(t);ok(true)}; im.onerror=()=>{clearTimeout(t);ok(false)}; im.src=u; });
async function frontsIndex(){
  let idx=null; try{ idx=JSON.parse(localStorage.getItem(FR.k)); }catch(e){}
  if(navigator.onLine&&(!idx||Date.now()-(idx.ts||0)>30*60e3)){ try{
    const now=Date.now(), c=[]; let r=new Date(now); r.setUTCMinutes(0,0,0); r.setUTCHours(r.getUTCHours()>=12?12:0);
    for(let k=0;k<4;k++){ c.push(new Date(+r-k*12*3600e3)); }
    for(const d of c){ const run=d.toISOString().slice(0,10)+'T'+String(d.getUTCHours()).padStart(2,'0')+'00';
      if(!(await imgOk(FR_B+run+'/FSXX00T_00.gif'))) continue;
      const st=[0,12,24,36,48,60,72,84,96,120], ok=await Promise.all(st.map(h=>imgOk(FR_B+run+'/FSXX00T_'+String(h).padStart(2,'0')+'.gif')));
      const p=st.filter((h,k)=>ok[k]).map(h=>({t:+d+h*3600e3,u:FR_B+run+'/FSXX00T_'+String(h).padStart(2,'0')+'.gif'}));
      idx={issued:+d,ts:now,p}; try{ localStorage.setItem(FR.k,JSON.stringify(idx)); }catch(e){} break; }
  }catch(e){} }
  return idx; }
function frontsAtura(){ if(FR.play){ clearInterval(FR.play); FR.play=null; } }
function frontsTxt(t,base){ const d=new Date(t), h=Math.round((t-base)/3600e3);
  return d.toLocaleDateString((window.LOC||'ca-ES'),{weekday:'short',day:'numeric',month:'short'})+' '+d.toLocaleTimeString((window.LOC||'ca-ES'),{hour:'2-digit',minute:'2-digit'})+(h<=0?' · anàlisi':' · previsió +'+h+' h'); }
async function frontsMostra(){
  const el=$('av-map'); el.dataset.k='fronts'+FR.vista; radarAtura();
  const sub=`<div style="position:absolute;left:8px;top:8px;z-index:2;display:flex;gap:6px"><button class="btn s ${FR.vista==='mo'?'on':''}" data-fv="mo" style="padding:4px 10px">Fronts</button><button class="btn s ${FR.vista==='wi'?'on':''}" data-fv="wi" style="padding:4px 10px">Pressió i vent</button></div>`;
  const lliga=()=>el.querySelectorAll('[data-fv]').forEach(b=>b.onclick=()=>{FR.vista=b.dataset.fv; frontsAtura(); frontsMostra();});
  if(FR.vista==='wi'){ el.style.height='440px';
    if(!navigator.onLine){ el.innerHTML=sub+'<p class="nota" style="padding:50px 14px">Sense connexió: aquest mapa només funciona amb cobertura.</p>'; lliga(); return; }
    const [la,lo]=avisosCentre();
    el.innerHTML=sub+`<iframe src="https://embed.windy.com/embed2.html?lat=41&lon=-4&detailLat=${la.toFixed(3)}&detailLon=${lo.toFixed(3)}&zoom=4&level=surface&overlay=wind&product=ecmwf&menu=&message=true&marker=true&calendar=now&pressure=true&type=map&location=coordinates&metricWind=km%2Fh&metricTemp=%C2%B0C" title="Pressió i vent (Windy)" style="border:0;width:100%;height:100%"></iframe>`; lliga(); return; }
  el.style.height='auto'; el.innerHTML=sub+'<p class="nota" style="padding:50px 14px">Buscant els mapes de fronts més recents…</p>'; lliga();
  const idx=await frontsIndex();
  if(!idx){ el.innerHTML=sub+'<p class="nota" style="padding:50px 14px">No hi ha mapes de fronts desats: obre aquesta pestanya amb cobertura abans de sortir.</p>'; lliga(); return; }
  const P=idx.p, base=P[0].t; if(FR.i>=P.length) FR.i=0;
  const pinta=()=>{ const f=P[FR.i];
    el.innerHTML=sub+`<div style="padding-top:44px;background:#fff"><img src="${f.u}" alt="Mapa de fronts ${frontsTxt(f.t,base)}" style="width:100%;display:block" onerror="this.replaceWith(Object.assign(document.createElement('p'),{className:'nota',style:'padding:20px 14px',textContent:'Aquest mapa no s\\'ha pogut carregar (sense cobertura i no desat).'}))"></div>`+
      `<div style="display:flex;gap:8px;align-items:center;padding:6px 8px;background:#f4f1ea"><button class="btn s" id="fr-play" style="padding:4px 10px">${FR.play?'❚❚':'▶'}</button><input type="range" id="fr-sl" min="0" max="${P.length-1}" value="${FR.i}" style="flex:1"><b style="font-size:13px;white-space:nowrap">${frontsTxt(f.t,base)}</b></div>`+
      `<div style="font-size:10px;text-align:right;padding:2px 6px;color:#6b7478">© Crown Copyright, Met Office · passada de les ${new Date(idx.issued).toLocaleString((window.LOC||'ca-ES'),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</div>`;
    lliga();
    $('fr-sl').oninput=e=>{ FR.i=+e.target.value; frontsAtura(); pinta(); };
    $('fr-play').onclick=()=>{ if(FR.play) frontsAtura(); else FR.play=setInterval(()=>{ if(avZ!=='fronts'||$('vmet').hidden||FR.vista!=='mo'){frontsAtura();return;} FR.i=(FR.i+1)%P.length; pinta(); },1200); pinta(); }; };
  pinta();
  // desa tots els mapes per consultar-los sense cobertura (el service worker els guarda)
  if(navigator.onLine) P.forEach(f=>{ const im=new Image(); im.src=f.u; });
}
// ---------- Avisos meteorològics (Windy, capa CAP) ----------
let avZ='pen';
// zones d'avís de l'AEMET (codi EMMA) amb un centre aproximat, per saber en quina és la ruta
const AV_ZONES=[['ES178','Prepirineu de Barcelona',42.10,1.85],['ES179','Depressió central de Barcelona',41.75,1.85],['ES180','Prelitoral de Barcelona',41.65,2.15],['ES181','Litoral de Barcelona',41.45,2.15],
 ['ES182','Pirineu de Girona',42.32,2.35],['ES183','Prelitoral de Girona',41.95,2.55],['ES184','Empordà',42.20,3.00],['ES185','Litoral sud de Girona',41.75,2.85],['ES186','Vall d\'Aran',42.72,0.80],
 ['ES187','Pirineu de Lleida',42.35,1.20],['ES188','Depressió central de Lleida',41.70,0.85],['ES189','Depressió central de Tarragona',41.25,0.60],['ES190','Prelitoral nord de Tarragona',41.35,1.20],
 ['ES191','Litoral nord de Tarragona',41.15,1.25],['ES192','Litoral sud de Tarragona',40.80,0.65],['ES193','Prelitoral sud de Tarragona',41.00,0.40],['ES099','Pirineu d\'Osca',42.60,0.10],['ES228','Pirineu navarrès',42.90,-1.10]];
function zonaAvisos(){ const [la,lo]=avisosCentre(); let b=null,bd=1e9; AV_ZONES.forEach(z=>{ const d=Math.hypot((z[2]-la)*111,(z[3]-lo)*82); if(d<bd){bd=d;b=z;} }); return bd<70?{id:b[0],n:b[1]}:null; }
const AVT_KEY='avisos-aemet-resum';
let AVT=null; try{ AVT=JSON.parse(localStorage.getItem(AVT_KEY)); }catch(e){}
let AVTBUSY=false, AVTERR=0, AVTMSG='';
const AV_TIPUS={1:'vent',2:'neu i gel',3:'tempestes',4:'boira',5:'calor',6:'fred',7:'fenòmens costaners',8:'incendis',9:'allaus',10:'pluja',12:'inundacions',13:'pluja i inundacions'};
const AV_NIV={2:['groc','#c9a400'],3:['taronja','#d97a00'],4:['vermell','#c0392b']};
async function carregaAvisosTxt(forca){
  const z=zonaAvisos(); if(!z||!navigator.onLine||AVTBUSY) return;
  if(!forca&&AVT&&AVT.zona===z.id&&Date.now()-(AVT.cons||AVT.ts)<15*60e3) return;
  if(!forca&&Date.now()-AVTERR<5*60e3) return;
  AVTBUSY=true;
  // avisos ja resumits per un procés de GitHub cada 30 min (Meteoalarm no es pot llegir directament des del mòbil)
  try{ const r=await fetchT('https://raw.githubusercontent.com/stosalca/tracks-rutes/avisos/avisos.json?t='+Math.floor(Date.now()/3e5),20000); if(!r.ok) throw new Error('HTTP '+r.status); const j=await r.json(), now=Date.now();
    const it=((j.z||{})[z.id]||[]).filter(a=>a.ex>now);
    AVT={ts:j.ts,cons:now,zona:z.id,nom:z.n,it}; try{ localStorage.setItem(AVT_KEY,JSON.stringify(AVT)); }catch(e){}
  }catch(e){ AVTERR=Date.now(); AVTMSG=String(e&&e.message||e); }
  AVTBUSY=false; pintaAvTxt();
}
function pintaAvTxt(){
  const el=$('av-txt'); if(!el) return; const z=zonaAvisos(); if(!z){ el.innerHTML=''; return; }
  if(!AVT||AVT.zona!==z.id){ el.innerHTML=`<p class="nota">⚠ Avisos de l'AEMET · ${esc(z.n)}: ${navigator.onLine?(AVTERR&&!AVTBUSY?'no s\'ha pogut consultar ara; es torna a provar sol.':'consultant…'):'encara no n\'hi ha cap resum desat (cal obrir-ho una vegada amb cobertura).'}</p>`; return; }
  const dh=t=>new Date(t).toLocaleString((window.LOC||'ca-ES'),{weekday:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const cap=`<b>⚠ Avisos de l'AEMET · ${esc(AVT.nom)}</b> <small>(dades de les ${new Date(AVT.ts).toLocaleTimeString((window.LOC||'ca-ES'),{hour:'2-digit',minute:'2-digit'})}${Date.now()-AVT.ts>36e5?', fa '+fmtFa(Date.now()-AVT.ts):''}${navigator.onLine?'':' · sense cobertura'})</small>`;
  const vius=AVT.it.filter(a=>a.ex>Date.now());
  const ll=vius.length?'<ul style="margin:4px 0 0 18px;padding:0">'+vius.map(a=>{ const n=AV_NIV[a.lv]||AV_NIV[4]; return `<li><b style="color:${n[1]}">${n[0]}</b> per ${AV_TIPUS[a.tp]||'fenomen '+a.tp}: ${dh(a.on)} → ${dh(a.ex)}${a.d?'<br><small>'+esc(a.d)+'</small>':''}</li>`; }).join('')+'</ul>'
    :'<div>Cap avís groc, taronja ni vermell vigent ni previst per a aquesta zona (l\'AEMET publica avisos fins a 2-3 dies vista; font: AEMET via Meteoalarm).</div>';
  el.innerHTML=`<div style="background:${vius.length?'#fff4d6':'#eef6ee'};border-radius:10px;padding:8px 10px;margin:0 0 8px;font-size:14px">${cap}${ll}</div>`;
}
function avisosSenseCob(el){ el.style.height='auto'; el.innerHTML=`<p class="nota" style="padding:14px">Sense cobertura: aquest mapa no es pot guardar (és una pàgina de ${esCat(...avisosCentre())&&avZ==='reg'?'Meteocat':'Windy'} incrustada). A dalt tens l'últim resum d'avisos de l'AEMET per a la vostra zona, amb l'hora de la consulta. El radar i els fronts sí que queden desats.</p>`; }
setInterval(()=>{ if(navigator.onLine&&!document.hidden){ carregaAvisosTxt(false); radarPrecarrega(); } }, 3*60e3);
setTimeout(()=>{ try{ if(navigator.onLine){ carregaAvisosTxt(false); radarPrecarrega(); } }catch(e){} }, 8000);
window.addEventListener('online',()=>{ carregaAvisosTxt(false); radarPrecarrega(); pintaAvTxt(); });
window.addEventListener('offline',()=>{ try{ if(!$('vmet').hidden){ $('av-map').dataset.k=''; pintaAvisos(); } }catch(e){} });
function avisosCentre(){ return (()=>{ const p=(typeof R!=='undefined'&&R&&R.p)?R.p:null; if(!p) return [41.7,1.8]; const m=p[Math.floor(p.length/2)]; return [m[0],m[1]]; })(); }
function esCat(la,lo){ return la>40.5&&la<42.9&&lo>0.15&&lo<3.35; }
function pintaAvisos(){
  const el=$('av-map'); if(!el) return; const [la,lo]=avisosCentre(), cat=esCat(la,lo);
  document.querySelectorAll('#av-sel button').forEach(b=>{ b.classList.toggle('on',b.dataset.z===avZ); b.onclick=()=>{avZ=b.dataset.z; el.dataset.k=''; pintaAvisos();}; });
  const z=avZ==='pen'?{lat:40.2,lon:-3.6,zoom:5}:{lat:cat?41.75:la,lon:cat?1.6:lo,zoom:8};
  const u=`https://embed.windy.com/embed2.html?lat=${z.lat}&lon=${z.lon}&detailLat=${la.toFixed(3)}&detailLon=${lo.toFixed(3)}&zoom=${z.zoom}&level=surface&overlay=capAlerts&product=ecmwf&menu=&message=true&marker=true&calendar=now&pressure=&type=map&location=coordinates&detail=&metricWind=km%2Fh&metricTemp=%C2%B0C&radarRange=-1`;
  const MC={reg:['mapaAvisos','Mapa d\'avisos del Meteocat',640],radar:RV.vista==='mc'?['mapaRadar','Última imatge de radar del Meteocat',430]:null}[avZ];
  el.style.height=(cat&&MC?MC[2]:440)+'px';
  if(avZ==='fronts'){ frontsMostra(); }
  else if(cat&&MC){ radarAtura(); const um=`https://static-m.meteo.cat/ginys/${MC[0]}?language=ca&color=2c3e50&target=_blank`;
    if(!navigator.onLine){ el.dataset.k=''; if(avZ==='radar') radarMostra(); else avisosSenseCob(el); }
    else if(el.dataset.k!==um){ el.dataset.k=um; el.innerHTML=`<iframe src="${um}" title="${MC[1]}" scrolling="no" style="border:0;width:100%;height:100%"></iframe>`+(avZ==='radar'?rvSub():''); rvSubLliga(); } }
  else if(avZ==='radar'){ el.style.height='440px'; radarMostra(); }
  else if(!navigator.onLine){ el.dataset.k=''; avisosSenseCob(el); }
  else if(el.dataset.k!==u){ radarAtura(); frontsAtura(); el.dataset.k=u; el.innerHTML=`<iframe src="${u}" title="Avisos meteorològics (Windy)" style="border:0;width:100%;height:100%" allowfullscreen></iframe>`; }
  pintaAvTxt(); if(navigator.onLine) carregaAvisosTxt(false);
  if(avZ==='fronts'){ set('av-nota','<b>Com llegir-lo:</b> les línies són isòbares (pressió igual); com més juntes, més vent. <b>H</b> = anticicló (temps estable), <b>L</b> = borrasca (temps inestable). <b style="color:#1d4fd8">Front fred</b> (triangles blaus): arriba amb ruixats o tempestes, vent fort que gira i baixada de temperatura; després sol aclarir. <b style="color:#d6281e">Front càlid</b> (semicercles vermells): núvols que s\'espessen i pluja feble i llarga, boira a muntanya. <b style="color:#a13bb5">Front oclús</b> (lila): barreja dels dos, pluja persistent. Mira si algun front passa per Catalunya els dies de la sortida i a quina hora. Mapes del Met Office: anàlisi + previsió cada 12 h fins a 3-5 dies; s\'actualitzen cap a les 8:30 i les 20:30 i queden desats per consultar-los sense cobertura. «Pressió i vent» és Windy: toca ▶ a sota per veure l\'evolució dels propers dies.'); }
  else if(cat&&avZ==='reg'){ set('av-nota','Avisos de situació meteorològica de perill (SMP) del Meteocat per comarques: tria el dia (avui, demà, demà passat) i el fenomen (pluja, neu, vent, fred…). Verd = sense perill; groc = moderat; taronja = alt; vermell = molt alt. Per saber en quina comarca és la ruta, mira el municipi de sortida.'); }
  else if(cat&&avZ==='radar'&&RV.vista==='mc'){ set('av-nota','Última imatge del radar del Meteocat: l\'app la refresca sola cada 6 min mentre la mires i quan tornes a obrir l\'app. Fes zoom amb + per acostar-te a la zona de la ruta. Per veure l\'animació de la darrera hora i la predicció a 1 hora, obre el radar del Meteocat amb el botó de sota.'); }
  else if(avZ==='radar'){ set('av-nota','Radar de pluja de les últimes 2 hores (cada 10 min; es refresca sol mentre el mires) amb la ruta en lila (punt verd = sortida, vermell = arribada); el punt blau és on ets. El cercle discontinu marca 5 km al voltant de la ruta: si una taca de pluja hi entra i es mou cap a la línia lila (mira-ho amb ▶), us passarà per sobre.'+(cat?' «Meteocat» mostra el radar del Meteocat, més precís, però sense la ruta.':'')+' Toca ▶ per veure l\'animació i cap on es mou la pluja, o arrossega la barra. Blau clar = pluja feble; groc i vermell = forta; tons rosats = neu. A muntanya el radar pot no veure la pluja feble o la neu de les valls (les muntanyes li fan ombra).'); }
  else set('av-nota',`Colors: <b style="color:#a8a800">moderat</b> · <b style="color:#d97a00">sever</b> · <b style="color:#c0392b">extrem</b>. Toca una zona per llegir l'avís; a sota pots triar «Today / Tomorrow / Later». El marcador és la ruta. `+
    (avZ==='reg'?'Windy dibuixa les zones d\'avís de l\'AEMET i els límits de comarca, però no n\'escriu els noms: ':' ')+(cat?'per veure les comarques amb el seu nom, mira el mapa del Meteocat.':'per al detall per zones, mira l\'AEMET.'));
  set('av-links',(cat?'<a href="https://www.meteo.cat/prediccio/general" target="_blank" rel="noopener">⚠ Avisos del Meteocat per comarques</a>':'')+
    '<a href="https://www.aemet.es/es/eltiempo/prediccion/avisos" target="_blank" rel="noopener">⚠ Avisos de l\'AEMET</a>'+
    `<a href="https://www.windy.com/-Weather-warnings-capAlerts?capAlerts,${la.toFixed(3)},${lo.toFixed(3)},8" target="_blank" rel="noopener">Obrir a Windy</a>`+(cat?'<a href="https://www.meteo.cat/observacions/radar" target="_blank" rel="noopener">Radar del Meteocat</a>':'')+'<a href="https://www.aemet.es/es/eltiempo/observacion/radar" target="_blank" rel="noopener">Radar de l\'AEMET</a>');
}

// ---------- Meteo al vostre pas: previsió a cada punt de la ruta a l'hora prevista de pas ----------
const MPAS_KEY='petjada-ruta-meteo-pas-'+RUTA.id, DATA_DIA=DATES;
let MPAS=null; try{ MPAS=JSON.parse(localStorage.getItem(MPAS_KEY)); }catch(e){}
let pasDia=null, LASTE=null;
const RPREP={}; function rDia(d){ if(d===dia) return R; return RPREP[d]||(RPREP[d]=prepara(d)); }
function puntsPas(){ const o=[]; for(const d of DIES){ const RR=rDia(d); RR.wp.forEach(w=>{ const q=RR.p[w.i]; o.push({id:d+':'+w.k,lat:+q[0].toFixed(4),lon:+q[1].toFixed(4),e:Math.round(q[2])}); }); } return o; }
async function carregaPas(){
  if(!navigator.onLine) return false;
  const P=puntsPas(), v='temperature_2m,apparent_temperature,precipitation_probability,precipitation,snowfall,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,weather_code,freezing_level_height';
  const u='https://api.open-meteo.com/v1/forecast?latitude='+P.map(p=>p.lat).join(',')+'&longitude='+P.map(p=>p.lon).join(',')+'&elevation='+P.map(p=>p.e).join(',')+'&hourly='+v+'&timezone=Europe%2FMadrid&forecast_days='+fDies()+'&wind_speed_unit=kmh';
  try{ const r=await fetchT(u,20000); if(!r.ok) return false; const j=await r.json(); const a=Array.isArray(j)?j:[j];
    const pts={}; P.forEach((p,i)=>{ if(a[i]) pts[p.id]={...p,h:a[i].hourly}; });
    MPAS={ts:Date.now(),pts}; try{ localStorage.setItem(MPAS_KEY,JSON.stringify(MPAS)); }catch(e){}
    return true;
  }catch(e){ return false; }
}
function hKey(t){ const d=new Date(t+30*60e3); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'T'+String(d.getHours()).padStart(2,'0')+':00'; }
// hores de pas: planificades (com la taula de trams) o, si la ruta d'avui està en marxa, recalculades des d'on sou
function horesPas(d){
  const RR=rDia(d), PA=(st.par&&st.par[d])||{}, dd=DATA_DIA[d]||(()=>{const x=new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');})(), base=new Date(dd+'T'+RR.r.sortida+':00');
  let acc=0, stop=0;
  const rows=RR.wp.map((w,k)=>{ if(k>0) acc+=RR.trams[k-1].h; const r={w,k,t:+base+(acc+stop)*3600e3,alt:RR.p[w.i][2],estat:'prev'}; stop+=(PA[w.k]&&PA[w.k].m?+PA[w.k].m:0)/60; return r; });
  const s=st[d]||{}, viu=d===dia&&INI&&LASTE;
  if(viu){ const now=prova&&provaHora?+provaHora:Date.now(); let idx=0; while(idx<R.n-1&&R.cd[idx+1]<=LASTE.d) idx++;
    rows.forEach(r=>{ if(LASTE.d>=R.cd[r.w.i]-30){ r.estat='fet'; const real=r.k>0?(s.pas||{})[r.k-1]:INI; if(real) r.t=+real; }
      else { r.t=now+(horesEntre(idx,r.w.i)+paradesEntre(LASTE.d,r.w.i))*3600e3; r.estat='viu'; } });
    const nx=rows.find(r=>r.estat==='viu'); if(nx) nx.estat='ara'; }
  return {rows,viu};
}
function metPunt(d,k,t){ const p=MPAS&&MPAS.pts[d+':'+k]; if(!p) return null; const i=p.h.time.indexOf(hKey(t)); if(i<0) return null;
  const g=n=>p.h[n]?p.h[n][i]:null; return {t:g('temperature_2m'),at:g('apparent_temperature'),pp:g('precipitation_probability'),pr:g('precipitation'),sn:g('snowfall'),ws:g('wind_speed_10m'),wg:g('wind_gusts_10m'),wd:g('wind_direction_10m'),code:g('weather_code')}; }
function nomCurt(w){ if(w.e) return w.e.length>24?w.e.slice(0,23)+'…':w.e; const n=(w.n||'').split(' · ').slice(1).join(' · ')||w.k; return w.k+' '+(n.length>18?n.slice(0,17)+'…':n); }
function pintaPas(id,d){
  const el=$(id+'-t'); if(!el) return;
  if(!MPAS){ set(id+'-t','<p class="nota">Encara no hi ha previsió per punts: obre la pestanya Meteo amb cobertura.</p>'); set(id+'-st',''); set(id+'-n',''); return; }
  const {rows,viu}=horesPas(d); let n=0;
  let h='<table class="tpas"><thead><tr><th>Punt</th><th>Pas</th><th>Cel</th><th>T (sens.)</th><th>Vent / ratxa</th><th>Pluja</th></tr></thead><tbody>';
  rows.forEach(r=>{ const m=metPunt(d,r.w.k,r.t); const hh=new Date(r.t).toLocaleTimeString((window.LOC||'ca-ES'),{hour:'2-digit',minute:'2-digit'});
    if(!m){ h+=`<tr class="${r.estat==='fet'?'fet':r.estat==='ara'?'ara':''}"><td><b>${esc(nomCurt(r.w))}</b><br><small>${mts(r.alt)}</small></td><td>${hh}</td><td colspan="4"><small>sense previsió per a aquesta hora</small></td></tr>`; return; }
    n++; const c=(v,a,b)=>v>=b?'al':v>=a?'av':'', ct=(v)=>v<=-5?'al':v<=0?'av':'';
    const dir=ventDir(m.wd);
    h+=`<tr class="${r.estat==='fet'?'fet':r.estat==='ara'?'ara':''}"><td><b>${esc(nomCurt(r.w))}</b><br><small>${mts(r.alt)}</small></td><td><b>${hh}</b>${r.estat==='fet'?'<br><small>passat</small>':''}</td>`+
      `<td>${WMO[m.code]||''}${m.sn?' ❄':''}</td><td>${tC(m.t)} <span class="${ct(m.at)}">(${tC(m.at)})</span></td>`+
      `<td>${dir?fletxa(dir.g)+' '+dir.c+' ':''}${Math.round(m.ws)} / <span class="${c(m.wg,40,60)}">${Math.round(m.wg)}</span></td>`+
      `<td><span class="${c(m.pp??0,30,60)}">${m.pp??0} %</span>${m.pr>=0.1?'<br><small>'+m.pr.toFixed(1)+' mm</small>':''}</td></tr>`; });
  h+='</tbody></table>'; set(id+'-t',h);
  const fa=Math.round((Date.now()-MPAS.ts)/60000);
  set(id+'-st',(DIES.length>1?'dia '+(DIES.indexOf(d)+1)+' · ':'')+(viu?'hores recalculades en ruta':'hores planificades'));
  set(id+'-n',(viu?'Hores de pas recalculades amb el vostre ritme i posició: la previsió es mou amb vosaltres. ':'Hores de pas planificades (taula de trams, amb les parades). Quan toqueu «Iniciar ruta», es recalculen amb el ritme real. ')+
    `Previsió a la coordenada i l'alçada de cada punt, per a l'hora de pas (Open-Meteo, actualitzada ${fa<60?'fa '+fa+' min':fa<1440?'fa '+Math.round(fa/60)+' h':new Date(MPAS.ts).toLocaleDateString((window.LOC||'ca-ES'))}). Vent: fletxa = cap on bufa, lletra = d'on ve. En taronja i vermell: ratxes de més de 40/60 km/h, sensació sota 0/−5 °C, pluja de més del 30/60 %.`+(n?'':' Encara massa lluny: la previsió per hores arriba a uns 15 dies.'));
}
function pintaPasTots(){ try{ if(!pasDia) pasDia=dia; const bd=$('mpas-d'); if(bd&&!bd.children.length&&DIES.length>1) bd.innerHTML=DIES.map((d,j)=>`<button data-d="${d}">Dia ${j+1}</button>`).join(''); document.querySelectorAll('#mpas-d button').forEach(b=>{ b.classList.toggle('on',b.dataset.d===pasDia); b.onclick=()=>{pasDia=b.dataset.d; pintaPasTots();}; }); pintaPas('mpas',pasDia); }catch(e){} }
// columnes de la taula per hores segons el dia: punt més baix, Xalet i punt més alt d'aquell dia
function colsMeteo(){
  const d=Object.keys(DATA_DIA).find(k=>DATA_DIA[k]===metDia);
  if(d&&MPAS){ const RR=rDia(d); const ws=RR.wp.map(w=>({w,e:RR.p[w.i][2]}));
    const lo=ws.reduce((a,b)=>b.e<a.e?b:a), hi=ws.reduce((a,b)=>b.e>a.e?b:a), mE=(lo.e+hi.e)/2, mid=ws.filter(x=>x!==lo&&x!==hi).reduce((a,b)=>!a||Math.abs(b.e-mE)<Math.abs(a.e-mE)?b:a,null)||lo;
    const tr=[lo,mid,hi].map(x=>MPAS.pts[d+':'+x.w.k]);
    if(tr.every(Boolean)&&tr[0].h.time[0]===MET.pts[0].h.time[0]) return {H:tr.map(p=>p.h),p:[lo,mid,hi].map(x=>({n:nomCurt(x.w),e:Math.round(x.e)}))}; }
  return {H:MET.pts.map(p=>p.h),p:MET_PTS};
}
function pintaMeteo(){
  const A=MET_PTS[2], c=`${A.lat.toFixed(3)}N${A.lon.toFixed(3)}E${Math.round(A.e)}`, cat=RUTA.catalunya;
  set('met-links',[
    ...(cat?[['Meteocat · predicció','https://www.meteo.cat/prediccio/general'],['Meteocat · Pirineu','https://www.meteo.cat/prediccio/pirineu'],['MeteoMuntanya','https://meteomuntanya.cat/']]:[]),
    [`Meteoblue · ${A.n} (${Math.round(A.e)} m)`,`https://www.meteoblue.com/en/weather/week/${c}`],
    ['Meteoblue · multimodel',`https://www.meteoblue.com/en/weather/forecast/multimodel/${c}`],
    ['Windy',`https://www.windy.com/${A.lat.toFixed(3)}/${A.lon.toFixed(3)}?${A.lat.toFixed(3)},${A.lon.toFixed(3)},12`],
    ['AEMET · muntanya','https://www.aemet.es/ca/eltiempo/prediccion/montana']
  ].map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join(''));
  set('met-nota',`Previsió per hores d'Open-Meteo a tres alçades de la ruta (${MET_PTS.map(p=>esc(p.n)+' '+Math.round(p.e)+' m').join(', ')}), desada per consultar-la sense cobertura. S\'actualitza sola quan hi ha cobertura: cada 20 min els dies de la sortida i cada hora la resta (i sempre que obres aquesta pestanya). Contrasta-la amb el servei meteorològic oficial; els llindars de decisió són els de la fitxa. Cota de neu ≈ isoterma de 0 °C − 300 m.`);
  if(!MET){ set('met-act','sense dades'); set('met-dies',''); set('met-resum','<p class="nota">Toca «Actualitzar previsió» amb connexió.</p>'); set('met-hores',''); set('met-avisos',''); return; }
  const fa=Math.round((Date.now()-MET.ts)/60000);
  set('met-act', 'actualitzada '+(fa<1440?'a les '+new Date(MET.ts).toLocaleTimeString((window.LOC||'ca-ES'),{hour:'2-digit',minute:'2-digit'})+(fa<60?` (fa ${fa} min)`:` (fa ${Math.round(fa/60)} h)`):new Date(MET.ts).toLocaleDateString((window.LOC||'ca-ES'))));
  const dies=diesMeteo(); if(!dies.length){ set('met-resum','<p class="nota">La previsió desada ja no cobreix els propers dies: actualitza-la.</p>'); return; }
  if(!metDia||!dies.find(x=>x.k===metDia)) metDia=(dies.find(x=>x.k===DATES[dia])||dies[0]).k;
  set('met-dies',dies.map(x=>`<button data-k="${x.k}" class="${x.k===metDia?'on':''}">${x.n}</button>`).join(''));
  document.querySelectorAll('#met-dies button').forEach(b=>b.onclick=()=>{metDia=b.dataset.k;pintaMeteo();});
  const CC=colsMeteo(), H=CC.H, T=H[0].time;
  const ix=T.map((t,i)=>t.startsWith(metDia)?i:-1).filter(i=>i>=0);
  const dM=DIES.find(d=>DATES[d]===metDia), finestra=dM?[+RUTES[dM].sortida.slice(0,2),Math.min(23,+LIMIT[dM].h.slice(0,2)+1)]:[7,19];
  const hores=ix.filter(i=>{const h=+T[i].slice(11,13);return h>=finestra[0]&&h<=finestra[1];});
  // resum per alçades (en hores de marxa)
  const mn=(a)=>Math.min(...a), mx=(a)=>Math.max(...a);
  let res='<div class="mres"><span></span>'+CC.p.map(p=>`<b>${esc(p.n)}<br><small style="font-weight:400;opacity:.7">${mts(p.e)}</small></b>`).join('');
  const fila=(nom,f)=>{res+=`<span>${nom}</span>`+H.map(h=>`<span>${f(h)}</span>`).join('');};
  fila('Temp.',h=>`${tC(mn(hores.map(i=>h.temperature_2m[i])))} / ${tC(mx(hores.map(i=>h.temperature_2m[i])))} °C`);
  fila('Sensació mín.',h=>`${tC(mn(hores.map(i=>h.apparent_temperature[i])))} °C`);
  fila('Vent dominant',h=>{ const d=ventDir(dirMitjana(hores.map(i=>[h.wind_direction_10m[i],h.wind_speed_10m[i]]))); return d?`${fletxa(d.g)} ${d.c} <small>${d.n}</small>`:'–'; });
  fila('Ratxa màx.',h=>`${mx(hores.map(i=>h.wind_gusts_10m[i])).toFixed(0)} km/h`);
  fila('Prob. precip.',h=>`${mx(hores.map(i=>h.precipitation_probability[i]??0)).toFixed(0)} %`);
  res+='</div>';
  const iso=mn(hores.map(i=>H[1].freezing_level_height[i]));
  const dd=MET.pts[1].d, di=dd.time.indexOf(metDia);
  res+=`<p class="nota">Hores de marxa ${finestra[0]}–${finestra[1]} h · cota de neu ≈ ${Math.max(0,Math.round((iso-300)/100)*100)} m · sol: ${dd.sunrise[di].slice(11)}–${dd.sunset[di].slice(11)}</p>`;
  set('met-resum',res);
  // avisos orientatius
  const av=[];
  const gmax=mx(hores.map(i=>H[2].wind_gusts_10m[i])), atmin=mn(hores.map(i=>H[2].apparent_temperature[i])), pmax=mx(hores.map(i=>H[1].precipitation_probability[i]??0));
  if(gmax>=60) av.push(['r',`Ratxes fins a ${gmax.toFixed(0)} km/h a les parts altes: valora evitar carenes i cims.`]); else if(gmax>=40) av.push(['',`Ratxes de ${gmax.toFixed(0)} km/h a les parts altes: tallavent i parades a recer.`]);
  if(atmin<=-5) av.push(['r',`Sensació tèrmica de ${tC(atmin)} °C a les parts altes: guants, gorra i capa d'abric a la motxilla de tothom.`]); else if(atmin<=0) av.push(['',`Sensació tèrmica sota zero a les parts altes (${tC(atmin)} °C).`]);
  if(pmax>=50) av.push(['r',`Probabilitat de precipitació fins al ${pmax.toFixed(0)} %.`]); else if(pmax>=25) av.push(['',`Probabilitat de precipitació fins al ${pmax.toFixed(0)} %.`]);
  if(iso-300<1700) av.push(['',`Cota de neu prop de ${Math.max(0,Math.round((iso-300)/100)*100)} m: possible neu o gebre a les parts altes.`]);
  { const dM2=DIES.find(d=>DATES[d]===metDia), seg=dM2&&DIES[DIES.indexOf(dM2)+1];
    if(seg&&DATES[seg]){ const d2=DATES[seg];
      const nit=T.map((t,i)=>i).filter(i=>(T[i].startsWith(metDia)&&+T[i].slice(11,13)>=18)||(T[i].startsWith(d2)&&+T[i].slice(11,13)<=8));
      if(nit.length) av.push(['',`Nit abans del ${RUTES[seg].curt}: mínima ${tC(mn(nit.map(i=>H[1].temperature_2m[i])))} °C (sensació ${tC(mn(nit.map(i=>H[1].apparent_temperature[i])))} °C) a ${MET_PTS[1].e} m.`]); } }
  if(!av.length) av.push(['ok','Sense avisos destacables en les hores de marxa.']);
  set('met-avisos',av.map(([c,t])=>`<div class="mav ${c}">${t}</div>`).join(''));
  // taula per hores: temperatura a dues alçades, vent i precipitació
  let tb=`<table><thead><tr><th>Hora</th><th>Cel</th><th>${esc(CC.p[0].n)}<br>${mts(CC.p[0].e)}</th><th>${esc(CC.p[1].n)}<br>${mts(CC.p[1].e)}</th><th>${esc(CC.p[2].n)}<br>${mts(CC.p[2].e)}</th><th>Vent a ${esc(CC.p[2].n)}<br>${mts(CC.p[2].e)} · km/h<br>mitjà / ratxa</th><th>Precip.<br>mm (prob.)</th></tr></thead><tbody>`;
  hores.forEach(i=>{ const x=H[1], m=H[2], pr=x.precipitation[i]||0, sn=x.snowfall?x.snowfall[i]||0:0;
    tb+=`<tr><td>${T[i].slice(11,16)}</td><td>${WMO[x.weather_code[i]]||''}</td><td>${tC(H[0].temperature_2m[i])} (${tC(H[0].apparent_temperature[i])})</td><td>${tC(x.temperature_2m[i])} (${tC(x.apparent_temperature[i])})</td><td>${tC(m.temperature_2m[i])} (${tC(m.apparent_temperature[i])})</td><td style="white-space:nowrap">${(d=>d?fletxa(d.g)+' '+d.c+' ':'')(ventDir(m.wind_direction_10m[i]))}${Math.round(m.wind_speed_10m[i])} / ${Math.round(m.wind_gusts_10m[i])}</td><td>${pr?pr.toFixed(1):'0'}${sn?' ❄':''} (${x.precipitation_probability[i]??0} %)</td></tr>`; });
  tb+='</tbody></table><p class="nota">Temperatures en °C: temperatura (sensació tèrmica) a tres alçades de la ruta. Vent: la fletxa indica cap on bufa i la lletra d\'on ve (N tramuntana, NE gregal, E llevant, SE xaloc, S migjorn, SO garbí, O ponent, NO mestral). Vent (direcció, mitjà i ratxa) tot al punt més alt i exposat, on n\'hi ha més. ❄ = previsió de neu.</p>';
  set('met-hores',tb);
}

// ---------- Guió per als clients ----------
const FILS=(typeof RUTA!=='undefined'&&RUTA.fils)||{};
const filsDe=inf=>(inf&&Array.isArray(inf.fil))?inf.fil.map(f=>FILS[f]?`<span class="fil" style="background:${esc(FILS[f].col||'#556')}">${esc(FILS[f].nom)}</span>`:'').join(''):'';
function filDelDia(){ const k=(RUTA.filDia||{})[dia]; return FILS[k]||(Object.keys(FILS).length===1?Object.values(FILS)[0]:null); }
var ULTIM_GUIO=null; function pintaGuioAra(){ if(ULTIM_GUIO) pintaGuio(...ULTIM_GUIO); }
function pintaGuio(E,w){
  // si acabes de passar un punt (< 250 m), mostra'n el guió; si no, el del punt següent
  const prev=R.wp[w-1], nx=R.wp[w];
  let p=nx, tag='Al proper punt', dist=`a ${km(Math.max(0,R.cd[nx.i]-E.d))} km`;
  if(prev && E.d-R.cd[prev.i]<250){ p=prev; tag='Ets aquí'; dist=''; }
  if(R.cd[nx.i]-E.d<150){ p=nx; tag='Ets aquí'; dist=''; }
  const inf=p.info;
  set('guio-tag',tag); set('guio-dist',dist); set('guio-nom',esc(p.n));
  set('guio-fil', filsDe(inf));
  const wk=!inf&&WIKI?(WIKI.find(q=>q.dia===DIES.indexOf(dia)&&q.k===p.k)||{}).art:null;
  set('guio-punts', inf? inf.punts.map(x=>`<li>${esc(x)}</li>`).join('') : (wk&&wk.length? wk.map(a=>`<li><b>${esc(a.t)}</b>: ${esc(a.x)}</li>`).join('') : '<li>Sense notes per a aquest punt.</li>'));
  { const c=(npLlegeix()[DIES.indexOf(dia)+'|'+p.k])||{}; if(c.nota||c.web) $('guio-punts').insertAdjacentHTML('afterbegin',(c.nota?`<li><b>Les meves notes:</b> ${esc(c.nota).replace(/\n/g,'<br>')}</li>`:'')+(c.web?`<li><b>Del web:</b> ${esc(c.web.resum||'')}</li>`:'')); }
  ULTIM_GUIO=[E,w];
  set('guio-preg', inf&&inf.pregunta? '❓ '+esc(inf.pregunta):'');
  document.querySelectorAll('#guio-tots details').forEach(d=>d.classList.toggle('act',d.dataset.k===p.k));
}
function pintaGuioTots(){
  const fd=filDelDia(), z=RUTA.zona, altres=Object.values(FILS).filter(f=>f!==fd);
  set('guio-zona', z?`<details class="det" open><summary>${esc(z.titol||'La zona')}</summary><ul>${z.punts.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></details>`:'');
  if(!R.wp.some(x=>x.info)&&!fd){ set('guio-tots',''); return; }
  set('guio-tots', (fd?`<p class="filintro" style="border-color:${esc(fd.col||'#556')}"><b style="color:${esc(fd.col||'#556')}">${esc(fd.nom)}${/[?.!]$/.test(fd.nom)?'':'.'}</b> ${esc(fd.intro||'')}</p>`:'')+
    altres.map(f=>`<p class="filintro" style="border-color:${esc(f.col||'#556')}"><b style="color:${esc(f.col||'#556')}">${esc(f.nom)}${/[?.!]$/.test(f.nom)?'':'.'}</b> ${esc(f.intro||'')}</p>`).join('')+
    R.wp.filter(x=>x.info).map(x=>
    `<details class="det" data-k="${x.k}"><summary>${esc(x.n)} · ${mts(R.p[x.i][2])}</summary>${filsDe(x.info)}<ul>${x.info.punts.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${x.info.pregunta?`<p class="preg">❓ ${esc(x.info.pregunta)}</p>`:''}</details>`).join('')+
    '<p class="nota" style="margin-top:8px">(≈) Topònim situat sobre el mapa per coordenades: confirma\'l al reconeixement.</p>');
}
function pintaFlora(){
  if(typeof FLORA==='undefined') return;
  set('flora', `<details class="det"><summary>${esc(FLORA.titol)}</summary><p>${esc(FLORA.intro)}</p><ul>`+
    FLORA.factors.map(([t,x])=>`<li><b>${esc(t)}:</b> ${esc(x)}</li>`).join('')+`</ul><p><b>Com reconèixer-los</b></p><ul>${FLORA.reconeixer.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="nota">${esc(FLORA.fonts)}</p></details>`+
    `<div id="resum-vess">${pintaResumVessants()}</div>`);
}

function dibuixaPerfil(E){
  const W=600,H=170,l=34,r=8,t=18,b=22, tot=R.cd[R.n-1];
  let mn=1e9,mx=-1e9; R.p.forEach(q=>{mn=Math.min(mn,q[2]);mx=Math.max(mx,q[2])});
  mn=Math.floor((mn-20)/100)*100; mx=Math.ceil((mx+20)/100)*100;
  const X=d=>l+(W-l-r)*d/tot, Y=e=>t+(H-t-b)*(1-(e-mn)/(mx-mn));
  let all='',done='';
  for(let i=0;i<R.n;i++){const s=`${X(R.cd[i]).toFixed(1)},${Y(R.p[i][2]).toFixed(1)} `; all+=s; if(R.cd[i]<=E.d) done+=s;}
  done+=`${X(E.d).toFixed(1)},${Y(E.e).toFixed(1)}`;
  let g='';
  for(let e=mn;e<=mx;e+=100){g+=`<line x1="${l}" x2="${W-r}" y1="${Y(e)}" y2="${Y(e)}" stroke="#eee7da"/>`; if((e/100)%2===0||mx-mn<=400) g+=`<text x="${l-4}" y="${Y(e)+4}" font-size="11" text-anchor="end" fill="#6b7478">${e}</text>`;}
  R.wp.forEach(w=>{const x=X(R.cd[w.i]); g+=`<line x1="${x}" x2="${x}" y1="${t-4}" y2="${H-b}" stroke="#d9d3c6" stroke-dasharray="3 3"/><text x="${x}" y="${t-6}" font-size="10" text-anchor="middle" fill="#1E2A2E" font-weight="700">${esc(lb(w))}</text>`;});
  const base=`${X(0)},${H-b} ${all} ${X(tot)},${H-b}`;
  g+=`<polygon points="${base}" fill="#1E2A2E" opacity=".08"/><polyline points="${all}" fill="none" stroke="#1E2A2E" stroke-width="2"/><polyline points="${done}" fill="none" stroke="#C8553D" stroke-width="3.5"/>`;
  vessants().forEach(s=>{ g+=`<rect x="${X(s.d0)}" y="${H-b+1}" width="${Math.max(0,X(Math.min(s.d1,tot))-X(s.d0))}" height="6" fill="${VTIPUS[s.c].col}"/>`; });
  g+=`<circle cx="${X(E.d)}" cy="${Y(E.e)}" r="6.5" fill="#C8553D" stroke="#fff" stroke-width="2.5"/>`;
  for(let k=0;k<=tot/1000;k+=2) g+=`<text x="${X(k*1000)}" y="${H-6}" font-size="11" text-anchor="middle" fill="#6b7478">${k} km</text>`;
  $('perfil').innerHTML=g;
}
// ---------- Mapa topogràfic ICGC (teselles) ----------
// Mapes base: es poden activar i desactivar; s'apilen en aquest ordre (el primer, a sota). Per afegir-ne un, una línia aquí.
const COB_WMS='https://sig.gencat.cat/ows/wms?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=TELCO_COBERTURA_112&STYLES=&SRS=EPSG:3857&FORMAT=image/png&TRANSPARENT=true';
const IGN=(srv,capa,fmt)=>`https://www.ign.es/wmts/${srv}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${capa}&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=${fmt}`;
const MAPES=[
  {id:'pnoa',nom:'Ortofoto PNOA (Espanya)',curt:'Ortofoto',url:IGN('pnoa-ma','OI.OrthoimageCoverage','image/jpeg'),zmax:17,attr:'© IGN · PNOA'},
  {id:'ignbase',nom:'Mapa base IGN (Espanya)',curt:'IGN base',url:IGN('ign-base','IGNBaseTodo','image/png'),zmax:17,attr:'© IGN'},
  {id:'mtn',cors:true,cors:true,nom:'Topogràfic IGN · MTN (Espanya)',curt:'IGN MTN',url:IGN('mapa-raster','MTN','image/jpeg'),zmax:16,attr:'© IGN · MTN'},
  {id:'icgc',cors:true,cors:true,nom:'Topogràfic ICGC (Catalunya)',curt:'ICGC',url:'https://geoserveis.icgc.cat/servei/catalunya/mapa-base/wmts/topografic/MON3857NW/{z}/{x}/{y}.png',zmax:16,attr:'© ICGC CC BY 4.0'},
  {id:'ignfr',nom:'Plan IGN (França)',curt:'IGN França',url:'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',zmax:18,attr:'© IGN France',cors:true},
  {id:'swiss',nom:'Mapa nacional swisstopo (Suïssa)',curt:'swisstopo',url:'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg',zmax:18,attr:'© swisstopo',cors:true},
  {id:'bmat',nom:'basemap.at (Àustria)',curt:'basemap.at',url:'https://mapsneu.wien.gv.at/basemap/geolandbasemap/normal/google3857/{z}/{y}/{x}.png',zmax:18,attr:'© basemap.at'},
  {id:'topplus',nom:'TopPlusOpen BKG (Alemanya i Europa central)',curt:'TopPlus',url:'https://sgx.geodatenzentrum.de/wmts_topplus_open/tile/1.0.0/web/default/WEBMERCATOR/{z}/{y}/{x}.png',zmax:18,attr:'© BKG (TopPlusOpen)',cors:true},
  {id:'kartv',nom:'Topografisk Kartverket (Noruega)',curt:'Kartverket',url:'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png',zmax:18,attr:'© Kartverket'},
  {id:'esriimg',nom:'Foto aèria Esri (tot el món)',curt:'Esri foto',url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',zmax:18,attr:'Foto © Esri, Maxar, Earthstar',cors:true,mon:true},
  {id:'esritopo',nom:'Topogràfic Esri (tot el món)',curt:'Esri topo',url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',zmax:18,attr:'© Esri, HERE, Garmin, USGS',cors:true,mon:true},
  {id:'otm',nom:'OpenTopoMap (tot el món)',curt:'OpenTopoMap',url:'https://tile.opentopomap.org/{z}/{x}/{y}.png',zmax:17,attr:'© OpenTopoMap (CC-BY-SA)',cors:true,mon:true},
  {id:'cob112',nom:'Cobertura teòrica del 112 (Catalunya, groc = hi ha cobertura)',curt:'Cobertura 112',wms:COB_WMS+'&WIDTH=256&HEIGHT=256&BBOX={bbox}',url:'',zmax:16,attr:'Cobertura 112 © Generalitat (CTTI)'},
  {id:'pend',nom:'Pendents de més de 30° (terreny d\'allaus)',curt:'Pendents',gen:'pend',url:'',zmax:15,attr:'Pendents: model del terreny (Terrarium)'},
  {id:'strava',nom:'Heatmap de Strava (per on passa la gent)',curt:'Strava',attr:'© Strava (heatmap)',url:'',zmax:12}];
const TZMAX=16, ZMIN=12, ZMAX=18;
const MAPES_KEY='petjada-rutes-mapes-on';
// a Catalunya, l'ICGC; a la resta, el topogràfic de l'IGN
function aCatalunya(lat,lon){ return lat>40.5&&lat<42.9&&lon>0.15&&lon<3.35&&!(lat<41.0&&lon<0.6); }
// països i zones: mapes recomanats i telèfon d'emergències (el país es detecta pel punt d'inici i es pot canviar)
const PAISOS=[
  {id:'cat',nom:'Catalunya',cc:'es',bbv:[40.5,0.15,42.9,3.35],mapes:['icgc','mtn','pnoa'],emerg:'112',t:(a,o)=>aCatalunya(a,o)},
  {id:'ad',nom:'Andorra',cc:'ad',mapes:['icgc','otm'],emerg:'112',bb:[42.42,1.40,42.66,1.79]},
  {id:'pt',nom:'Portugal',cc:'pt',bbv:[36.9,-9.6,42.2,-6.2],mapes:['otm','esritopo'],emerg:'112',bb:[36.9,-9.6,42.2,-6.2],t:(a,o)=>a>36.9&&a<42.2&&o>-9.6&&o<(a>41.9?-8.1:a>40.2?-6.8:a>38.8?-7.0:-7.4)},
  {id:'es',nom:'Espanya',cc:'es',bbv:[36.0,-9.4,43.8,3.35],mapes:['mtn','ignbase','pnoa'],emerg:'112',t:(a,o)=>(a>35.9&&a<43.8&&o>-9.4&&o<3.35&&!(a>43.35&&o>-1.75)&&!(a>42.9&&o>-0.2))||(a>27.5&&a<29.5&&o>-18.3&&o<-13.3)||(a>38.6&&a<40.1&&o>1.1&&o<4.4)},
  {id:'ch',nom:'Suïssa',cc:'ch',mapes:['swiss','otm'],emerg:'112 · rescat 1414 (Rega)',bb:[45.82,5.95,47.81,10.49]},
  {id:'at',nom:'Àustria',cc:'at',mapes:['bmat','otm','topplus'],emerg:'112 · rescat de muntanya 140',bb:[46.37,9.53,49.02,17.16]},
  {id:'si',nom:'Eslovènia',cc:'si',mapes:['otm','topplus'],emerg:'112',bb:[45.42,13.38,46.88,16.6]},
  {id:'it',nom:'Itàlia',cc:'it',mapes:['otm','esritopo'],emerg:'112 (soccorso alpino 118)',bb:[36.6,6.6,47.1,18.6]},
  {id:'fr',nom:'França',cc:'fr',mapes:['ignfr','otm'],emerg:'112',bb:[41.3,-5.2,51.1,9.6]},
  {id:'de',nom:'Alemanya',cc:'de',mapes:['topplus','otm'],emerg:'112',bb:[47.27,5.87,55.06,15.04]},
  {id:'no',nom:'Noruega',cc:'no',mapes:['kartv','otm'],emerg:'112 · ambulància 113',bb:[57.9,4.5,71.3,31.2]},
  {id:'gr',nom:'Grècia',cc:'gr',mapes:['otm','esritopo'],emerg:'112',bb:[34.8,19.3,41.8,29.7]},
  {id:'tr',nom:'Turquia',cc:'tr',mapes:['otm','esritopo'],emerg:'112',bb:[35.8,25.6,42.2,44.9]},
  {id:'ma',nom:'Marroc',cc:'ma',mapes:['otm','esritopo'],emerg:'19 (policia) · 15 (ambulància) · 177 (gendarmeria)',bb:[27.6,-13.2,35.95,-1.0]},
  {id:'np',nom:'Nepal',cc:'np',mapes:['otm','esritopo'],emerg:'100 (policia) · 102 (ambulància) · 1144 (policia turística)',bb:[26.3,80.0,30.5,88.3]},
  {id:'pe',nom:'Perú',cc:'pe',mapes:['otm','esritopo'],emerg:'105 (policia) · 116 (bombers) · 106 (ambulància)',bb:[-18.4,-81.4,-0.03,-68.6]},
  {id:'bo',nom:'Bolívia',cc:'bo',mapes:['otm','esritopo'],emerg:'110 (policia) · 118 (ambulància)',bb:[-22.9,-69.7,-9.6,-57.4]},
  {id:'cl',nom:'Xile',cc:'cl',mapes:['otm','esritopo'],emerg:'133 (carabineros) · 131 (ambulància) · 132 (bombers)',bb:[-56,-75.8,-17.5,-67.0]},
  {id:'ar',nom:'Argentina',cc:'ar',mapes:['otm','esritopo'],emerg:'911 · 107 (ambulància)',bb:[-55.1,-73.6,-21.7,-53.6]},
  {id:'ec',nom:'Equador',cc:'ec',mapes:['otm','esritopo'],emerg:'911',bb:[-5.0,-81.1,1.5,-75.2]},
  {id:'co',nom:'Colòmbia',cc:'co',mapes:['otm','esritopo'],emerg:'123',bb:[-4.3,-79.0,12.5,-66.8]},
  {id:'mx',nom:'Mèxic',cc:'mx',mapes:['otm','esritopo'],emerg:'911',bb:[14.5,-118.4,32.7,-86.7]},
  {id:'mon',nom:'Altres països',cc:'',mapes:['otm','esritopo','esriimg'],emerg:'112 (o el número local)'}];
function paisDe(a,o){ return PAISOS.find(p=>p.t?p.t(a,o):p.bb?(a>=p.bb[0]&&a<=p.bb[2]&&o>=p.bb[1]&&o<=p.bb[3]):true); }
const PAIS_KEY='petjada-pais-'+RUTA.id;
const PAISA_KEY='petjada-paisauto-'+RUTA.id;
function paisRuta(){ let id=null, au=null; try{ id=localStorage.getItem(PAIS_KEY); au=localStorage.getItem(PAISA_KEY); }catch(e){} const p0=RUTES[DIES[0]].pts[0];
  return PAISOS.find(p=>p.id===id)||PAISOS.find(p=>p.id===au)||paisDe(p0[0],p0[1]); }
// afina el país amb Nominatim (una sola vegada per ruta, amb connexió): la caixa aproximada falla a les fronteres
(async()=>{ try{ if(localStorage.getItem(PAISA_KEY)||!navigator.onLine) return; const p0=RUTES[DIES[0]].pts[0], abans=paisRuta().id;
  const j=await (await fetchT(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=3&lat=${p0[0]}&lon=${p0[1]}`,10000)).json();
  const cc=(j.address&&j.address.country_code||'').toLowerCase(); if(!cc) return;
  const p=cc==='es'&&aCatalunya(p0[0],p0[1])?PAISOS[0]:(PAISOS.find(x=>x.cc===cc&&x.id!=='cat')||PAISOS.find(x=>x.id==='mon'));
  localStorage.setItem(PAISA_KEY,p.id); if(p.id!==abans&&!localStorage.getItem(PAIS_KEY)){ for(const [k,img] of M.imgs) img.remove(); M.imgs.clear(); dibuixaMapa(); try{ estatMapes(); }catch(e){} }
}catch(e){} })();
function mapesOn(){ let m=null; try{ m=JSON.parse(localStorage.getItem(MAPES_KEY+'-'+paisRuta().id)||(paisRuta().id==='cat'||paisRuta().id==='es'?localStorage.getItem(MAPES_KEY):'null')); }catch(e){}
  if(!Array.isArray(m)||!m.length){ m=[paisRuta().mapes[0]]; }
  return MAPES.filter(x=>m.includes(x.id)).map(x=>x.id==='strava'?capaStrava(x):x); }
function desaMapes(ids){ try{localStorage.setItem(MAPES_KEY+'-'+paisRuta().id,JSON.stringify(ids))}catch(e){} }
const M={z:15,cx:null,cy:null,follow:true,imgs:new Map(),E:null,ptrs:new Map(),pinch:null};
function wpx(lat,lon,z){const s=256*2**z, la=rad(lat); return [(lon+180)/360*s,(1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*s];}
function tileUrl(z,x,y,L){ L=L||mapesOn()[0]||MAPES.find(m=>m.id==='otm'); if(L.gen) return '';
  if(L.wms){ const E=20037508.342789244, s=2*E/2**z; return L.wms.replace('{bbox}',[-E+x*s,E-(y+1)*s,-E+(x+1)*s,E-y*s].map(v=>v.toFixed(2)).join(',')); }
  return L.url.replace('{z}',z).replace('{x}',x).replace('{y}',y);}
function dibuixaMapa(E){
  if(E) M.E=E; E=M.E; if(!E) return;
  const el=$('tmap'), W=el.clientWidth, H=el.clientHeight; if(!W) return;
  // seguiment com al Land: centrat en la nostra posició, zoom automàtic segons la velocitat i una mica de mapa per davant
  if(M.follow&&gpsBo()&&!PRINT&&M.autoZ!==false){ const v=lastFix.speed||0, zt=v>6?14:v>2.2?15:16; if(zt!==M.z) M.z=zt; }
  if(M.follow||M.cx==null){ if(gpsBo()&&!PRINT){ [M.cx,M.cy]=wpx(lastFix.lat,lastFix.lon,M.z); const h=rumbActual(); M.hDib=h;
      if(M.follow&&h!=null){ const r=h*Math.PI/180, d=Math.min(W,H)*0.22; M.cx+=Math.sin(r)*d; M.cy-=Math.cos(r)*d; } }
    else [M.cx,M.cy]=wpx(E.lat,E.lon,M.z); }
  const x0=M.cx-W/2, y0=M.cy-H/2, keep=new Set(), cont=$('tiles'), ON=mapesOn();
  ON.forEach((L,li)=>{ const tz=Math.min(M.z,L.zmax), ts=256*2**(M.z-tz), n=2**tz;
  for(let tx=Math.floor(x0/ts);tx<=Math.floor((x0+W)/ts);tx++) for(let ty=Math.floor(y0/ts);ty<=Math.floor((y0+H)/ts);ty++){
    if(ty<0||ty>=n) continue;
    const key=L.id+'/'+tz+'/'+tx+'/'+ty; keep.add(key);
    let img=M.imgs.get(key);
    if(!img&&L.gen&&!window.pendTile) continue; // la capa de pendents es genera quan el mòdul de neu ja és a punt
    if(!img){ img=new Image(); img.alt=''; img.decoding='async'; img.onerror=()=>{img.style.visibility='hidden'}; if(L.gen){ if(window.pendTile) window.pendTile(tz,tx,ty).then(u=>{ if(u) img.src=u; else img.style.visibility='hidden'; }); } else img.src=tileUrl(tz,tx,ty,L); cont.appendChild(img); M.imgs.set(key,img); }
    img.style.zIndex=li+1; if(L.id==='strava'){ img.style.mixBlendMode='multiply'; } else if(L.gen){ img.style.opacity=1; } else if(li>0) img.style.opacity=.85;
    img.style.left=(tx*ts-x0)+'px'; img.style.top=(ty*ts-y0)+'px'; img.style.width=img.style.height=ts+'px';
  } });
  if($('m-attr')) $('m-attr').textContent=[...ON.map(L=>L.attr),...(SND.on&&SND.rels&&SND.rels.length?['Senders: Waymarked Trails']:[]),'© OpenStreetMap ODbL'].join(' · ');
  for(const [k,img] of M.imgs) if(!keep.has(k)){ img.remove(); M.imgs.delete(k); }
  dibuixaOSM(x0,y0,W,H);
  // capa del track
  const P=(lat,lon)=>{const [x,y]=wpx(lat,lon,M.z);return [x-x0,y-y0]};
  let all='',done='';
  for(let i=0;i<R.n;i++){const [a,b]=P(R.p[i][0],R.p[i][1]); const s=a.toFixed(1)+','+b.toFixed(1)+' '; all+=s; if(R.cd[i]<=E.d) done+=s;}
  const [cx,cy]=P(E.lat,E.lon); done+=cx.toFixed(1)+','+cy.toFixed(1);
  const OPA=M.opa==null?1:M.opa;
  let g=`<g opacity="${OPA}"><polyline points="${all}" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round" opacity=".8"/>`+
        `<polyline points="${all}" fill="none" stroke="#7a3cc8" stroke-width="4" stroke-linejoin="round"/>`+
        `<polyline points="${done}" fill="none" stroke="#C8553D" stroke-width="5" stroke-linejoin="round"/></g>`;
  const PBOFF=pbOff(); if(M.pb!==false) plansB().forEach(b=>{ if(b.pts.length<2||PBOFF.includes(b.id)) return; let ps=''; b.pts.forEach(q=>{const [a,c]=P(q[0],q[1]); ps+=a.toFixed(1)+','+c.toFixed(1)+' ';});
    g+=`<polyline points="${ps}" fill="none" stroke="#fff" stroke-width="6" opacity=".7"/><polyline points="${ps}" fill="none" stroke="#C55A11" stroke-width="3.5" stroke-dasharray="8 6"/>`;
    const m=b.pts[Math.floor(b.pts.length/2)], [a,c]=P(m[0],m[1]);
    g+=`<text x="${a+6}" y="${c+14}" font-size="13" font-weight="800" fill="#C55A11" paint-order="stroke" stroke="#fff" stroke-width="4">${b.id}</text>`; });
  if(M.pb!==false) aplus().forEach(b=>{ if(b.pts.length<2) return; let ps=''; b.pts.forEach(q=>{const [a,c]=P(q[0],q[1]); ps+=a.toFixed(1)+','+c.toFixed(1)+' ';});
    g+=`<polyline points="${ps}" fill="none" stroke="#fff" stroke-width="6" opacity=".7"/><polyline points="${ps}" fill="none" stroke="#2e8b57" stroke-width="3.5" stroke-dasharray="3 5" stroke-linecap="round"/>`;
    const m=b.pts[Math.floor(b.pts.length/2)], [a,c]=P(m[0],m[1]); g+=`<text x="${a+6}" y="${c+14}" font-size="13" font-weight="800" fill="#2e8b57" paint-order="stroke" stroke="#fff" stroke-width="4">${esc(b.id)}</text>`; });
  const etq=[];
  R.wp.forEach(w=>{const [a,b]=P(R.p[w.i][0],R.p[w.i][1]); if(a<-50||a>W+50||b<-50||b>H+50) return;
    const lab=lb(w), ja=etq.find(e=>Math.hypot(e.a-a,e.b-b)<18);
    if(ja){ if(!ja.l.includes(lab)) ja.l.push(lab); } else etq.push({a,b,l:[lab]}); });
  etq.forEach(e=>{ g+=`<circle cx="${e.a}" cy="${e.b}" r="6" fill="#fff" stroke="#1E2A2E" stroke-width="2.5"/><text x="${e.a+9}" y="${e.b-7}" font-size="14" font-weight="800" fill="#1E2A2E" paint-order="stroke" stroke="#fff" stroke-width="4">${e.l.join(' / ')}</text>`; });
  const mpp=156543.03*Math.cos(rad(E.lat))/2**M.z;
  const real=!PRINT&&gpsBo(), Fm=real?foraRuta(E):null;
  if(Fm){ const [a,b]=P(lastFix.lat,lastFix.lon); g+=`<line x1="${a}" y1="${b}" x2="${cx}" y2="${cy}" stroke="#fff" stroke-width="6" opacity=".8"/><line x1="${a}" y1="${b}" x2="${cx}" y2="${cy}" stroke="#1f6fb2" stroke-width="3" stroke-dasharray="7 5"/>`; }
  if(!PRINT&&(!real||Fm)) g+=`<circle cx="${cx}" cy="${cy}" r="${real?6:9}" fill="#C8553D" stroke="#fff" stroke-width="${real?2.5:3}"/>`;
  if(lastFix&&!prova&&!PRINT){const [a,b]=P(lastFix.lat,lastFix.lon), vell=!gpsBo(), h=rumbActual(); g+=`<circle cx="${a}" cy="${b}" r="${Math.max(10,Math.min(150,lastFix.acc/mpp))}" fill="#1f6fb2" opacity="${vell?.08:.18}"/>`+
    `<g id="jo" transform="translate(${a},${b})"><path id="jo-con" d="M0,0 L-26,-62 A67,67 0 0,1 26,-62 Z" fill="#1f6fb2" opacity="${h==null?0:.16}" transform="rotate(${h||0})"/><circle r="14" fill="#fff" stroke="#1f6fb2" stroke-width="1"/>`+
    (h==null?`<circle r="8.5" fill="${vell?'#8da9c0':'#1f6fb2'}"/>`:`<path id="jo-fl" d="M0,-16 L11,12 L0,6 L-11,12 Z" fill="${vell?'#8da9c0':'#1f6fb2'}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round" transform="rotate(${h})"/>`)+`</g>`;}
  const bar=[50,100,200,500,1000,2000].find(m=>m/mpp>=70)||2000;
  g+=`<line x1="10" x2="${10+bar/mpp}" y1="${H-24}" y2="${H-24}" stroke="#1E2A2E" stroke-width="3"/><text x="10" y="${H-29}" font-size="12" font-weight="700" fill="#1E2A2E" paint-order="stroke" stroke="#fff" stroke-width="3">${bar>=1000?bar/1000+' km':bar+' m'}</text>`;
  const sv=$('tover'); sv.setAttribute('viewBox',`0 0 ${W} ${H}`); sv.innerHTML=g;
  $('m-seg').classList.toggle('on',M.follow);
}
function zoomMapa(dz,fx,fy){
  const z=Math.max(ZMIN,Math.min(ZMAX,M.z+dz)); if(z===M.z||M.cx==null) return; M.autoZ=false;
  const el=$('tmap'), W=el.clientWidth, H=el.clientHeight, f=2**(z-M.z);
  // manté fix el punt sota el dit (fx,fy) o el centre
  const px=(fx??W/2)-W/2, py=(fy??H/2)-H/2;
  M.cx=(M.cx+px)*f-px; M.cy=(M.cy+py)*f-py; M.z=z; dibuixaMapa();
}
(function(){
  const el=$('tmap');
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId); M.ptrs.set(e.pointerId,[e.clientX,e.clientY]); if(M.ptrs.size===2){const [a,b]=[...M.ptrs.values()]; M.pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);}});
  el.addEventListener('pointermove',e=>{ if(!M.ptrs.has(e.pointerId)) return;
    const prev=M.ptrs.get(e.pointerId); M.ptrs.set(e.pointerId,[e.clientX,e.clientY]);
    if(M.ptrs.size===1){ M.cx-=e.clientX-prev[0]; M.cy-=e.clientY-prev[1]; M.follow=false; dibuixaMapa(); }
    else if(M.ptrs.size===2&&M.pinch){ const [a,b]=[...M.ptrs.values()], d=Math.hypot(a[0]-b[0],a[1]-b[1]), r=el.getBoundingClientRect();
      const fx=(a[0]+b[0])/2-r.left, fy=(a[1]+b[1])/2-r.top;
      if(d/M.pinch>1.45){zoomMapa(1,fx,fy);M.pinch=d;} else if(d/M.pinch<0.69){zoomMapa(-1,fx,fy);M.pinch=d;} }});
  // si movem el mapa amb el dit, al cap de 20 s torna a seguir la nostra posició (com al Land)
  const up=e=>{M.ptrs.delete(e.pointerId); if(M.ptrs.size<2) M.pinch=null; clearTimeout(M.tRec); if(!M.follow) M.tRec=setTimeout(()=>{ if(!M.follow&&gpsBo()){ M.follow=true; dibuixaMapa(); } },20000); };
  el.addEventListener('pointerup',up); el.addEventListener('pointercancel',up);
  el.addEventListener('dblclick',e=>{const r=el.getBoundingClientRect(); zoomMapa(1,e.clientX-r.left,e.clientY-r.top);});
  el.addEventListener('wheel',e=>{e.preventDefault(); const r=el.getBoundingClientRect(); zoomMapa(e.deltaY<0?1:-1,e.clientX-r.left,e.clientY-r.top);},{passive:false});
  $('m-in').onclick=e=>{e.stopPropagation();zoomMapa(1)}; $('m-out').onclick=e=>{e.stopPropagation();zoomMapa(-1)};
  $('m-seg').onclick=e=>{e.stopPropagation();M.follow=true;M.autoZ=true;dibuixaMapa();};
  ['m-in','m-out','m-seg','m-bru'].forEach(id=>$(id).addEventListener('pointerdown',e=>e.stopPropagation()));
  window.addEventListener('resize',()=>dibuixaMapa());
})();

// ---------- Camins d'OpenStreetMap (dades vectorials, desades per anar sense cobertura) ----------
const OSM_KEY='https://petjada.local/osm-camins-'+RUTA.id+'.json';  // clau interna a la memòria cau
const OSM={ways:null,on:true};
// estils: 0 carretera, 1 camí asfaltat/secundari, 2 pista, 3 corriol, 4 escales
const OSTY=[
  {c:'#555',w:6,cw:'#fff',iw:4},
  {c:'#777',w:4.5,cw:'#fff',iw:2.5},
  {c:'#8b5a2b',w:2.6,d:'7 4'},
  {c:'#d0342c',w:2.4,d:'4 3'},
  {c:'#d0342c',w:3,d:'1.5 2.5'}];
function tipusOSM(h){
  if(/^(motorway|trunk|primary|secondary|tertiary)/.test(h)) return 0;
  if(/^(unclassified|residential|service|living_street|road)$/.test(h)) return 1;
  if(h==='track') return 2;
  if(h==='steps') return 4;
  if(/^(path|footway|bridleway|cycleway|pedestrian)$/.test(h)) return 3;
  return -1;
}
function bboxRutes(){
  let s=90,w=180,n=-90,e=-180;
  for(const k of DIES) for(const p of RUTES[k].pts){s=Math.min(s,p[0]);n=Math.max(n,p[0]);w=Math.min(w,p[1]);e=Math.max(e,p[1]);}
  return [s-0.0135,w-0.018,n+0.0135,e+0.018].map(v=>+v.toFixed(5));
}
// Lector mínim de teselles vectorials (Mapbox Vector Tile / protobuf)
function llegeixMVT(buf){
  const u=new Uint8Array(buf); let p=0;
  const vint=()=>{let r=0,m=1,b; do{b=u[p++]; r+=(b&127)*m; m*=128;}while(b&128); return r;};
  const salta=t=>{ if(t===0) vint(); else if(t===1) p+=8; else if(t===2){const l=vint(); p+=l;} else if(t===5) p+=4; };
  const str=(a,b)=>new TextDecoder().decode(u.subarray(a,b));
  const packed=()=>{const l=vint(),e=p+l,o=[]; while(p<e) o.push(vint()); return o;};
  const layers=[];
  while(p<u.length){ const k=vint(), f=k>>3, t=k&7;
    if(f===3&&t===2){ const l=vint(), e=p+l, L={name:'',keys:[],vals:[],feats:[],extent:4096};
      while(p<e){ const k2=vint(), f2=k2>>3, t2=k2&7;
        if(f2===1){const l2=vint(); L.name=str(p,p+l2); p+=l2;}
        else if(f2===3){const l2=vint(); L.keys.push(str(p,p+l2)); p+=l2;}
        else if(f2===5) L.extent=vint();
        else if(f2===4){ const l2=vint(), e2=p+l2; let v=null;
          while(p<e2){ const k3=vint(), f3=k3>>3, t3=k3&7;
            if(f3===1){const l3=vint(); v=str(p,p+l3); p+=l3;} else if(t3===0){v=vint();} else salta(t3); }
          L.vals.push(v); }
        else if(f2===2){ const l2=vint(), e2=p+l2, F={tags:[],type:0,geom:[]};
          while(p<e2){ const k3=vint(), f3=k3>>3, t3=k3&7;
            if(f3===2) F.tags=packed(); else if(f3===3) F.type=vint(); else if(f3===4) F.geom=packed(); else salta(t3); }
          L.feats.push(F); }
        else salta(t2);
      }
      layers.push(L);
    } else salta(t);
  }
  return layers;
}
function liniesMVT(g){ // ordres de geometria → llistes de punts (coordenades de la tesella)
  const out=[]; let x=0,y=0,i=0,cur=null;
  const zz=n=>(n>>>1)^-(n&1);
  while(i<g.length){ const c=g[i++], cmd=c&7, n=c>>3;
    for(let j=0;j<n;j++){
      if(cmd===7){ continue; }
      x+=zz(g[i++]); y+=zz(g[i++]);
      if(cmd===1){ cur=[x,y]; out.push(cur); } else cur.push(x,y);
    } }
  return out;
}
function tipusOFM(cl,sub){
  if(/^(motorway|trunk|primary|secondary|tertiary)$/.test(cl)) return 0;
  if(cl==='minor'||cl==='service') return 1;
  if(cl==='track') return 2;
  if(cl==='path') return sub==='steps'?4:3;
  return -1;
}
async function fetchT(u,ms){ const c=new AbortController(), t=setTimeout(()=>c.abort(),ms); try{ return await fetch(u,{signal:c.signal}); } finally{ clearTimeout(t); } }
async function descarregaOFM(){
  const tj=await (await fetchT('https://tiles.openfreemap.org/planet',20000)).json();
  const tpl=tj.tiles[0], Z=14, [S,W,N,E]=bboxRutes();
  const [xa,ya]=wpx(N,W,Z), [xb,yb]=wpx(S,E,Z), tls=[];
  for(let x=Math.floor(xa/256);x<=Math.floor(xb/256);x++) for(let y=Math.floor(ya/256);y<=Math.floor(yb/256);y++) tls.push([x,y]);
  const ways=[]; let fet=0, i=0;
  const worker=async()=>{ while(i<tls.length){ const [tx,ty]=tls[i++];
    const r=await fetchT(tpl.replace('{z}',Z).replace('{x}',tx).replace('{y}',ty),20000); if(!r.ok) throw new Error('tesella '+r.status);
    for(const L of llegeixMVT(await r.arrayBuffer())){ if(L.name!=='transportation') continue;
      const ki=L.keys.indexOf('class'), si=L.keys.indexOf('subclass');
      for(const F of L.feats){ if(F.type!==2) continue; let cl='',sub='';
        for(let j=0;j<F.tags.length;j+=2){ if(F.tags[j]===ki) cl=L.vals[F.tags[j+1]]; else if(F.tags[j]===si) sub=L.vals[F.tags[j+1]]; }
        const t=tipusOFM(cl,sub); if(t<0) continue;
        for(const ln of liniesMVT(F.geom)){ const xy=[];
          for(let k=0;k<ln.length;k+=2) xy.push(+((tx+ln[k]/L.extent)/2**Z*256).toFixed(7), +((ty+ln[k+1]/L.extent)/2**Z*256).toFixed(7));
          if(xy.length>=4) ways.push({t,xy}); } } }
    fet++; $('osm-estat').textContent=`Descarregant camins d'OpenStreetMap… ${fet}/${tls.length}`; } };
  await Promise.all([worker(),worker(),worker()]);
  return {font:'OpenFreeMap',ways};
}
async function descarregaOverpass(){
  const [S,W,N,E]=bboxRutes();
  const q=`[out:json][timeout:50];way["highway"](${S},${W},${N},${E});out geom;`;
  for(const u of [0]){
    try{ const j=await ovQ(q,180000), ways=[];
      for(const el of j.elements||[]){ if(el.type!=='way'||!el.geometry||!el.tags) continue;
        const t=tipusOSM(el.tags.highway||''); if(t<0) continue;
        const xy=[]; for(const g of el.geometry){const [x,y]=wpx(g.lat,g.lon,0); xy.push(x,y);} ways.push({t,xy}); }
      return {font:'Overpass',ways};
    }catch(e){}
  }
  throw new Error('overpass');
}
function preparaWays(d){
  const ways=d.ways.map(w=>{ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(let i=0;i<w.xy.length;i+=2){x0=Math.min(x0,w.xy[i]);x1=Math.max(x1,w.xy[i]);y0=Math.min(y0,w.xy[i+1]);y1=Math.max(y1,w.xy[i+1]);}
    return {t:w.t,xy:w.xy,bb:[x0,y0,x1,y1]}; });
  ways.sort((a,b)=>a.t-b.t);
  return ways;
}
async function carregaOSM(forcar){
  if(!('caches' in window)) return;
  const c=await caches.open(TILE_CACHE);
  let r=forcar?null:await c.match(OSM_KEY);
  if(!r){
    if(!navigator.onLine){ $('osm-estat').textContent='Camins OSM: cal connexió per descarregar-los.'; return; }
    $('osm-estat').textContent='Descarregant camins d\'OpenStreetMap…';
    let d=null;
    try{ d=await descarregaOFM(); }catch(e){ d=null; }
    if(!d||!d.ways.length){ try{ $('osm-estat').textContent='Provant un altre servidor d\'OSM (pot trigar un parell de minuts)…'; d=await descarregaOverpass(); }catch(e2){ d=null; } }
    if(!d||!d.ways.length){ $('osm-estat').innerHTML='No s\'han pogut descarregar els camins OSM. <a href="#" id="osm-retry">Torna-ho a provar</a>';
      const a=$('osm-retry'); if(a) a.onclick=ev=>{ev.preventDefault();carregaOSM(true)}; return; }
    d.desat=new Date().toISOString();
    await c.put(OSM_KEY,new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json'}}));
    r=await c.match(OSM_KEY);
  }
  try{
    const d=await r.json();
    if(!d.ways){ await c.delete(OSM_KEY); return carregaOSM(true); } // format antic
    OSM.ways=preparaWays(d);
    const n={}; OSM.ways.forEach(w=>n[w.t]=(n[w.t]||0)+1);
    $('osm-estat').textContent=`Camins OSM desats: ${n[3]||0} corriols, ${n[2]||0} pistes, ${(n[0]||0)+(n[1]||0)} carreteres i camins asfaltats`+(d.desat?` (${new Date(d.desat).toLocaleDateString((window.LOC||'ca-ES'))}, ${d.font})`:'')+'.';
    dibuixaMapa();
  }catch(e){ $('osm-estat').textContent='Error llegint els camins OSM.'; }
}

// ---------- Senders homologats GR · PR · SL (relacions route=hiking d'OSM, amb els colors de les marques FEDME) ----------
const SND_KEY='https://petjada.local/osm-senders-'+RUTA.id+'.json';
const SND={rels:null,on:true};
const SNDST={GR:{c:'#d4201f',nom:'GR',t:'#fff'},PR:{c:'#f2c200',nom:'PR',t:'#1E2A2E'},SL:{c:'#1e9e3a',nom:'SL',t:'#fff'},ALT:{c:'#6b6b6b',nom:'altres',t:'#fff'}};
function classeSender(tg){ const net=tg.network||'';
  const prova=x=>{ const r=String(x||'').toUpperCase().replace(/[\s.\-_]/g,'');
    if(/^GR\d|^GR[A-Z]{0,2}\d/.test(r)||/^E\d+$/.test(r)) return 'GR'; if(/^PR[A-Z]{0,2}\d/.test(r)) return 'PR'; if(/^SL[A-Z]{0,2}\d/.test(r)) return 'SL'; return ''; };
  return prova(tg.ref)||prova((String(tg.name||'').match(/\b(GR|PR|SL)[\s\-]?[A-Z]{0,2}[\s\-]?\d+/i)||[''])[0].replace(/\s/g,''))||'ALT'; }
// font principal: l'API de Waymarked Trails (llista de senders de la zona i traçat retallat a la zona)
async function descarregaSendersWMT(S,W,N,E){
  const R=6378137, mx=lo=>lo*Math.PI/180*R, my=la=>R*Math.log(Math.tan(Math.PI/4+la*Math.PI/360));
  const bb=[mx(W),my(S),mx(E),my(N)].map(v=>Math.round(v)).join(','), API='https://hiking.waymarkedtrails.org/api/v1/';
  const r1=await fetchT(API+'list/by_area?bbox='+bb+'&limit=100',30000); if(!r1.ok) throw 0;
  const ll=(await r1.json()).results||[]; const rels=[];
  for(let i=0;i<ll.length;i+=40){ const tr=ll.slice(i,i+40);
    const r2=await fetchT(API+'list/segments?bbox='+bb+'&relations='+tr.map(x=>x.id).join(','),30000); if(!r2.ok) throw 0;
    const fc=await r2.json(), geo={};
    for(const f of fc.features||[]){ const g=f.geometry||{}, ls=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
      (geo[f.id]=geo[f.id]||[]).push(...ls.map(l=>l.map(([x,y])=>[+((2*Math.atan(Math.exp(y/R))-Math.PI/2)*180/Math.PI).toFixed(6),+(x/R*180/Math.PI).toFixed(6)]))); }
    for(const x of tr){ if(!geo[x.id]) continue; const net={INT:'iwn',NAT:'nwn',REG:'rwn',LOC:'lwn'}[x.group]||'';
      rels.push({k:classeSender({ref:x.ref,name:x.name,network:net}),ref:x.ref||'',nom:x.name||'',ls:geo[x.id]}); } }
  return {font:'Waymarked Trails',rels};
}
// demana a Overpass les relacions de senders de la zona i les vies que en formen part (retallades a la zona)
async function descarregaSenders(S,W,N,E){
  const q=`[out:json][timeout:60];rel["route"~"^(hiking|foot)$"](${S},${W},${N},${E})->.r;.r out body;way(r.r)(${S},${W},${N},${E});out geom;`;
  for(const u of [0]){
    try{ const j=await ovQ(q,120000), geo={}, rels=[];
      for(const el of j.elements||[]) if(el.type==='way'&&el.geometry) geo[el.id]=el.geometry.map(g=>[+g.lat.toFixed(6),+g.lon.toFixed(6)]);
      for(const el of j.elements||[]){ if(el.type!=='relation') continue; const tg=el.tags||{};
        const ls=(el.members||[]).filter(m=>m.type==='way'&&geo[m.ref]).map(m=>geo[m.ref]); if(!ls.length) continue;
        rels.push({k:classeSender(tg),ref:tg.ref||'',nom:tg.name||'',ls}); }
      return {font:'Overpass',rels};
    }catch(e){} }
  throw new Error('overpass');
}
function preparaSenders(d){ const ord={ALT:0,SL:1,PR:2,GR:3};
  return d.rels.map(r=>({k:r.k,ref:r.ref,nom:r.nom,ws:r.ls.map(l=>{ const xy=[]; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [la,lo] of l){ const [x,y]=wpx(la,lo,0); xy.push(x,y); x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);} return {xy,bb:[x0,y0,x1,y1]}; })})).sort((a,b)=>ord[a.k]-ord[b.k]); }
async function carregaSenders(forcar){
  if(!('caches' in window)) return; const c=await caches.open(TILE_CACHE);
  let r=forcar?null:await c.match(SND_KEY);
  if(!r){ if(!navigator.onLine) return;
    try{ const [S,W,N,E]=bboxRutes(); let d; try{ d=await descarregaSendersWMT(S,W,N,E); }catch(e){ d=await descarregaSenders(S,W,N,E); } d.desat=new Date().toISOString();
      await c.put(SND_KEY,new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json'}})); r=await c.match(SND_KEY); }catch(e){ return; } }
  try{ const d=await r.json(); SND.rels=preparaSenders(d); pintaSndLleg(); dibuixaMapa(); }catch(e){}
}
function pintaSndLleg(){ const el=$('snd-estat'); if(!el||!SND.rels) return; const n={};
  SND.rels.forEach(r=>{ (n[r.k]=n[r.k]||new Set()).add(r.ref||r.nom); });
  el.textContent=SND.rels.length?'A la zona: '+['GR','PR','SL'].filter(k=>n[k]).map(k=>[...n[k]].filter(Boolean).join(', ')).join(' · ')+(n.ALT?` · i ${n.ALT.size} altres itineraris senyalitzats no homologats (en gris)`:''):'No hi ha senders homologats a la zona de la ruta (segons OSM).'; }
// dibuixa els senders: línia blanca amb traços del color de la marca (com la pintura dels senders) i el codi a sobre
function dibuixaSenders(x0,y0,W,H,P){
  if(!SND.on||!SND.rels) return '';
  const f=2**M.z, m=20, bx0=(x0-m)/f, by0=(y0-m)/f, bx1=(x0+W+m)/f, by1=(y0+H+m)/f, amp=M.z>=16?1.2:M.z<=13?0.75:1;
  let g='', et='', posats=[];
  for(const r of SND.rels){ const st=SNDST[r.k]; let d='', millor=null, lm=0;
    for(const w of r.ws){ const b=w.bb; if(b[2]<bx0||b[0]>bx1||b[3]<by0||b[1]>by1) continue;
      let dd='M', L=0, px=null, py=null;
      for(let i=0;i<w.xy.length;i+=2){ const x=w.xy[i]*f-x0, y=w.xy[i+1]*f-y0; dd+=(i?'L':'')+x.toFixed(1)+','+y.toFixed(1); if(px!=null) L+=Math.hypot(x-px,y-py); px=x; py=y; }
      d+=dd; if(L>lm){ lm=L; millor=w; } }
    if(!d) continue;
    g+=`<path d="${d}" fill="none" stroke="#1E2A2E" stroke-opacity=".35" stroke-width="${7.5*amp}" stroke-linejoin="round" stroke-linecap="round"/>`+
       `<path d="${d}" fill="none" stroke="#fff" stroke-width="${6*amp}" stroke-linejoin="round" stroke-linecap="round"/>`+
       `<path d="${d}" fill="none" stroke="${st.c}" stroke-width="${4*amp}" stroke-dasharray="${10*amp} ${7*amp}" stroke-linejoin="round"/>`;
    const lab=r.ref||(r.k==='ALT'?'':r.nom); if(!lab||!millor||M.z<13) continue;
    const n=millor.xy.length/2, i=2*Math.floor(n/2), x=millor.xy[i]*f-x0, y=millor.xy[i+1]*f-y0;
    if(x<10||y<10||x>W-10||y>H-10||posats.some(([a,b])=>Math.abs(a-x)<70&&Math.abs(b-y)<22)) continue; posats.push([x,y]);
    const w=7+lab.length*6.4;
    et+=`<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><rect x="${-w/2}" y="-9" width="${w}" height="18" rx="4" fill="${st.c}" stroke="#fff" stroke-width="1.5"/><text y="4" text-anchor="middle" font-size="11" font-weight="800" fill="${st.t}">${esc(lab)}</text></g>`;
  }
  return g+et;
}
function dibuixaOSM(x0,y0,W,H){
  const sv=$('tosm'); sv.setAttribute('viewBox',`0 0 ${W} ${H}`);
  if(!OSM.on||!OSM.ways){ sv.innerHTML=dibuixaSenders(x0,y0,W,H); return; }
  const f=2**M.z, m=20, ds=['','','','',''];
  const bx0=(x0-m)/f, by0=(y0-m)/f, bx1=(x0+W+m)/f, by1=(y0+H+m)/f;
  for(const w of OSM.ways){
    const b=w.bb; if(b[2]<bx0||b[0]>bx1||b[3]<by0||b[1]>by1) continue;
    let d='M';
    for(let i=0;i<w.xy.length;i+=2) d+=(i?'L':'')+(w.xy[i]*f-x0).toFixed(1)+','+(w.xy[i+1]*f-y0).toFixed(1);
    ds[w.t]+=d;
  }
  const amp=M.z>=16?1.25:M.z<=13?0.7:1;
  let g='';
  OSTY.forEach((s,t)=>{ if(!ds[t]) return;
    if(s.cw){ g+=`<path d="${ds[t]}" fill="none" stroke="${s.c}" stroke-width="${s.w*amp}" stroke-linecap="round" stroke-linejoin="round"/><path d="${ds[t]}" fill="none" stroke="${s.cw}" stroke-width="${s.iw*amp}" stroke-linecap="round" stroke-linejoin="round"/>`; }
    else g+=`<path d="${ds[t]}" fill="none" stroke="#fff" stroke-width="${(s.w+2)*amp}" stroke-opacity=".7" stroke-linejoin="round"/><path d="${ds[t]}" fill="none" stroke="${s.c}" stroke-width="${s.w*amp}" stroke-dasharray="${s.d}" stroke-linejoin="round"/>`;
  });
  sv.innerHTML=g+dibuixaSenders(x0,y0,W,H);
}
(function(){
  { const el=$('c-mapes'), on=mapesOn().map(L=>L.id);
    const P=paisRuta(), lab=L=>`<label><input type="checkbox" value="${L.id}" ${on.includes(L.id)?'checked':''}> ${esc(L.nom)}</label>`, cap=['cob112','pend','strava'];
    const rec=P.mapes.map(id=>MAPES.find(m=>m.id===id)).filter(Boolean), mon=MAPES.filter(m=>m.mon&&!P.mapes.includes(m.id)), alt=MAPES.filter(m=>!m.mon&&!cap.includes(m.id)&&!P.mapes.includes(m.id));
    el.innerHTML=`<label class="camp" style="display:block;margin:4px 0 8px">País o zona de la ruta <select id="c-pais">${PAISOS.map(p=>`<option value="${p.id}" ${p.id===P.id?'selected':''}>${esc(p.nom)}</option>`).join('')}</select></label>`+
      `<p class="nota" style="margin:2px 0">Capes (a sobre)</p>`+MAPES.filter(m=>cap.includes(m.id)&&(m.id!=='cob112'||P.id==='cat')).reverse().map(lab).join('')+
      `<p class="nota" style="margin:8px 0 2px">Mapes recomanats a ${esc(P.nom)}</p>`+rec.map(lab).join('')+
      (mon.length?`<p class="nota" style="margin:8px 0 2px">Tot el món</p>`+mon.map(lab).join(''):'')+
      `<details style="margin-top:6px"><summary class="nota">Mapes d'altres països</summary>${alt.map(lab).join('')}</details>`;
    $('c-pais').onchange=()=>{ try{ localStorage.setItem(PAIS_KEY,$('c-pais').value); }catch(e){} location.reload(); };
    el.querySelectorAll('input[type=checkbox]').forEach(i=>i.onchange=()=>{ let ids=[...el.querySelectorAll('input[type=checkbox]:checked')].map(x=>x.value);
      if(!ids.length){ i.checked=true; ids=[i.value]; }
      desaMapes(ids); for(const [k,img] of M.imgs){ img.remove(); } M.imgs.clear(); dibuixaMapa(); estatMapes(); }); } pintaStrava();
  try{ const c=JSON.parse(localStorage.getItem('petjada-rutes-capes')||'{}'); if(c.osm===false) OSM.on=false; if(c.snd===false) SND.on=false; if(c.pb===false) M.pb=false; if(c.op!=null) $('c-op').value=c.op; if(c.opa!=null) $('c-opa').value=c.opa; }catch(e){}
  const desa=()=>{try{localStorage.setItem('petjada-rutes-capes',JSON.stringify({osm:OSM.on,snd:SND.on,pb:M.pb!==false,op:+$('c-op').value,opa:+$('c-opa').value}))}catch(e){}};
  const op=()=>{ $('tiles').style.opacity=$('c-op').value/100; $('c-opv').textContent=$('c-op').value+' %'; };
  $('c-osm').checked=OSM.on; op();
  $('c-pb').checked=M.pb!==false; $('c-pb').onchange=()=>{M.pb=$('c-pb').checked; desa(); pintaPbChips(); dibuixaMapa();};
  pintaPbChips();
  $('c-osm').onchange=()=>{OSM.on=$('c-osm').checked; desa(); dibuixaMapa();};
  $('c-snd').checked=SND.on; $('c-snd').onchange=()=>{SND.on=$('c-snd').checked; desa(); dibuixaMapa();};
  $('c-op').oninput=()=>{op(); desa();};
  const opa=()=>{ M.opa=$('c-opa').value/100; $('c-opav').textContent=$('c-opa').value+' %'; }; opa();
  $('c-opa').oninput=()=>{opa(); desa(); dibuixaMapa();};
})();

// ---------- Descàrrega de mapes per anar sense cobertura ----------
const TILE_CACHE='petjada-rutes-mapes-v1';
function llistaTeselles(){
  const BUF={12:1500,13:1500,14:1200,15:800,16:500,17:400}, set=new Set(), ON=mapesOn(), zmaxOn=Math.max(...ON.map(L=>L.zmax),ZMIN);
  for(const k of DIES){ const p=RUTES[k].pts;
    for(let i=0;i<p.length;i+=2){ const [lat,lon]=p[i];
      for(let z=ZMIN;z<=TZMAX;z++){ if(z>zmaxOn) continue; const b=BUF[z], dl=b/110540, dn=b/(111320*Math.cos(rad(lat))), s=256*2**z;
        const [xa,ya]=wpx(lat+dl,lon-dn,z), [xb,yb]=wpx(lat-dl,lon+dn,z);
        for(let x=Math.floor(xa/256);x<=Math.floor(xb/256);x++) for(let y=Math.floor(ya/256);y<=Math.floor(yb/256);y++) set.add(z+'/'+x+'/'+y);
      }}}
  const out=[]; for(const k of set){ const [z,x,y]=k.split('/'); for(const L of ON) if(+z<=L.zmax&&!L.gen) out.push(tileUrl(z,x,y,L)); } return out;
}
async function estatMapes(){
  try{ if(!('caches' in window)) return; const c=await caches.open(TILE_CACHE), ks=await c.keys(), tot=llistaTeselles().length;
    const n=Math.min(ks.length,tot);
    const ks2=new Set(ks.map(r=>r.url)), fet=llistaTeselles().filter(u=>ks2.has(u)).length, nm=mapesOn().map(L=>L.curt).join(' + ');
    $('mapa-estat').textContent= fet>=tot?'✓ '+nm+' sense cobertura':(fet?`${nm} · ${fet}/${tot} desades`:nm+' · cal cobertura');
    $('b-desc').textContent=fet>=tot?'Mapes descarregats ✓ (tornar a descarregar)':'Descarregar mapes per anar sense cobertura';
  }catch(e){}
}
$('b-desc').onclick=async()=>{
  if(!('caches' in window)){ $('desc-txt').textContent='Aquest navegador no permet desar mapes.'; return; }
  const b=$('b-desc'); if(b.dataset.on) return; b.dataset.on=1;
  try{ if(navigator.storage&&navigator.storage.persist) await navigator.storage.persist(); }catch(e){}
  const urls=llistaTeselles(), c=await caches.open(TILE_CACHE);
  let fet=0, err=0, bytes=0; $('desc-barra').hidden=false;
  const pinta=()=>{ $('desc-i').style.width=(fet/urls.length*100).toFixed(0)+'%';
    $('desc-txt').textContent=`Descarregant mapes: ${fet}/${urls.length}`+(bytes?` · ${(bytes/1048576).toFixed(1)} MB`:'')+(err?` · ${err} errors`:''); };
  let i=0;
  const worker=async()=>{ while(i<urls.length){ const u=urls[i++];
    try{ if(!(await c.match(u))){ let r;
        try{ r=await fetch(u,{mode:'cors'}); if(!r.ok) throw 0; const bl=await r.clone().blob(); bytes+=bl.size; }
        catch(e){ r=await fetch(u,{mode:'no-cors'}); }
        await c.put(u,r); }
    }catch(e){ err++; }
    fet++; pinta(); } };
  await Promise.all([worker(),worker(),worker(),worker()]);
  await carregaOSM(true); await carregaSenders(true);
  delete b.dataset.on;
  $('desc-txt').textContent= err?`Fet, però ${err} teselles han fallat: torna-ho a provar amb bona connexió.`:'Mapes desats: ja pots fer servir el mapa sense cobertura.';
  estatMapes();
};

// ---------- GPS ----------
function onFix(p){
  const c=p.coords; lastFix={lat:c.latitude,lon:c.longitude,acc:c.accuracy,alt:c.altitude,ts:p.timestamp};
  if(c.heading!=null&&!isNaN(c.heading)&&(c.speed||0)>0.6){ RUMB.gps=suau(RUMB.gps,c.heading,0.5); RUMB.tsG=Date.now(); } try{pinta112()}catch(e){}
  $('prec').hidden=false; $('prec').textContent='± '+Math.round(c.accuracy)+' m';
  $('gps').className='pill ok'; $('gps').textContent='GPS actiu';
  if(prova) return;
  if(window.actRegistra) try{ actRegistra(c,p.timestamp); }catch(e){}
  if(c.accuracy>100){ $('gps').className='pill av'; $('gps').textContent='GPS poc precís'; render(); return; }
  aplica(locate(c.latitude,c.longitude));
}
function aplica(b){
  const s=ds();
  if(lastFix&&!prova&&R.pb.length){
    const q=(b.d>40||s.b)?locateB(lastFix.lat,lastFix.lon):null;
    if(q&&q.d<=50&&(b.d>60||(s.b&&q.d+5<b.d))) return aplicaB(q);
  }
  pos={seg:b.i,t:b.t,d:b.d};
  const fora=b.d>60;
  $('track').className='pill '+(fora?'ko':'ok'); $('track').textContent=fora?`Fora del track ${Math.round(b.d)} m`:'Sobre el track';
  if(!fora){
    const now=Date.now(); let prevSeg=s.seg||0; const prevTs=s.lastTs||now;
    s.pas=s.pas||{}; s.est=s.est||{}; s.salt=s.salt||{};
    if(s.b){ // tornem al pla A
      const pb=R.pb.find(x=>x.id===s.b.id);
      if(pb&&pb.ib!=null&&Math.abs(b.i-pb.ib)<60){
        R.trams.forEach((x,k)=>{ if(x.ib>pb.ia&&x.ib<=pb.ib&&s.pas[k]==null) s.salt[k]=pb.id; });
        s.desv={id:pb.id,km:pb.bd[pb.m-1]-(R.cd[pb.ib]-R.cd[pb.ia]),u:pb.bu[pb.m-1]-(R.cu[pb.ib]-R.cu[pb.ia]),n:pb.bn[pb.m-1]-(R.cn[pb.ib]-R.cn[pb.ia]),
          h:hores(pb.bd[pb.m-1]/1000,pb.bu[pb.m-1],pb.bn[pb.m-1])-horesEntre(pb.ia,pb.ib)};
        prevSeg=pb.ib;
      }
      delete s.b;
    }
    const bi=b.i+(b.t>0.5?1:0);
    R.trams.forEach((x,k)=>{ if(bi>=x.ib && s.pas[k]==null && s.salt[k]==null){
      // si hi has passat amb el mòbil bloquejat, estimem l'hora repartint el temps segons la fitxa
      const tot=horesEntre(prevSeg,bi), fins=horesEntre(prevSeg,x.ib);
      if(now-prevTs>5*60e3 && tot>0){ s.pas[k]=Math.round(prevTs+(now-prevTs)*fins/tot); s.est[k]=1; }
      else s.pas[k]=now;
    }});
    s.seg=b.i; s.t=b.t; s.lastTs=now;
    save();
  }
  render();
}
function aplicaB(q){
  const s=ds(), b=q.b, now=Date.now();
  if(!s.b||s.b.id!==b.id){ // entrem al pla B: el pla A queda fet fins a la cruïlla
    s.pas=s.pas||{}; s.salt=s.salt||{};
    R.trams.forEach((x,k)=>{ if(b.ia>=x.ib&&s.pas[k]==null&&s.salt[k]==null) s.pas[k]=now; });
    delete s.desv; }
  s.b={id:b.id,i:q.i,t:q.t}; s.seg=Math.min(b.ia,R.n-2); s.t=b.ia>=R.n-1?1:0; s.lastTs=now; save();
  pos={seg:s.seg,t:s.t,d:0,b:s.b};
  $('track').className='pill ok'; $('track').textContent='Sobre el pla '+b.id+(q.d>25?` (${Math.round(q.d)} m)`:'');
  $('avis').classList.remove('on');
  render();
}
function onErr(e){ $('gps').className='pill ko'; $('gps').textContent=e.code===1?'Permís de GPS denegat':'Sense senyal GPS'; }
function gpsOn(){
  if(!('geolocation' in navigator)){onErr({code:2});return}
  bruixolaOn(); M.follow=true; M.autoZ=true;
  if(gpsWatch!=null) return;
  $('gps').className='pill av'; $('gps').textContent='Buscant GPS…';
  gpsWatch=navigator.geolocation.watchPosition(onFix,onErr,{enableHighAccuracy:true,maximumAge:5000,timeout:30000});
  $('b-gps').textContent='GPS actiu'; st.gps=true; save();
}

// ---------- Controls ----------
function canviaDia(d){dia=d; st.dia=d; save(); R=prepara(d); pos=null; pintaParades(); pintaPbChips(); pintaGuioTots(); metDia=null; if(MET) pintaMeteo(); if($('resum-vess')) set('resum-vess',pintaResumVessants()); if(lastFix&&!prova) aplica(locate(lastFix.lat,lastFix.lon)); else render(); if(prova) mouProva(); }
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>canviaDia(b.dataset.d));
$('b-gps').onclick=gpsOn;
$('b-inici').onclick=()=>{const s=ds();
  if(!s.inici){s.inici=Date.now();save();render();gpsOn(); return} // la gravació de l'activitat només comença si l'usuari la inicia
  editaInici();};
function editaInici(){
  const s=ds(), inp=document.createElement('input'); inp.type='time'; inp.value=rel(new Date(s.inici));
  inp.style.cssText='font-size:20px;padding:8px;border-radius:10px;border:1px solid #ccc;margin-top:8px;width:100%';
  const box=$('b-inici').parentElement; if(box.querySelector('input[type=time]'))return; box.appendChild(inp); inp.focus();
  inp.onchange=()=>{const [h,m]=inp.value.split(':').map(Number);const d=new Date(s.inici);d.setHours(h,m,0,0);if(d>Date.now())d.setDate(d.getDate()-1);s.inici=+d;save();inp.remove();render();};
  inp.onblur=()=>setTimeout(()=>inp.remove(),300);
}
$('b-reset').onclick=()=>{const b=$('b-reset'); if(b.dataset.c){delete st[dia];save();pos=null;b.textContent='Reiniciar aquest dia';delete b.dataset.c;render();}
  else{b.dataset.c=1;b.textContent='Toca un altre cop per esborrar inici i hores';setTimeout(()=>{if(b.dataset.c){delete b.dataset.c;b.textContent='Reiniciar aquest dia'}},4000);}};
$('b-prova').onclick=()=>{prova=!prova;$('prova').classList.toggle('on',prova);$('b-prova').textContent=prova?'Sortir del mode prova':'Mode prova';
  if(prova)mouProva(); else{pos=null; if(lastFix)aplica(locate(lastFix.lat,lastFix.lon)); else render();}};
function mouProva(){const f=$('slider').value/1000, d=f*R.cd[R.n-1]; let i=0; while(i<R.n-2&&R.cd[i+1]<d)i++;
  const L=R.cd[i+1]-R.cd[i], t=L?(d-R.cd[i])/L:0; pos={seg:i,t,d:0};
  const [hh,mm]=R.r.sortida.split(':').map(Number); const dt=new Date((DATES[dia]||new Date().toISOString().slice(0,10))+'T00:00:00'); dt.setHours(hh,mm,0,0);
  const prev=new Date(+dt+(horesEntre(0,i)+paradesEntre(0,i+1))*3600e3);
  if(provaManual!=null){ provaHora=new Date(dt); provaHora.setHours(Math.floor(provaManual/60),provaManual%60,0,0); } else provaHora=prev;
  const dif=Math.round((provaHora-prev)/60000), dTxt=provaManual==null?'(hora prevista)':(Math.abs(dif)<3?"(a l'hora prevista)":dif>0?`(${hm(dif/60)} tard)`:`(${hm(-dif/60)} avançats)`);
  $('prova-h').value=rel(provaHora);
  $('track').className='pill av'; $('track').textContent='Mode prova · '+RUTES[dia].curt+' a les '+rel(provaHora)+' '+dTxt; $('avis').classList.remove('on'); render();}
$('slider').oninput=mouProva;
$('prova-h').onchange=()=>{ const v=$('prova-h').value; if(!v) return; const [h,m]=v.split(':').map(Number); provaManual=h*60+m; mouProva(); };
$('prova-ara').onclick=()=>{ const d=new Date(); provaManual=d.getHours()*60+d.getMinutes(); mouProva(); };
$('prova-prev').onclick=()=>{ provaManual=null; mouProva(); };

// ---------- Editor de parades ----------
function pintaParades(){ const P=paradesDia(), el=$('par-ed'); if(!el) return;
  el.innerHTML=R.wp.slice(1,-1).map(w=>{ const p=P[w.k]||{}; return `<div class="pared"><b>${esc(lb(w))}</b><input type="number" min="0" step="5" data-k="${esc(w.k)}" data-f="m" value="${p.m||''}" placeholder="0"><span>min</span><input data-k="${esc(w.k)}" data-f="t" value="${esc(p.t||'')}" placeholder="motiu (aigua, menjar, explicació…)"></div>`; }).join('');
  el.querySelectorAll('input').forEach(i=>i.onchange=()=>{ const k=i.dataset.k, P=paradesDia(); P[k]=P[k]||{};
    if(i.dataset.f==='m') P[k].m=Math.max(0,+i.value||0); else P[k].t=i.value.trim();
    if(!P[k].m&&!P[k].t) delete P[k]; save(); render(); }); }

async function llum(){try{wake=await navigator.wakeLock.request('screen');$('b-llum').textContent='Pantalla encesa ✓';st.llum=true;save();
  wake.addEventListener('release',()=>{$('b-llum').textContent='Pantalla sempre encesa'});}catch(e){$('b-llum').textContent='No disponible'}}
$('b-llum').onclick=()=>{ if(wake){wake.release();wake=null;st.llum=false;save();} else llum(); };
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'){ if(st.llum) llum(); render(); }});
setInterval(()=>{$('rellotge').textContent=rel(new Date()); if(R) render();},20000);
$('rellotge').textContent=rel(new Date());

R=prepara(dia); pintaParades(); pintaGuioTots(); pintaFlora(); render(); estatMapes(); carregaOSM(false); carregaSenders(false); carregaMeteo(false);
$('b-met').onclick=()=>carregaMeteo(true);
if(st.gps) gpsOn();
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{});
  // quan s'instal·la una versió nova de l'app, es recarrega un cop perquè tots els fitxers siguin de la mateixa versió
  if(navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange',()=>{ try{ if(sessionStorage.getItem('petjada-recarregat')) return; sessionStorage.setItem('petjada-recarregat','1'); }catch(e){} location.reload(); }); }
