// Petjada · editor de rutes: pla A, plans B i plans A+ sobre el mapa topogràfic, seguint els camins d'OpenStreetMap
// (dades vectorials d'OpenFreeMap, les mateixes que fa servir l'app per calcular els plans B).
"use strict";
(function(){
const C=window.__core; if(!C) return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hav=C.hav, f1=x=>x.toFixed(1).replace('.',','), f2=x=>x.toFixed(2).replace('.',',');
const TIPUS={final:'Drecera (torna al pla A o va al final)',acces:'Sortida a pista o carretera (vehicle)',refugi:'Desviament a un refugi',inici:'Tornada a l\'inici'};

// ---------- interfície ----------
const nav=document.querySelector('nav.vistes'), bl=nav&&nav.querySelector('button[data-v="vlib"]');
if(nav&&!nav.querySelector('[data-v="vedit"]')){ const b=document.createElement('button'); b.dataset.v='vedit'; b.innerHTML='<b>✏️</b>Editar'; nav.insertBefore(b,bl); b.onclick=()=>{ mostraVistaEd(); }; }
const main=document.createElement('main'); main.id='vedit'; main.hidden=true; document.body.insertBefore(main,document.querySelector('main#vguio'));
main.innerHTML=`<section class="card"><h2>Editar la ruta <b data-noi18n id="ed-nom"></b></h2>
  <div class="ed-fila"><label class="camp" id="ed-dia-w">Dia<select id="ed-dia"></select></label><label class="camp">Què edites<select id="ed-capa"></select></label></div>
  <div id="ed-eines" class="botons"></div>
  <div id="ed-mapa"><div id="ed-tiles"></div><svg id="ed-svg"></svg>
    <div class="ed-zoom"><button class="btn s" id="ed-zi">+</button><button class="btn s" id="ed-zo">−</button><button class="btn s" id="ed-zc" title="Centrar la ruta">⌖</button></div>
    <div id="ed-avis"></div></div>
  <div class="botons" style="margin-top:6px"><label class="chk" style="flex:1"><input type="checkbox" id="ed-segui" checked> Seguir els camins (OpenStreetMap)</label><label class="chk" style="flex:1"><input type="checkbox" id="ed-osm" checked> Veure els camins</label></div>
  <div id="ed-info" class="sub"></div>
  <div id="ed-form"></div>
  <div class="botons" style="margin-top:8px"><button class="btn s" id="ed-desfer">↶ Desfer</button><button class="btn t" id="ed-desar">Desar els canvis</button><button class="btn s" id="ed-descarta">Descartar</button></div>
  <pre class="log" id="ed-log"></pre>
  <p class="nota">Toca el mapa per afegir punts: amb «Seguir els camins», l'app va pel camí d'OpenStreetMap més directe (corriols en vermell, pistes en marró). Arrossega per moure't i pessiga o fes servir + i − per ampliar. En desar, l'app recalcula alçades, desnivells, hores i punts de pas; els plans B i A+ es tornen a lligar al pla A. Cal connexió per carregar els camins i el model del terreny.</p>
  <p class="nota" id="ed-ed"></p></section>`;
const st=document.createElement('style'); st.textContent=`#ed-mapa{position:relative;height:62vh;min-height:320px;overflow:hidden;border-radius:10px;border:1px solid #d9d3c6;background:#eee;touch-action:none;user-select:none;margin-top:8px}
#ed-tiles{position:absolute;inset:0}#ed-tiles img{position:absolute;width:256px;height:256px;max-width:none}#ed-svg{position:absolute;inset:0;width:100%;height:100%}
.ed-zoom{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px}.ed-zoom .btn{min-width:40px;padding:6px}
#ed-avis{position:absolute;left:8px;right:60px;top:8px;background:rgba(255,255,255,.92);border-radius:8px;padding:6px 8px;font-size:13px;display:none}
.ed-fila{display:flex;gap:8px}.ed-fila .camp{flex:1}#ed-eines .btn.on{background:#2f3e2c;color:#fff}`;
document.head.appendChild(st);
const vistaOrig=window.mostraVista;
function mostraVistaEd(){ document.querySelectorAll('nav.vistes button').forEach(x=>x.classList.toggle('on',x.dataset.v==='vedit'));
  document.querySelectorAll('body>main').forEach(m=>m.hidden=m.id!=='vedit'); const t=document.querySelector('header .tabs'); if(t) t.style.display='none'; window.scrollTo(0,0); obre(); }
// quan es tria una altra vista, s'amaga l'editor
document.querySelectorAll('nav.vistes button').forEach(b=>{ if(b.dataset.v!=='vedit') b.addEventListener('click',()=>{ main.hidden=true; }); });

// ---------- estat ----------
let R0=null, dia=null, capa='A', eina='fi', hist=[], canvis=false, prev=null, tall=null;
const G={g:null,ways:null,pois:[],dem:false,bbox:null,carregant:false};
const M={z:15,cx:0,cy:0};
const log=m=>{ $('ed-log').textContent=m; }, avis=m=>{ const a=$('ed-avis'); a.style.display=m?'block':'none'; a.innerHTML=m||''; };
const D=()=>R0.dies.find(d=>d.key===dia);
const wpx=(la,lo,z)=>{ const s=256*2**z, sn=Math.sin(la*Math.PI/180); return [(lo+180)/360*s,(0.5-Math.log((1+sn)/(1-sn))/(4*Math.PI))*s]; };
const unw=(x,y,z)=>C.unwpx(x,y,z);
function capaObj(){ const d=D(); if(capa==='A') return {tipus:'A',pts:d.pts};
  const [t,id]=capa.split(':'); if(t==='B') return {tipus:'B',obj:d.plansb.find(b=>b.id===id)}; if(t==='AP') return {tipus:'AP',obj:(d.aplus||[]).find(b=>b.id===id)}; return null; }
function ptsCapa(){ const o=capaObj(); return o?(o.tipus==='A'?o.pts:o.obj.pts):[]; }
function setPts(p){ const o=capaObj(); if(o.tipus==='A') D().pts=p; else o.obj.pts=p; }
function guarda(){ hist.push(JSON.stringify({dia,capa,d:D()})); if(hist.length>40) hist.shift(); canvis=true; }

function obre(){ if(!R0){ R0=JSON.parse(JSON.stringify(carregaRutaG(RUTA.id)||RUTA)); R0.dies.forEach(d=>{ d.plansb=d.plansb||[]; d.aplus=d.aplus||[]; }); dia=R0.dies[0].key; capa='A'; hist=[]; canvis=false; centra(); }
  $('ed-nom').textContent=R0.nom; $('ed-dia-w').style.display=R0.dies.length>1?'':'none';
  $('ed-dia').innerHTML=R0.dies.map((d,i)=>`<option value="${esc(d.key)}"${d.key===dia?' selected':''}>Dia ${i+1} · ${esc(d.titol)}</option>`).join('');
  $('ed-ed').textContent=R0.editada?'Aquesta ruta té canvis teus: les actualitzacions que publiqui Claude no la sobreescriuran.':'';
  pintaCapes(); pintaEines(); dibuixa(); carregaCamins(); }
function pintaCapes(){ const d=D();
  $('ed-capa').innerHTML=`<option value="A">Pla A (track principal)</option>`+d.plansb.map(b=>`<option value="B:${esc(b.id)}">Pla ${esc(b.id)} · ${esc(b.nom||TIPUS[b.tipus]||'')}</option>`).join('')+
    d.aplus.map(b=>`<option value="AP:${esc(b.id)}">Pla ${esc(b.id)} · ${esc(b.nom||'ampliació')}</option>`).join('')+`<option value="nouB">+ Nou pla B</option><option value="nouAP">+ Nou pla A+</option>`;
  $('ed-capa').value=capa; }
$('ed-dia').onchange=()=>{ dia=$('ed-dia').value; capa='A'; eina='fi'; tall=null; prev=null; pintaCapes(); pintaEines(); centra(); dibuixa(); };
$('ed-capa').onchange=()=>{ const v=$('ed-capa').value; const d=D(); tall=null; prev=null;
  if(v==='nouB'||v==='nouAP'){ guarda(); const nB=v==='nouB', L=nB?d.plansb:d.aplus; let k=1, id=nB?'B1':'A+'; while(L.some(b=>b.id===id)){ k++; id=(nB?'B':'A+')+k; }
    const o=nB?{id,tipus:'final',nom:'',desc:'',pts:[],q:{},nou:true}:{id,nom:'',pts:[],nou:true}; L.push(o); capa=(nB?'B:':'AP:')+id; eina='fi';
    pintaCapes(); avis('Toca al <b>pla A</b> on comença el pla '+esc(id)+' i després ves tocant el camí que ha de seguir.'); }
  else { capa=v; eina='fi'; avis(''); }
  pintaEines(); dibuixa(); };

function pintaEines(){ const o=capaObj(), A=o.tipus==='A', e=[];
  if(A){ e.push(['fi','Afegir al final'],['ini','Afegir a l\'inici'],['tall','Substituir un tram'],['nou','Dibuixar de nou']); }
  else { e.push(['fi','Afegir punts'],['tanca','Tornar al pla A'],['esb','Esborrar aquest pla']); }
  $('ed-eines').innerHTML=e.map(([k,t])=>`<button class="btn s${eina===k?' on':''}" data-e="${k}">${t}</button>`).join('');
  $('ed-eines').querySelectorAll('button').forEach(b=>b.onclick=()=>eines(b.dataset.e));
  // formulari dels plans B i A+
  if(A){ $('ed-form').innerHTML=tall&&tall.alt?formTall():''; lligaTall(); }
  else { const b=o.obj; $('ed-form').innerHTML=`<label class="camp">Nom<input id="ed-fnom" value="${esc(b.nom||'')}" placeholder="${o.tipus==='B'?'p. ex. Drecera pel Coll de Tanca':'p. ex. la Pola i els refugis'}"></label>`+
      (o.tipus==='B'?`<label class="camp">Tipus<select id="ed-ftip">${Object.entries(TIPUS).map(([k,t])=>`<option value="${k}"${b.tipus===k?' selected':''}>${t}</option>`).join('')}</select></label><label class="camp">Refugi o lloc d'arribada (opcional)<input id="ed-fref" value="${esc(b.ref||'')}"></label>`:'')+
      `<label class="camp">Descripció per al guia<textarea id="ed-fdesc" rows="2" style="width:100%;font:inherit;padding:6px;border:1px solid #d9d3c6;border-radius:8px">${esc(b.desc||'')}</textarea></label>`;
    ['ed-fnom','ed-ftip','ed-fref','ed-fdesc'].forEach(id=>{ const x=$(id); if(x) x.oninput=x.onchange=()=>{ b.nom=$('ed-fnom').value; if($('ed-ftip')) b.tipus=$('ed-ftip').value; if($('ed-fref')) b.ref=$('ed-fref').value; b.desc=$('ed-fdesc').value; b.editat=true; canvis=true; const o2=$('ed-capa').selectedOptions[0]; if(o2) o2.textContent='Pla '+b.id+' · '+(b.nom||TIPUS[b.tipus]||''); }; }); }
  info(); }
function eines(k){ const o=capaObj();
  if(k==='nou'){ if(!confirm('Esborrar el pla A d\'aquest dia i dibuixar-lo de nou?')) return; guarda(); setPts([]); eina='fi'; avis('Toca on comença la ruta i ves tocant el recorregut.'); }
  else if(k==='esb'){ if(!confirm('Esborrar el pla '+o.obj.id+'?')) return; guarda(); const d=D(); d.plansb=d.plansb.filter(b=>b!==o.obj); d.aplus=d.aplus.filter(b=>b!==o.obj); capa='A'; eina='fi'; pintaCapes(); }
  else if(k==='tanca'){ const p=ptsCapa(); if(p.length<1) return; const A=D().pts, j=propA(p[p.length-1]); afegeix(A[j],true); avis('Ha tornat al pla A. Si cal, toca «Desar els canvis».'); }
  else { eina=k; tall=null; prev=null;
    avis(k==='ini'?'Toca on ha de començar la ruta (p. ex. el pàrquing): s\'hi enllaçarà per camí.':k==='tall'?'Toca al pla A on comença el tram que vols canviar.':k==='fi'&&o.tipus==='A'?'Toca on vols que continuï la ruta.':''); }
  pintaEines(); dibuixa(); }
$('ed-desfer').onclick=()=>{ const h=hist.pop(); if(!h) return; const s=JSON.parse(h); const i=R0.dies.findIndex(d=>d.key===s.dia); R0.dies[i]=s.d; dia=s.dia; capa=s.capa; tall=null; prev=null;
  if(!capaObj()||(capa!=='A'&&!capaObj().obj)) capa='A'; pintaCapes(); pintaEines(); dibuixa(); };
$('ed-descarta').onclick=()=>{ if(canvis&&!confirm('Descartar tots els canvis sense desar?')) return; R0=null; avis(''); log(''); obre(); };
$('ed-segui').onchange=()=>{}; $('ed-osm').onchange=()=>dibuixa();

// ---------- camins d'OpenStreetMap i model del terreny ----------
async function carregaCamins(force){ if(G.carregant) return; const P=R0.dies.flatMap(d=>d.pts); if(!P.length) return;
  let S=90,W=180,N=-90,E=-180; P.forEach(p=>{S=Math.min(S,p[0]);N=Math.max(N,p[0]);W=Math.min(W,p[1]);E=Math.max(E,p[1]);});
  const mg=0.02; S-=mg; N+=mg; W-=mg*1.35; E+=mg*1.35;
  if(!force&&G.g&&G.bbox&&S>=G.bbox[0]&&W>=G.bbox[1]&&N<=G.bbox[2]&&E<=G.bbox[3]) return;
  if(!navigator.onLine){ log('Sense connexió: no es poden carregar els camins. Pots dibuixar en línia recta.'); return; }
  G.carregant=true;
  try{ log('Model del terreny…'); try{ await C.carregaDEM(S,W,N,E,m=>log(m)); G.dem=true; }catch(e){ G.dem=false; }
    log('Camins d\'OpenStreetMap…'); const ways=await C.camins(S,W,N,E,m=>log(m));
    const g=C.nouGraf(), Z=14; for(const w of ways){ let pv=-1; for(let k=0;k<w.g.length;k+=2){ const s=256/w.ext, [la,lo]=C.unwpx(w.g[k]*s,w.g[k+1]*s,Z); const v=C.node(g,w.g[k]+','+w.g[k+1],la,lo); if(pv>=0) C.aresta(g,pv,v,w.t); pv=v; } }
    // extrems solts: s'uneixen amb el node més proper a menys de 12 m
    const Cc=0.0003, cell=new Map(); g.ll.forEach((p,i)=>{ const k=Math.floor(p[0]/Cc)+','+Math.floor(p[1]/Cc); (cell.get(k)||cell.set(k,[]).get(k)).push(i); });
    g.ll.forEach((p,i)=>{ if(g.adj[i].length!==1) return; const ci=Math.floor(p[0]/Cc), cj=Math.floor(p[1]/Cc), ve=g.adj[i][0][0]; let b=-1,bd=12;
      for(let a=-1;a<=1;a++) for(let c=-1;c<=1;c++) for(const u of cell.get((ci+a)+','+(cj+c))||[]){ if(u===i||u===ve) continue; const dd=hav(p,g.ll[u]); if(dd<bd){bd=dd;b=u;} } if(b>=0) C.aresta(g,i,b,g.adj[i][0][2]); });
    g.cell=new Map(); const GC=0.0008; g.ll.forEach((p,i)=>{ const k=Math.floor(p[0]/GC)+','+Math.floor(p[1]/GC); (g.cell.get(k)||g.cell.set(k,[]).get(k)).push(i); }); g.GC=GC;
    G.g=g; G.pois=ways.pois||[]; G.ways=ways.map(w=>{ const s=256/w.ext, o=[]; for(let k=0;k<w.g.length;k+=2) o.push(C.unwpx(w.g[k]*s,w.g[k+1]*s,Z)); return {t:w.t,p:o}; }); G.bbox=[S,W,N,E];
    log(`Camins carregats: ${ways.length} trams${G.dem?' · model del terreny':''}.`); dibuixa(); }
  catch(e){ log('No s\'han pogut carregar els camins ('+e.message+'). Pots dibuixar en línia recta.'); }
  G.carregant=false; }
function nodeProper(ll,maxD){ const g=G.g; if(!g) return -1; const ci=Math.floor(ll[0]/g.GC), cj=Math.floor(ll[1]/g.GC); let b=-1,bd=maxD||70;
  for(let a=-1;a<=1;a++) for(let c=-1;c<=1;c++) for(const u of g.cell.get((ci+a)+','+(cj+c))||[]){ if(!g.adj[u].length) continue; const d=hav(ll,g.ll[u]); if(d<bd){bd=d;b=u;} } return b; }
function ruta(a,b){ // camí més directe entre dos punts pels camins; si no n'hi ha, línia recta
  if(!$('ed-segui').checked||!G.g) return [b];
  const na=nodeProper(a), nb=nodeProper(b); if(na<0||nb<0||na===nb) return [b];
  const R=C.dijkstra(G.g,na,u=>u===nb); if(R.fi<0) return [b];
  const o=C.cami(R,nb).map(u=>G.g.ll[u]); if(hav(a,o[0])<4) o.shift(); if(hav(b,o[o.length-1])>4) o.push(b); return o; }
function propA(ll){ const A=D().pts; let bi=0,bd=1e9; A.forEach((p,i)=>{ const d=hav(ll,p); if(d<bd){bd=d;bi=i;} }); return bi; }

// ---------- accions en tocar el mapa ----------
function afegeix(ll,exacte){ const p=ptsCapa().slice(); guarda();
  if(!p.length){ setPts([[ll[0],ll[1]]]); }
  else { const seg=exacte?ruta(p[p.length-1],ll):ruta(p[p.length-1],ll); setPts(p.concat(seg.map(q=>[q[0],q[1]]))); }
  dibuixa(); info(); }
function toca(ll){ const o=capaObj();
  if(o.tipus!=='A'){ const p=ptsCapa(); if(!p.length){ const A=D().pts, j=propA(ll); guarda(); o.obj.pts=[[A[j][0],A[j][1]]]; o.obj.ia=j; avis('Comença al pla A. Ara toca el camí que ha de seguir; per acabar, «Tornar al pla A» o deixa\'l on arriba (refugi, pista…).'); dibuixa(); info(); return; }
    afegeix(ll); return; }
  if(eina==='fi'){ afegeix(ll); return; }
  if(eina==='ini'){ const p=ptsCapa(); guarda(); const seg=p.length?ruta(ll,p[0]):[]; const nova=[[ll[0],ll[1]]].concat(seg.slice(0,-1).map(q=>[q[0],q[1]])).concat(p);
    setPts(nova); eina='fi'; avis('Inici canviat. Comprova al mapa que l\'enllaç va pel camí bo.'); pintaEines(); dibuixa(); return; }
  if(eina==='tall'){ const A=D().pts, j=propA(ll);
    if(!tall){ tall={i:j}; avis('Ara toca al pla A on s\'acaba el tram que vols canviar.'); dibuixa(); return; }
    if(tall.j==null){ let i=tall.i, k=j; if(k<i) [i,k]=[k,i]; if(k-i<2){ avis('Tria dos punts més separats.'); return; }
      const alt=ruta(A[i],A[k]); tall={i,j:k,alt:[[A[i][0],A[i][1]]].concat(alt.map(q=>[q[0],q[1]]))};
      const lt=lon(tall.alt), lv=lon(A.slice(i,k+1)); avis(`Tram nou: ${f2(lt/1000)} km en lloc de ${f2(lv/1000)} km. Confirma-ho a sota.`); pintaEines(); dibuixa(); return; } } }
const lon=p=>{ let s=0; for(let i=1;i<p.length;i++) s+=hav(p[i-1],p[i]); return s; };
function formTall(){ return `<div class="caixa" style="border:1px solid #d9d3c6;border-radius:8px;padding:8px;margin:6px 0"><label class="chk"><input type="checkbox" id="ed-tap" checked> Guardar el tram que es treu com a <b>pla A+</b> (ampliació si aneu bé de temps)</label>
  <label class="camp">Nom del pla A+<input id="ed-tapn" placeholder="p. ex. la Pola i els refugis"></label><div class="botons"><button class="btn t" id="ed-tok">Aplicar el canvi</button><button class="btn s" id="ed-tno">Cancel·lar</button></div></div>`; }
function lligaTall(){ if(!$('ed-tok')) return;
  $('ed-tno').onclick=()=>{ tall=null; avis(''); pintaEines(); dibuixa(); };
  $('ed-tok').onclick=()=>{ const d=D(), A=d.pts, {i,j,alt}=tall; guarda();
    if($('ed-tap').checked){ let k=1,id='A+'; while(d.aplus.some(b=>b.id===id)) id='A+'+(++k); d.aplus.push({id,nom:$('ed-tapn').value.trim()||'Ampliació',pts:A.slice(i,j+1).map(p=>p.slice()),nou:true}); }
    d.pts=A.slice(0,i).concat(alt.map(p=>p.slice())).concat(A.slice(j+1)); tall=null; eina='fi'; avis('Tram substituït. Toca «Desar els canvis» per recalcular la ruta.'); pintaCapes(); pintaEines(); dibuixa(); }; }
function info(){ const d=D(), A=d.pts, o=capaObj(), p=ptsCapa();
  $('ed-info').innerHTML=`Pla A: ${f1(lon(A)/1000)} km · ${A.length} punts`+(o.tipus!=='A'?` · Pla ${esc(o.obj.id)}: ${f2(lon(p)/1000)} km`:'')+(canvis?' · <b style="color:var(--ter)">canvis sense desar</b>':''); }

// ---------- mapa ----------
function centra(){ const P=R0?D().pts:[]; if(!P.length) return; const el=$('ed-mapa'), W=el.clientWidth||360, H=el.clientHeight||420;
  let S=90,Wl=180,N=-90,E=-180; P.forEach(p=>{S=Math.min(S,p[0]);N=Math.max(N,p[0]);Wl=Math.min(Wl,p[1]);E=Math.max(E,p[1]);});
  let z=17; for(;z>9;z--){ const a=wpx(N,Wl,z), b=wpx(S,E,z); if(b[0]-a[0]<W*0.85&&b[1]-a[1]<H*0.85) break; }
  const c=wpx((S+N)/2,(Wl+E)/2,z); M.z=z; M.cx=c[0]; M.cy=c[1]; }
function base(){ const ON=(typeof mapesOn==='function'?mapesOn():[]).filter(L=>!L.wms&&L.url); return ON[0]||MAPES.find(m=>m.id==='icgc')||MAPES[0]; }
const TI=new Map();
function dibuixa(){ if(main.hidden||!R0) return; const el=$('ed-mapa'), W=el.clientWidth, H=el.clientHeight, z=M.z, x0=M.cx-W/2, y0=M.cy-H/2, L=base(), zt=Math.min(z,L.zmax||17), k=2**(z-zt);
  const tiles=$('ed-tiles'), vist=new Set(), ts=256*k;
  for(let tx=Math.floor(x0/ts);tx<=Math.floor((x0+W)/ts);tx++) for(let ty=Math.floor(y0/ts);ty<=Math.floor((y0+H)/ts);ty++){ const key=L.id+'/'+zt+'/'+tx+'/'+ty; vist.add(key);
    let im=TI.get(key); if(!im){ im=new Image(); im.onerror=()=>im.style.visibility='hidden'; im.src=tileUrl(zt,tx,ty,L); TI.set(key,im); tiles.appendChild(im); }
    im.style.transform=`translate(${(tx*ts-x0).toFixed(1)}px,${(ty*ts-y0).toFixed(1)}px) scale(${k})`; im.style.transformOrigin='0 0'; im.style.left='0'; im.style.top='0'; }
  for(const [key,im] of TI) if(!vist.has(key)){ im.remove(); TI.delete(key); }
  const P=ll=>{ const q=wpx(ll[0],ll[1],z); return [q[0]-x0,q[1]-y0]; }, dentre=([a,b])=>a>-50&&b>-50&&a<W+50&&b<H+50;
  const pl=(p,stl)=>p.length>1?`<polyline points="${p.map(q=>P(q).map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${stl}/>`:'';
  let g='';
  if($('ed-osm').checked&&G.ways&&z>=13) for(const w of G.ways){ const q=w.p.map(P); if(!q.some(dentre)) continue; g+=`<polyline points="${q.map(v=>v[0].toFixed(1)+','+v[1].toFixed(1)).join(' ')}" fill="none" stroke="${w.t>=3?'#d0021b':w.t===2?'#8b5a2b':'#888'}" stroke-width="${w.t>=3?1.6:2}" stroke-dasharray="${w.t>=3?'4 3':''}" opacity=".8"/>`; }
  const d=D(), o=capaObj();
  d.aplus.forEach(b=>{ const on=o.tipus==='AP'&&o.obj===b; g+=pl(b.pts,`stroke="#2e8b57" stroke-width="${on?5:3}" stroke-dasharray="${on?'':'2 6'}" opacity="${on?1:.8}"`); });
  d.plansb.forEach(b=>{ const on=o.tipus==='B'&&o.obj===b; g+=pl(b.pts,`stroke="#C55A11" stroke-width="${on?5:3}" stroke-dasharray="${on?'':'7 5'}" opacity="${on?1:.8}"`); });
  g+=pl(d.pts,`stroke="#fff" stroke-width="7" opacity=".8"`)+pl(d.pts,`stroke="${o.tipus==='A'?'#1d4ed8':'#7a1f1f'}" stroke-width="${o.tipus==='A'?4.5:3.5}"`);
  if(tall&&tall.alt) g+=pl(tall.alt,`stroke="#C55A11" stroke-width="5"`)+pl(d.pts.slice(tall.i,tall.j+1),`stroke="#2e8b57" stroke-width="5" stroke-dasharray="3 5"`);
  if(tall) [tall.i,tall.j].forEach(i=>{ if(i==null) return; const [a,b]=P(d.pts[i]); g+=`<circle cx="${a}" cy="${b}" r="7" fill="#C55A11" stroke="#fff" stroke-width="2"/>`; });
  const p=ptsCapa(); if(p.length){ const [a,b]=P(p[0]), [c,e]=P(p[p.length-1]); g+=`<circle cx="${a}" cy="${b}" r="6" fill="#1f8a3b" stroke="#fff" stroke-width="2"/><circle cx="${c}" cy="${e}" r="6" fill="#d0021b" stroke="#fff" stroke-width="2"/>`; }
  (d.wp||[]).forEach(w=>{ const q=d.pts[w.i]; if(!q) return; const [a,b]=P(q); if(!dentre([a,b])) return; g+=`<text x="${a+6}" y="${b-6}" font-size="12" font-weight="700" fill="#222" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(w.k)}</text>`; });
  $('ed-svg').innerHTML=g; }
// moure i ampliar (arrossegar, pessigar, roda) i tocar per afegir punts
{ const el=$('ed-mapa'), pt=new Map(); let ini=null, pinch=null;
  el.addEventListener('pointerdown',e=>{ if(e.target.closest('.ed-zoom')) return; el.setPointerCapture(e.pointerId); pt.set(e.pointerId,[e.clientX,e.clientY]);
    if(pt.size===1) ini={x:e.clientX,y:e.clientY,cx:M.cx,cy:M.cy,t:Date.now(),mou:false}; else if(pt.size===2){ const [a,b]=[...pt.values()]; pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z:M.z}; ini=null; } });
  el.addEventListener('pointermove',e=>{ if(!pt.has(e.pointerId)) return; pt.set(e.pointerId,[e.clientX,e.clientY]);
    if(pinch&&pt.size===2){ const [a,b]=[...pt.values()], dd=Math.hypot(a[0]-b[0],a[1]-b[1]); const nz=Math.max(8,Math.min(19,Math.round(pinch.z+Math.log2(dd/pinch.d)))); if(nz!==M.z) zoom(nz-M.z); return; }
    if(ini){ const dx=e.clientX-ini.x, dy=e.clientY-ini.y; if(Math.abs(dx)+Math.abs(dy)>6) ini.mou=true; if(ini.mou){ M.cx=ini.cx-dx; M.cy=ini.cy-dy; dibuixa(); } } });
  const fi=e=>{ if(!pt.has(e.pointerId)) return; pt.delete(e.pointerId); if(pt.size<2) pinch=null;
    if(ini&&!ini.mou&&Date.now()-ini.t<600){ const r=el.getBoundingClientRect(), x=M.cx-r.width/2+(e.clientX-r.left), y=M.cy-r.height/2+(e.clientY-r.top); toca(unw(x,y,M.z)); } ini=null; };
  el.addEventListener('pointerup',fi); el.addEventListener('pointercancel',e=>{ pt.delete(e.pointerId); ini=null; pinch=null; });
  el.addEventListener('wheel',e=>{ e.preventDefault(); zoom(e.deltaY<0?1:-1); },{passive:false});
  const zoom=dz=>{ const nz=Math.max(8,Math.min(19,M.z+dz)); if(nz===M.z) return; const f=2**(nz-M.z); M.cx*=f; M.cy*=f; M.z=nz; dibuixa(); };
  $('ed-zi').onclick=()=>zoom(1); $('ed-zo').onclick=()=>zoom(-1); $('ed-zc').onclick=()=>{ centra(); dibuixa(); };
  window.addEventListener('resize',()=>dibuixa()); }

// ---------- desar: recalcular alçades, punts de pas i lligar plans B i A+ ----------
function aprima(p,minD){ if(p.length<3) return p; const o=[p[0]]; for(let i=1;i<p.length-1;i++) if(hav(o[o.length-1],p[i])>=minD) o.push(p[i]); o.push(p[p.length-1]); return o; }
function ambAlt(p,vell){ return p.map(q=>{ let z=G.dem?C.alt(q[0],q[1]):NaN; if(isNaN(z)) z=q[2]!=null?q[2]:(vell?vell(q):0); return [+q[0].toFixed(6),+q[1].toFixed(6),Math.round(z*10)/10]; }); }
$('ed-desar').onclick=async()=>{ const b=$('ed-desar'); b.disabled=true;
  try{ if(!G.dem&&navigator.onLine){ log('Model del terreny…'); await carregaCamins(true); }
    const r=R0;
    for(const d of r.dies){ const vellA=(carregaRutaG(r.id)||r).dies.find(x=>x.key===d.key);
      if(d.pts.length<2) throw new Error('el pla A del dia «'+d.titol+'» no té recorregut');
      const zVell=q=>{ let bz=0,bd=1e9; vellA.pts.forEach(v=>{ const dd=hav(q,v); if(dd<bd){bd=dd;bz=v[2];} }); return bz; };
      const canviA=JSON.stringify(d.pts)!==JSON.stringify(vellA.pts);
      if(canviA){ const n0=vellA.pts[0], nf=vellA.pts[vellA.pts.length-1];
        d.pts=ambAlt(aprima(d.pts,8),zVell); const N=d.pts.length-1;
        // punts de pas: es conserven els que queden a prop del recorregut nou (l'inici i el final, només si no s'han mogut)
        const W=d.wp.filter(w=>{ if(w.i===0) return hav(n0,d.pts[0])<150; return w.i!==vellA.pts.length-1; }) // el final el posa l'app
          .map(w=>({lat:vellA.pts[w.i][0],lon:vellA.pts[w.i][1],nom:w.n.split(' · ').slice(0,w.desc?-1:undefined).join(' · ')||w.k,desc:w.desc}));
        if(d.auto&&G.pois.length){ try{ d.wp=C.situaWaypoints(d.pts,C.puntsAuto(d.pts,G.pois)); }catch(e){ d.wp=C.situaWaypoints(d.pts,W); } } else d.wp=C.situaWaypoints(d.pts,W);
        if(G.dem) try{ d.ves=C.vessantsDe(d.pts); }catch(e){} }
      const A=d.pts, near=(q,des)=>{ let bi=des||0,bd=1e9; for(let i=des||0;i<A.length;i++){ const dd=hav(q,A[i]); if(dd<=bd+0.5){ if(dd<bd-0.5||i>bi) { bd=Math.min(bd,dd); bi=i; } } } return [bi,bd]; };
      const nearIni=q=>{ let bi=0,bd=1e9; A.forEach((p,i)=>{ const dd=hav(q,p); if(dd<bd){bd=dd;bi=i;} }); return [bi,bd]; };
      const lliga=(x,esB)=>{ if(x.pts.length<2) return false; x.pts=ambAlt(x.pts,zVell); const [ia]=nearIni(x.pts[0]), [ib,db]=near(x.pts[x.pts.length-1],ia);
        x.ia=ia; if(!esB||x.tipus==='final'||db<60) x.ib=ib; else delete x.ib; const s=C.estat(x.pts), n=x.pts.length-1; x.km=+(s.cd[n]/1000).toFixed(2); x.up=Math.round(s.cu[n]); x.dn=Math.round(s.cn[n]); delete x.nou; return true; };
      d.plansb=d.plansb.filter(x=>lliga(x,true)); d.aplus=d.aplus.filter(x=>lliga(x,false));
      // noms automàtics per als plans B nous sense nom
      const sense=d.plansb.filter(x=>!x.nom||(canviA&&!x.editat)); if(sense.length){ const nm=C.nomenaPB(sense.map(x=>({...x})),d); sense.forEach((x,k)=>{ x.nom=nm[k].nom; if(!x.editat||!x.desc) x.desc=nm[k].desc; x.fi=nm[k].fi; }); }
      d.plansb.forEach(x=>{ x.q=x.q||{}; if(!x.fi) x.fi=x.tipus==='inici'?'Inici':x.tipus==='refugi'?(x.ref||'Refugi'):x.tipus==='final'?undefined:'Accés amb vehicle'; });
      if(!d.aplus.length) delete d.aplus; }
    r.editada=new Date().toISOString(); C.desaRuta(r);
    log('Desat. Es torna a carregar la ruta…'); canvis=false; setTimeout(()=>location.reload(),600); }
  catch(e){ log('No s\'ha pogut desar: '+e.message); }
  b.disabled=false; };
window.__editor={obre:()=>mostraVistaEd(),estat:()=>({R0,dia,capa,eina,tall,G:!!G.g}),toca:ll=>toca(ll)};
})();
