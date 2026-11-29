// Petjada · fitxa del client i fitxa tècnica del guia de la ruta activa (per imprimir o desar en PDF i pujar al repositori)
"use strict";
(function(){
const lib=$('vlib'); if(!lib) return;
const F0={empresa:'Petjada',guia:(window.CONF&&CONF.guiaNom)||'',gtel:(window.CONF&&CONF.guiaTel)||'',titulacio:'Guia de muntanya',persones:6,preu:50,iva:true,ivaPct:21,
  trobada:'',htrobada:'',nivell:'',
  inclou:'Guia de muntanya titulat durant tota l\'activitat\nAssegurança d\'accidents i de responsabilitat civil\nPlanificació de la ruta, plans alternatius i seguiment de la meteo\nFarmaciola i material de seguretat del grup',
  noinclou:'Transport fins al punt de trobada\nMenjar i beguda\nQualsevol servei no indicat a «Inclou»',
  material:'Botes de muntanya o calçat de trekking amb bona sola\nMotxilla de 20–30 l\nRoba per capes: samarreta tècnica, folre polar i jaqueta impermeable i tallavent\nGorra o barret, guants i buff (segons la meteo)\nUlleres de sol i crema solar\nBastons (recomanats)\nFrontal amb piles\nDocumentació, targeta sanitària i mòbil carregat',
  menjar:'Mínim 1,5 l d\'aigua per persona\nEsmorzar i dinar de motxilla\nAlguna cosa energètica per picar (fruits secs, barretes, fruita)',
  condicions:'L\'activitat es pot modificar o anul·lar per meteorologia o per seguretat del grup; el guia decideix els canvis d\'itinerari.\nSi l\'anul·lem nosaltres, retornem l\'import íntegre o canviem de data.\nCal avisar de qualsevol problema de salut, al·lèrgia o lesió abans de la sortida.',
  c1:'',c2:'',notes:'',grup:'Farmaciola · manta tèrmica · frontal de recanvi · bateria externa · mapa i brúixola · xiulet · corda auxiliar curta'};
const fx=()=>Object.assign({},F0,RUTA.fitxa||{});
const camps=[['empresa','Empresa'],['guia','Guia'],['gtel','Telèfon del guia'],['titulacio','Titulació'],['persones','Persones','number'],['preu','Preu per persona (€)','number'],
  ['trobada','Punt de trobada'],['htrobada','Hora de trobada','time'],['nivell','Nivell (buit = automàtic)']];
const arees=[['inclou','Inclou'],['noinclou','No inclou'],['material','Material personal'],['menjar','Menjar i aigua'],['condicions','Condicions i cancel·lació'],
  ['c1','Pla C1 · alternativa si no es pot fer la ruta (on, horaris, telèfons, reserves, logística)'],['c2','Pla C2 · segona alternativa'],['notes','Notes per al guia (només a la fitxa tècnica)'],['grup','Material de grup del guia']];

const sec=document.createElement('section'); sec.className='card'; sec.id='fitxes';
sec.innerHTML=`<h2>Fitxes de la ruta activa <b data-noi18n>${esc(RUTA.nom)}</b></h2>
<p class="nota">Omple les dades i genera la fitxa del client i la fitxa tècnica del guia. S'obren a punt per imprimir o desar en PDF (Imprimir → Desar com a PDF). La resta (trams, hores, plans B, meteo, telèfons) surt de la ruta.</p>
${camps.map(([k,l,t])=>`<label class="camp">${l}<input id="fx-${k}" ${t?`type="${t}"`:''} ${t==='number'?'min="0" step="any"':''}></label>`).join('')}
<label class="chk"><input type="checkbox" id="fx-iva"> IVA inclòs al preu</label>
<label class="camp">IVA (%)<input id="fx-ivaPct" type="number" min="0" step="any"></label>
<div class="nota" id="fx-total" style="margin:4px 0 8px;font-weight:700"></div>
${arees.map(([k,l])=>`<label class="camp">${l}<textarea id="fx-${k}" rows="${k==='c1'||k==='c2'?4:3}" style="width:100%;font:inherit;padding:6px;border:1px solid #d9d3c6;border-radius:8px"></textarea></label>`).join('')}
<p class="nota">Una línia per element. Pla C: posa-hi horaris, telèfons, si cal reserva i com s'hi arriba.</p>
<div class="botons" style="margin-top:8px"><button class="btn t" id="fx-cli">Fitxa del client</button><button class="btn t" id="fx-gui">Fitxa tècnica del guia</button><button class="btn s" id="fx-puja">Pujar les fitxes al repositori</button></div>
<pre class="log" id="fx-log"></pre>`;
const anc=lib.querySelectorAll('section.card')[1]; anc?anc.after(sec):lib.appendChild(sec);

const llegeixF=()=>{ const o=fx(); camps.concat(arees).forEach(([k])=>{ const e=$('fx-'+k); o[k]=e.type==='number'?(+e.value||0):e.value; }); o.iva=$('fx-iva').checked; o.ivaPct=+$('fx-ivaPct').value||0; return o; };
const desaF=()=>{ RUTA.fitxa=llegeixF(); try{ const r=carregaRutaG(RUTA.id); if(r){ r.fitxa=RUTA.fitxa; desaRutaG(r); } }catch(e){} total(); };
const omple=()=>{ const o=fx(); camps.concat(arees).forEach(([k])=>$('fx-'+k).value=o[k]??''); $('fx-iva').checked=!!o.iva; $('fx-ivaPct').value=o.ivaPct; total(); };
const eur=x=>x.toLocaleString('ca-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
function preus(o){ const tot=o.preu*o.persones, b=o.iva?tot/(1+o.ivaPct/100):tot, iv=o.iva?tot-b:tot*o.ivaPct/100;
  return {tot:o.iva?tot:tot+iv,base:b,iv,pp:o.iva?o.preu:o.preu*(1+o.ivaPct/100)}; }
function total(){ const o=llegeixF(), p=preus(o); $('fx-total').textContent=`Total grup (${o.persones} pers.): ${eur(p.tot)} · base ${eur(p.base)} + IVA ${eur(p.iv)}`; }
sec.addEventListener('change',desaF); sec.addEventListener('input',total);
omple();

// ---------- dades de la ruta per dia ----------
const f1=x=>x.toFixed(1).replace('.',','), f2=x=>x.toFixed(2).replace('.',',');
const nomP=w=>(w.n||w.k).split(' · ').slice(1).join(' · ')||w.n||w.k;
function dadesDia(k,idx){ const keep=dia, keepR=R, q=prepara(k); dia=k; R=q;
  try{ const d=RUTA.dies[idx], data=d.data||'', base=new Date((data||new Date().toISOString().slice(0,10))+'T'+(d.sortida||'09:00')+':00');
    let acc=0; const rows=q.wp.map((w,j)=>{ if(j>0) acc+=q.trams[j-1].h; const hp=paradesEntre(0,w.i), t=new Date(+base+(acc+hp)*3600e3);
      const P=(paradesDia()[w.k]||{}); return {w,j,alt:q.p[w.i][2],km:q.cd[w.i]/1000,up:q.cu[w.i],dn:q.cn[w.i],acc,t,lim:j?new Date(limitEn(w.i,+base)):null,par:+P.m||0,part:P.t||'',tr:j?q.trams[j-1]:null}; });
    const h=horesEntre(0,q.n-1), hp=paradesEntre(0,q.n-1);
    let zmax=-1e9; q.p.forEach(p=>zmax=Math.max(zmax,p[2]));
    const sol=data?solHores(data,q.p[0][0],q.p[0][1]):null;
    const pb=q.pb.map(b=>({b,km:b.bd[b.m-1]/1000,up:b.bu[b.m-1],dn:b.bn[b.m-1],h:hores(b.bd[b.m-1]/1000,b.bu[b.m-1],b.bn[b.m-1]),de:q.wp.reduce((a,w)=>w.i<=b.ia?w:a,q.wp[0])}));
    return {d,q,data,base,rows,h,hp,km:q.cd[q.n-1]/1000,up:q.cu[q.n-1],dn:q.cn[q.n-1],zmax,zmin:Math.min(...q.p.map(p=>p[2])),sol,pb,arr:rows[rows.length-1].t,obj:d.objectiu||'17:00',dk:k,idx};
  } finally { dia=keep; R=keepR; } }
const totsDies=()=>DIES.map((k,i)=>dadesDia(k,i));
function nivellAuto(D){ const km=D.reduce((a,x)=>a+x.km,0)/D.length, up=D.reduce((a,x)=>a+x.up,0)/D.length, h=D.reduce((a,x)=>a+x.h,0)/D.length;
  return h<=3.5&&up<=500?'Fàcil':h<=5.5&&up<=900?'Moderat':h<=7.5&&up<=1300?'Exigent':'Molt exigent'; }
const dataLlarga=s=>s?new Date(s+'T12:00').toLocaleDateString('ca-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'data per concretar';
const llista=t=>`<ul>${String(t||'').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>`<li>${esc(x.replace(/^[-•·]\s*/,''))}</li>`).join('')}</ul>`;
const par=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('');

// ---------- dibuixos (SVG, sense mapes de fons: funciona sense cobertura) ----------
function svgMapa(D,ambPB){ const q=D.q, W=520, H=300, pts=q.xy.slice(); if(ambPB) D.pb.forEach(x=>x.b.xy.forEach(p=>pts.push(p)));
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; pts.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);});
  const s=Math.min((W-40)/Math.max(1,x1-x0),(H-40)/Math.max(1,y1-y0)), ox=(W-(x1-x0)*s)/2, oy=(H-(y1-y0)*s)/2, P=p=>[(ox+(p[0]-x0)*s).toFixed(1),(H-oy-(p[1]-y0)*s).toFixed(1)];
  const pl=(a,st)=>`<polyline points="${a.map(p=>P(p).join(',')).join(' ')}" ${st}/>`;
  let g=`<svg viewBox="0 0 ${W} ${H}" class="mapa"><rect width="${W}" height="${H}" fill="#f6f3ea"/>`;
  if(ambPB) D.pb.forEach(x=>{ g+=pl(x.b.xy,'fill="none" stroke="#C55A11" stroke-width="2" stroke-dasharray="6 4"'); const m=P(x.b.xy[Math.floor(x.b.xy.length/2)]); g+=`<text x="${m[0]}" y="${m[1]}" class="pbt">${x.b.id}</text>`; });
  g+=pl(q.xy,'fill="none" stroke="#7a1f1f" stroke-width="3"');
  q.wp.forEach(w=>{ const [x,y]=P(q.xy[w.i]); g+=`<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="#222" stroke-width="1.5"/><text x="${+x+6}" y="${+y-5}" class="wpt">${esc(w.k)}</text>`; });
  const m=1000*s, bx=W-20-m/2; g+=`<line x1="${bx}" y1="${H-14}" x2="${bx+m/2}" y2="${H-14}" stroke="#222" stroke-width="2"/><text x="${bx}" y="${H-18}" class="wpt">500 m</text><text x="18" y="22" class="nord">N ↑</text>`;
  return g+'</svg>'; }
function svgPerfil(D){ const q=D.q, W=520, H=150, L=q.cd[q.n-1], zx=D.zmax, zn=D.zmin, dz=Math.max(50,zx-zn);
  const X=d=>(30+(d/L)*(W-40)).toFixed(1), Y=z=>(H-20-((z-zn)/dz)*(H-40)).toFixed(1);
  let g=`<svg viewBox="0 0 ${W} ${H}" class="perfil"><polygon points="${X(0)},${H-20} ${q.p.map((p,i)=>X(q.cd[i])+','+Y(p[2])).join(' ')} ${X(L)},${H-20}" fill="#e7dcc4" stroke="#7a1f1f" stroke-width="1.5"/>`;
  g+=`<text x="2" y="${+Y(zx)+4}" class="wpt">${Math.round(zx)}</text><text x="2" y="${H-22}" class="wpt">${Math.round(zn)}</text>`;
  q.wp.forEach(w=>{ g+=`<line x1="${X(q.cd[w.i])}" y1="${Y(q.p[w.i][2])}" x2="${X(q.cd[w.i])}" y2="${H-20}" stroke="#999" stroke-dasharray="2 2"/><text x="${X(q.cd[w.i])}" y="${H-6}" class="wpt" text-anchor="middle">${esc(w.k)}</text>`; });
  return g+'</svg>'; }

// ---------- meteo per punt (si s'ha consultat a la pestanya Meteo) ----------
function taulaMeteo(D,curt){ if(typeof MPAS==='undefined'||!MPAS) return '<p class="nota">Previsió per punts no consultada: obre la pestanya Meteo de l\'app amb cobertura i torna a generar la fitxa.</p>';
  let n=0, h=`<table class="t"><thead><tr><th>Punt</th><th>Hora</th><th>Cel</th><th>T (sens.)</th><th>Vent / ratxa km/h</th><th>Pluja</th></tr></thead><tbody>`;
  D.rows.forEach(r=>{ if(curt&&r.j%2&&r.j!==D.rows.length-1) return; const m=metPunt(D.dk,r.w.k,+r.t); if(!m) return; n++;
    const dir=ventDir(m.wd); h+=`<tr><td>${esc(r.w.k)} ${esc(nomP(r.w))}</td><td>${rel(r.t)}</td><td>${WMO[m.code]||''}${m.sn?' ❄':''}</td><td>${tC(m.t)} (${tC(m.at)}) °C</td><td>${dir?dir.c+' ':''}${Math.round(m.ws)} / ${Math.round(m.wg)}</td><td>${m.pp??0} %${m.pr>=0.1?' · '+m.pr.toFixed(1)+' mm':''}</td></tr>`; });
  if(!n) return '<p class="nota">Encara massa lluny per a la previsió per hores (arriba a uns 15 dies): torna a generar la fitxa uns dies abans.</p>';
  return h+`</tbody></table><p class="nota">Previsió Open-Meteo a la coordenada i l'alçada de cada punt, per a l'hora de pas prevista · consultada el ${new Date(MPAS.ts).toLocaleString('ca-ES',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}.</p>`; }

// ---------- documents ----------
const CSS=`@page{size:A4;margin:12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:10.5pt/1.4 "Segoe UI",Roboto,Arial,sans-serif;color:#222;margin:0;padding:12px;max-width:820px;margin:auto}
h1{font-size:20pt;margin:0;color:#fff}h2{font-size:13pt;color:#7a1f1f;border-bottom:2px solid #7a1f1f;margin:16px 0 6px;padding-bottom:2px}h3{font-size:11pt;margin:10px 0 4px}
.cap{background:#2f3e2c;color:#f3ead7;padding:12px 16px;border-radius:8px;display:flex;justify-content:space-between;align-items:flex-end;gap:10px}.cap small{opacity:.85}.cap .em{font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.kv{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}.kv div{background:#f4efe3;border-radius:6px;padding:6px 8px}.kv b{display:block;font-size:12.5pt}.kv span{font-size:8.5pt;color:#555}
.dues{display:grid;grid-template-columns:1fr 1fr;gap:14px}ul{margin:4px 0;padding-left:18px}li{margin:1px 0}p{margin:3px 0}
table.t{width:100%;border-collapse:collapse;font-size:9pt;margin:4px 0}table.t th{background:#2f3e2c;color:#fff;font-weight:600;padding:3px 4px;text-align:left}table.t td{border-bottom:1px solid #ddd;padding:3px 4px;vertical-align:top}table.t tr:nth-child(even) td{background:#faf7f0}
.nota{font-size:8.5pt;color:#555}.caixa{border:1.5px solid #7a1f1f;border-radius:8px;padding:8px 10px;margin:8px 0}.alerta{background:#fbeee6;border-color:#C55A11}
svg{width:100%;height:auto;display:block;margin:4px 0}.wpt{font:9px sans-serif;fill:#222}.pbt{font:bold 10px sans-serif;fill:#C55A11}.nord{font:bold 12px sans-serif}
.bt{position:fixed;right:12px;top:12px;background:#7a1f1f;color:#fff;border:0;border-radius:8px;padding:10px 14px;font-weight:700}
.salt{break-before:page}.tel td:nth-child(2){white-space:nowrap;font-weight:700}@media print{.bt{display:none}body{padding:0}h2,h3{break-after:avoid}table,svg,.caixa{break-inside:avoid}}`;
const doc=(t,cos)=>`<!DOCTYPE html><html lang="ca"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t)}</title><style>${CSS}</style></head><body><button class="bt" onclick="print()">Imprimir / PDF</button>${cos}</body></html>`;

function fitxaClient(){ const o=llegeixF(), D=totsDies(), p=preus(o), niv=o.nivell||nivellAuto(D), d0=D[0], ini=d0.q.p[0];
  const maps=`https://www.google.com/maps?q=${ini[0].toFixed(5)},${ini[1].toFixed(5)}`;
  let h=`<div class="cap"><div><div class="em">${esc(o.empresa)}</div><h1>${esc(RUTA.nom)}</h1><small>${D.map(x=>dataLlarga(x.data)).join(' · ')}</small></div><div style="text-align:right"><b>${esc(String(o.preu).replace('.',','))} € / persona</b><br><small>${o.iva?'IVA inclòs':'+ IVA ('+o.ivaPct+' %)'}</small></div></div>`;
  h+=`<div class="kv"><div><span>Trobada</span><b>${esc(o.htrobada||'—')}</b></div><div><span>Sortida a peu</span><b>${esc(d0.d.sortida||'09:00')}</b></div><div><span>Arribada prevista</span><b>${rel(D[D.length-1].arr)}</b></div><div><span>Grup</span><b>fins a ${o.persones} pers.</b></div>
    <div><span>Distància</span><b>${f1(D.reduce((a,x)=>a+x.km,0))} km</b></div><div><span>Desnivell</span><b>+${Math.round(D.reduce((a,x)=>a+x.up,0))} / −${Math.round(D.reduce((a,x)=>a+x.dn,0))} m</b></div><div><span>Temps de marxa</span><b>${hm0(D.reduce((a,x)=>a+x.h,0))}</b></div><div><span>Nivell</span><b>${esc(niv)}</b></div></div>`;
  h+=`<div class="caixa"><b>Punt de trobada:</b> ${esc(o.trobada||'per confirmar')}${o.htrobada?' · a les '+esc(o.htrobada):''} · <a href="${maps}">inici de la ruta al mapa</a> (${ini[0].toFixed(5)}, ${ini[1].toFixed(5)})</div>`;
  D.forEach(x=>{ h+=`<h2>${D.length>1?'Dia '+(x.idx+1)+' · ':''}${esc(x.d.titol)}</h2><p><b>${dataLlarga(x.data)}</b> · ${f1(x.km)} km · +${Math.round(x.up)} / −${Math.round(x.dn)} m · ${hm0(x.h)} de marxa${x.hp?' + '+hm0(x.hp)+' de parades':''} · punt més alt ${Math.round(x.zmax)} m${x.sol?` · posta de sol ${x.sol.posta}`:''}</p>`;
    h+=`<div class="dues"><div>${svgMapa(x,false)}</div><div>${svgPerfil(x)}<table class="t"><thead><tr><th>Punt</th><th>Alt.</th><th>km</th><th>Hora prevista</th></tr></thead><tbody>${x.rows.map(r=>`<tr><td>${esc(r.w.k)} · ${esc(nomP(r.w))}</td><td>${Math.round(r.alt)} m</td><td>${f1(r.km)}</td><td>${rel(r.t)}</td></tr>`).join('')}</tbody></table></div></div>`; });
  h+=`<div class="dues"><div><h2>Inclou</h2>${llista(o.inclou)}</div><div><h2>No inclou</h2>${llista(o.noinclou)}</div></div>`;
  h+=`<div class="dues"><div><h2>Material personal</h2>${llista(o.material)}</div><div><h2>Menjar i aigua</h2>${llista(o.menjar)}<h2>Meteo</h2><p>Revisarem la previsió la setmana abans, tres dies abans i el mateix matí. Si el temps no acompanya, farem un pla alternatiu.</p></div></div>`;
  h+=`<h2>Previsió meteorològica als punts de pas</h2>${D.map(x=>(D.length>1?`<h3>Dia ${x.idx+1}</h3>`:'')+taulaMeteo(x,true)).join('')}`;
  if(o.c1||o.c2) h+=`<h2>Pla alternatiu</h2>${o.c1?`<div class="caixa"><b>Pla C1</b>${par(o.c1)}</div>`:''}${o.c2?`<div class="caixa"><b>Pla C2</b>${par(o.c2)}</div>`:''}`;
  h+=`<h2>Preu i condicions</h2><p><b>${eur(p.pp)} per persona${o.iva?', IVA inclòs':''}</b> (${o.persones} persones: ${eur(p.tot)} en total).</p>${llista(o.condicions)}`;
  h+=`<div class="caixa alerta"><b>Emergències: 112</b> · Guia: ${esc(o.guia||'—')}${o.gtel?' · '+esc(o.gtel):''} · ${esc(o.empresa)}</div>`;
  return doc('Fitxa client · '+RUTA.nom,h); }

function fitxaGuia(){ const o=llegeixF(), D=totsDies(), p=preus(o), niv=o.nivell||nivellAuto(D);
  let ext={}; try{ ext=JSON.parse(localStorage.getItem('petjada-rutes-ext')||'{}'); }catch(e){}
  let h=`<div class="cap"><div><div class="em">${esc(o.empresa)} · fitxa tècnica del guia</div><h1>${esc(RUTA.nom)}</h1><small>${D.map(x=>dataLlarga(x.data)).join(' · ')}</small></div><div style="text-align:right"><small>Guia</small><br><b>${esc(o.guia||'—')}</b><br><small>${esc(o.titulacio)}${o.gtel?' · '+esc(o.gtel):''}</small></div></div>`;
  h+=`<div class="kv"><div><span>Grup</span><b>${o.persones} pers.</b></div><div><span>Preu / persona</span><b>${eur(p.pp)}</b></div><div><span>Total grup</span><b>${eur(p.tot)}</b></div><div><span>Base + IVA ${o.ivaPct} %</span><b>${eur(p.base)} + ${eur(p.iv)}</b></div>
    <div><span>Trobada</span><b>${esc(o.htrobada||'—')}</b></div><div><span>Nivell</span><b>${esc(niv)}</b></div><div><span>Total</span><b>${f1(D.reduce((a,x)=>a+x.km,0))} km</b></div><div><span>Desnivell</span><b>+${Math.round(D.reduce((a,x)=>a+x.up,0))} / −${Math.round(D.reduce((a,x)=>a+x.dn,0))}</b></div></div>`;
  h+=`<p class="nota">Temps: MIDE (3,5 km/h en pla, 300 m/h de pujada, 400 m/h de baixada, el màxim dels dos) × 1,2 per al grup. Desnivells amb filtre de 5 m. Hora límit: hora prevista + marge (1 h 30, o menys si no s'arribaria a l'hora objectiu). Punt de trobada: ${esc(o.trobada||'per confirmar')}.</p>`;
  D.forEach((x,i)=>{ h+=`<h2${i?' class="salt"':''}>${D.length>1?'Dia '+(x.idx+1)+' · ':''}${esc(x.d.titol)}</h2>
    <p><b>${dataLlarga(x.data)}</b> · sortida ${esc(x.d.sortida||'09:00')} · hora objectiu d'arribada ${esc(x.obj)} · arribada prevista ${rel(x.arr)}${x.sol?` · sol: surt ${x.sol.surt}, es pon ${x.sol.posta}`:''}</p>
    <table class="t"><thead><tr><th>Punt</th><th>Alt.</th><th>km<br>acum.</th><th>D+</th><th>D−</th><th>Temps<br>acum.</th><th>Prevista</th><th>Límit</th><th>Parada</th></tr></thead><tbody>${x.rows.map(r=>`<tr><td><b>${esc(r.w.k)}</b> ${esc(nomP(r.w))}${r.w.desc?`<br><span class="nota">${esc(r.w.desc)}</span>`:''}</td><td>${Math.round(r.alt)}</td><td>${r.tr?f2(r.tr.km):'–'}<br><span class="nota">${f2(r.km)}</span></td><td>${r.tr?Math.round(r.tr.up):'–'}</td><td>${r.tr?Math.round(r.tr.dn):'–'}</td><td>${r.tr?hm0(r.tr.h):'–'}<br><span class="nota">${hm0(r.acc)}</span></td><td><b>${rel(r.t)}</b></td><td>${r.lim?rel(r.lim):'–'}</td><td>${r.par?r.par+' min':''}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td>${Math.round(x.zmax)} màx.</td><td><b>${f2(x.km)}</b></td><td><b>${Math.round(x.up)}</b></td><td><b>${Math.round(x.dn)}</b></td><td><b>${hm0(x.h)}</b>${x.hp?'<br><span class="nota">+ '+hm0(x.hp)+' parades</span>':''}</td><td><b>${rel(x.arr)}</b></td><td></td><td></td></tr></tbody></table>
    <div class="dues"><div>${svgMapa(x,true)}</div><div>${svgPerfil(x)}<p class="nota">Track en granat, plans B en taronja discontinu.</p></div></div>`;
    h+=`<h3>Plans B</h3>`+(x.pb.length?`<table class="t"><thead><tr><th>Pla</th><th>Surt de</th><th>km</th><th>D+ / D−</th><th>Temps</th><th>Descripció</th></tr></thead><tbody>${x.pb.map(y=>`<tr><td><b>${esc(y.b.id)}</b></td><td>${esc(y.de.k)} ${esc(nomP(y.de))}</td><td>${f2(y.km)}</td><td>+${Math.round(y.up)} / −${Math.round(y.dn)}</td><td>${hm0(y.h)}</td><td>${esc(y.b.nom||'')}${y.b.desc?'<br><span class="nota">'+esc(y.b.desc)+'</span>':''}${y.b.q&&y.b.q.strava?` <a href="${esc(y.b.q.strava)}">heatmap</a>`:''}</td></tr>`).join('')}</tbody></table><p class="nota">Calculats sobre els camins d'OpenStreetMap: comprova'ls al terreny i amb el heatmap abans de la sortida.</p>`:'<p class="nota">Aquesta ruta no té plans B calculats.</p>');
    h+=`<h3>Meteo als punts de pas</h3>${taulaMeteo(x,false)}`;
    h+=`<h3>Coordenades dels punts (UTM 31N ETRS89)</h3><table class="t"><thead><tr><th>Punt</th><th>X</th><th>Y</th><th>Alt.</th><th>Lat, lon</th></tr></thead><tbody>${x.rows.map(r=>{ const q=x.q.p[r.w.i], u=utm(q[0],q[1]); return `<tr><td>${esc(r.w.k)} ${esc(nomP(r.w))}</td><td>${Math.round(u[0])}</td><td>${Math.round(u[1])}</td><td>${Math.round(q[2])}</td><td>${q[0].toFixed(5)}, ${q[1].toFixed(5)}</td></tr>`; }).join('')}</tbody></table>`; });
  h+=`<h2 class="salt">Plans alternatius (pla C)</h2>${o.c1?`<div class="caixa"><b>Pla C1</b>${par(o.c1)}</div>`:'<p class="nota">Pla C1 sense omplir.</p>'}${o.c2?`<div class="caixa"><b>Pla C2</b>${par(o.c2)}</div>`:''}`;
  const T=(RUTA.tels||[]);
  h+=`<h2>Telèfons</h2><table class="t tel"><tbody><tr><td><b>Emergències</b></td><td><b>112</b></td><td>Bombers (GRAE), SEM, Mossos</td></tr>${o.gtel?`<tr><td>Guia · ${esc(o.guia)}</td><td>${esc(o.gtel)}</td><td></td></tr>`:''}${ext.tel?`<tr><td>Contacte extern · ${esc(ext.nom||'')}</td><td>${esc(ext.tel)}</td><td>sap la ruta i l'hora de tornada</td></tr>`:''}${T.map(t=>`<tr><td>${esc(t.nom)}</td><td>${esc(t.tel)}</td><td>${esc(t.nota||'')}</td></tr>`).join('')}</tbody></table>${RUTA.acces?`<p class="nota">${esc(typeof RUTA.acces==='string'?RUTA.acces:JSON.stringify(RUTA.acces))}</p>`:''}`;
  h+=`<div class="dues"><div><h2>Material de grup</h2>${llista(o.grup.replace(/ · /g,'\n'))}</div><div><h2>Abans de sortir</h2><ul><li>Meteo: isòbares i fronts (setmana abans), taula per punts i avisos (3 dies abans), radar el matí</li><li>Restriccions d'accés al medi natural i incendis</li><li>Reserves i telèfons del pla C confirmats</li><li>Salut, al·lèrgies i material de cada client</li><li>Contacte extern avisat amb l'hora de tornada</li><li>Mapes descarregats a l'app i bateria carregada</li></ul></div></div>`;
  if(o.notes) h+=`<h2>Notes del guia</h2>${par(o.notes)}`;
  h+=`<h2>Informació per al client</h2><div class="dues"><div><h3>Inclou</h3>${llista(o.inclou)}</div><div><h3>No inclou</h3>${llista(o.noinclou)}</div></div>`;
  h+=`<p class="nota" style="margin-top:12px">Generada amb Petjada el ${new Date().toLocaleString('ca-ES',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})}.</p>`;
  return doc('Fitxa tècnica · '+RUTA.nom,h); }

const hm0=h=>{ const t=Math.round(h*60); return Math.floor(t/60)+' h '+String(t%60).padStart(2,'0'); };
function obre(html,nom){ const u=URL.createObjectURL(new Blob([html],{type:'text/html'})); const w=window.open(u,'_blank');
  if(!w){ const a=document.createElement('a'); a.href=u; a.download=nom; document.body.appendChild(a); a.click(); a.remove(); $('fx-log').textContent='S\'ha descarregat '+nom+': obre-la i toca «Imprimir / PDF».'; } }
const nomF=t=>slugRuta(RUTA.nom)+'_'+t+'.html';
$('fx-cli').onclick=()=>{ desaF(); try{ obre(fitxaClient(),nomF('fitxa-client')); }catch(e){ $('fx-log').textContent='Error: '+e.message; } };
$('fx-gui').onclick=()=>{ desaF(); try{ obre(fitxaGuia(),nomF('fitxa-guia')); }catch(e){ $('fx-log').textContent='Error: '+e.message; } };
$('fx-puja').onclick=async()=>{ desaF(); const b=$('fx-puja'), lg=m=>$('fx-log').textContent=m; b.disabled=true;
  try{ RUTA.repo=RUTA.repo||slugRuta(RUTA.nom); const base=carpetaRuta(RUTA);
    if(!(carregaRutaG(RUTA.id)||{}).pujada){ await pujaRuta(RUTA.id,lg); } RUTA.pujada=(carregaRutaG(RUTA.id)||{}).pujada;
    lg('Pujant la fitxa del client…'); await ghPut(base+'fitxa-client.html',fitxaClient(),'Fitxa del client: '+RUTA.nom);
    lg('Pujant la fitxa tècnica…'); await ghPut(base+'fitxa-guia.html',fitxaGuia(),'Fitxa tècnica del guia: '+RUTA.nom);
    await ghPut(base+'fitxa.json',JSON.stringify(llegeixF(),null,1)+'\n','Dades de les fitxes: '+RUTA.nom);
    lg('Fitxes pujades a '+base); }
  catch(e){ lg('No s\'ha pogut pujar: '+e.message); }
  b.disabled=false; };
window.__fitxes={fitxaClient,fitxaGuia,dadesDia};
})();
