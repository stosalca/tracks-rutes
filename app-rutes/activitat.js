// Petjada · registre de l'activitat real: recorregut GPS, km, desnivells i temps reals. Es desa al mòbil i es pot pujar al repositori.
"use strict";
(function(){
const K='petjada-activitat-'+RUTA.id;
const tot=()=>{ try{ return JSON.parse(localStorage.getItem(K))||{}; }catch(e){ return {}; } };
const actual=()=>tot()[dia]||null;
function desa(a){ const T=tot(); if(a) T[dia]=a; else delete T[dia];
  try{ localStorage.setItem(K,JSON.stringify(T)); return true; }catch(e){ log('No queda espai al mòbil per seguir gravant: descarrega el GPX o puja-la.'); return false; } }
const log=m=>{ const e=$('act-log'); if(e) e.textContent=m; };
const f1=x=>x.toFixed(1).replace('.',','), f2=x=>x.toFixed(2).replace('.',',');

// alçada del model del terreny del track (pla A o pla B) si som a menys de 40 m; si no, null
function zTrack(lat,lon){ try{
  const b=locate(lat,lon); if(b&&b.d<40){ const i=Math.min(b.i,R.n-2); return R.p[i][2]+(R.p[i+1][2]-R.p[i][2])*(b.t||0); }
  if(R.pb.length){ const q=locateB(lat,lon); if(q&&q.d<40){ const P=q.b.pts, i=Math.min(q.i,P.length-2); return P[i][2]+(P[i+1][2]-P[i][2])*(q.t||0); } }
}catch(e){} return null; }

window.actInicia=function(t0){ const a=actual(); if(a&&!a.fi) return; if(a&&a.fi&&a.pts.length>1) return;
  desa({inici:t0||Date.now(),pts:[],dia,titol:RUTES[dia].titol}); if(typeof llum==='function'&&!wake) llum(); pinta(); };
window.actRegistra=function(c,ts){ const a=actual(); if(!a||a.fi) return; if(c.accuracy>40) return;
  const p=[+c.latitude.toFixed(6),+c.longitude.toFixed(6),c.altitude!=null?Math.round(c.altitude*10)/10:null,ts,Math.round(c.accuracy)];
  const L=a.pts[a.pts.length-1];
  if(L){ const d=hav(L,p); if(d<Math.max(6,c.accuracy*0.6)&&ts-L[3]<120e3) return; if(ts<=L[3]) return; }
  const z=zTrack(p[0],p[1]); p.push(z!=null?Math.round(z*10)/10:null);
  a.pts.push(p); desa(a); pinta(); };

function stats(a){ const P=a.pts; let m=0,mov=0,up=0,dn=0,ref=null,off=null,zx=-1e9,zn=1e9;
  for(let i=0;i<P.length;i++){ const p=P[i];
    let z=p[5]; if(z!=null&&p[2]!=null) off=off==null?p[2]-z:off*0.85+(p[2]-z)*0.15;
    if(z==null&&p[2]!=null) z=p[2]-(off||0);
    if(z!=null){ zx=Math.max(zx,z); zn=Math.min(zn,z); if(ref==null) ref=z; else if(z-ref>=5){up+=z-ref;ref=z;} else if(ref-z>=5){dn+=ref-z;ref=z;} }
    if(i){ const d=hav(P[i-1],p), dt=(p[3]-P[i-1][3])/1000; m+=d;
      if(dt>0&&dt<=180){ if(d/dt>0.25) mov+=dt; } else if(dt>180) mov+=Math.min(dt,d/0.8); } }
  const fi=a.fi||Date.now();
  return {km:m/1000,up:Math.round(up),dn:Math.round(dn),tot:(fi-a.inici)/3600e3,mov:mov/3600,zmax:zx>-1e9?Math.round(zx):null,zmin:zn<1e9?Math.round(zn):null,n:P.length}; }

function previst(){ const h=horesEntre(0,R.n-1), hp=paradesEntre(0,R.n-1);
  return {km:R.cd[R.n-1]/1000,up:Math.round(R.cu[R.n-1]),dn:Math.round(R.cn[R.n-1]),h,hp,sortida:RUTES[dia].sortida,objectiu:LIMIT[dia].h}; }
function passos(){ const s=st[dia]||{}, base=sortidaPrevista(s.inici||Date.now()); let acc=0;
  const L=[{punt:R.wp[0].n,previst:rel(base),real:s.inici?rel(new Date(s.inici)):null}];
  R.trams.forEach((x,k)=>{ acc+=x.h; const pv=new Date(+base+(acc+paradesEntre(0,x.ib))*3600e3), re=(s.pas||{})[k], sl=(s.salt||{})[k];
    L.push({punt:R.wp[k+1].n,previst:rel(pv),real:re?rel(new Date(re)):null,estimada:!!(s.est||{})[k],saltat:sl?'pla '+sl:null,
      dif_min:re?Math.round((re-pv)/60000):null}); });
  return L; }

function pinta(){ const a=actual(), b=$('act-b'); if(!b) return;
  if(!a){ $('act-estat').textContent='no gravant'; ['act-km','act-t','act-up','act-dn'].forEach(i=>$(i).textContent='–'); $('act-sub').textContent='';
    b.textContent='Començar a gravar'; ['act-gpx','act-puja','act-esb'].forEach(i=>$(i).disabled=true); return; }
  const S=stats(a), P=previst();
  $('act-estat').textContent=a.fi?'finalitzada':'gravant ●';
  $('act-km').textContent=f2(S.km); $('act-t').textContent=hm(S.tot); $('act-up').textContent=S.up+' m'; $('act-dn').textContent=S.dn+' m';
  $('act-sub').innerHTML=`En moviment ${hm(S.mov)} · aturats ${hm(Math.max(0,S.tot-S.mov))}`+(S.zmax!=null?` · alt. màx. ${S.zmax} m`:'')+` · ${S.n} punts GPS`+
    `<br>Previst: ${f1(P.km)} km · +${P.up} / −${P.dn} m · ${hm(P.h)} de marxa${P.hp?' + '+hm(P.hp)+' de parades':''}`;
  b.textContent=a.fi?'Continuar gravant':'Finalitzar'; ['act-gpx','act-puja','act-esb'].forEach(i=>$(i).disabled=a.pts.length<2&&i!=='act-esb'); }

function gpx(a){ const nm=RUTA.nom+' · '+RUTES[dia].titol+' · real';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Petjada" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(nm)}</name><time>${new Date(a.inici).toISOString()}</time></metadata>\n<trk><name>${esc(nm)}</name><trkseg>\n`+
    a.pts.map(p=>`<trkpt lat="${p[0]}" lon="${p[1]}">${p[2]!=null?`<ele>${p[2]}</ele>`:''}<time>${new Date(p[3]).toISOString()}</time></trkpt>`).join('\n')+`\n</trkseg></trk>\n</gpx>\n`; }
function dataDia(a){ const d=new Date(a.inici); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function resum(a){ const S=stats(a), P=previst(), s=st[dia]||{};
  return {ruta:RUTA.nom,ruta_id:RUTA.id,dia,titol:RUTES[dia].titol,data:dataDia(a),inici:new Date(a.inici).toISOString(),fi:a.fi?new Date(a.fi).toISOString():null,
    real:{km:+S.km.toFixed(2),desnivell_pos:S.up,desnivell_neg:S.dn,temps_total:hm(S.tot),temps_total_h:+S.tot.toFixed(2),temps_moviment:hm(S.mov),temps_moviment_h:+S.mov.toFixed(2),temps_aturats:hm(Math.max(0,S.tot-S.mov)),alt_max:S.zmax,alt_min:S.zmin,punts_gps:S.n},
    previst:{km:+P.km.toFixed(2),desnivell_pos:P.up,desnivell_neg:P.dn,temps_marxa:hm(P.h),parades:hm(P.hp),sortida:P.sortida,objectiu:P.objectiu},
    punts:passos(),pla_b:s.desv||null,parades_previstes:(st.par||{})[dia]||{}}; }

$('act-b').onclick=()=>{ const a=actual();
  if(!a){ if(typeof gpsOn==='function') gpsOn(); actInicia(Date.now()); log('Gravant. Duu el mòbil amb la pantalla encesa o desbloqueja\'l de tant en tant.'); return; }
  if(!a.fi){ a.fi=Date.now(); desa(a); pinta(); const S=stats(a); log(`Activitat finalitzada: ${f2(S.km)} km, +${S.up} / −${S.dn} m, ${hm(S.tot)}. Ara pots descarregar el GPX o pujar-la al repositori.`); return; }
  delete a.fi; desa(a); if(typeof gpsOn==='function') gpsOn(); pinta(); log('Continuem gravant.'); };
$('act-gpx').onclick=()=>{ const a=actual(); if(!a) return; const u=URL.createObjectURL(new Blob([gpx(a)],{type:'application/gpx+xml'})), l=document.createElement('a');
  l.href=u; l.download=(slugRuta(RUTA.nom)+'_'+dataDia(a)+'_'+dia+'_real.gpx'); document.body.appendChild(l); l.click(); l.remove(); };
$('act-puja').onclick=async()=>{ const a=actual(); if(!a) return; const b=$('act-puja'); b.disabled=true;
  const base='app-rutes/activitats/'+(RUTA.repo||slugRuta(RUTA.nom))+'/'+dataDia(a)+'_'+dia;
  try{ log('Pujant el recorregut real…'); await ghPut(base+'.gpx',gpx(a),'Activitat feta: '+RUTA.nom+' '+dataDia(a));
    log('Pujant el resum…'); await ghPut(base+'.json',JSON.stringify(resum(a),null,1)+'\n','Activitat feta: '+RUTA.nom+' '+dataDia(a)+' (resum)');
    a.pujada=Date.now(); desa(a); log('Pujada a '+base+'.gpx i .json'+(a.fi?'':' (encara està gravant: torna-la a pujar quan finalitzis)')); }
  catch(e){ log('No s\'ha pogut pujar: '+e.message+'. Queda desada al mòbil.'); }
  b.disabled=false; };
$('act-esb').onclick=()=>{ const b=$('act-esb');
  if(b.dataset.c){ desa(null); delete b.dataset.c; b.textContent='Esborrar'; pinta(); log('Activitat esborrada del mòbil.'); }
  else { b.dataset.c=1; b.textContent='Toca per confirmar'; setTimeout(()=>{ if(b.dataset.c){ delete b.dataset.c; b.textContent='Esborrar'; } },4000); } };

// canvi de dia: es torna a pintar
document.querySelectorAll('#tabs-dies button').forEach(x=>x.addEventListener('click',()=>setTimeout(pinta,50)));
setInterval(()=>{ if(!document.hidden) pinta(); },30000);
// si la ruta ja s'havia iniciat abans d'aquesta versió i no hi ha registre, en comença un
{ const s=st[dia]||{}; if(s.inici&&!actual()&&Date.now()-s.inici<14*3600e3) actInicia(s.inici); }
pinta();
window.actResum=()=>{ const a=actual(); return a?resum(a):null; };
})();
