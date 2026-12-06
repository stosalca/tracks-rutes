// Petjada · fitxa del client i fitxa tècnica del guia de la ruta activa (per imprimir o desar en PDF i pujar al repositori)
"use strict";
(function(){
const lib=$('vlib'); if(!lib) return;
// idioma: les fitxes surten en l'idioma triat a l'app (els noms i el que escriu el guia no es toquen)
const T=s=>(window.t?window.t(s):s), TX=s=>(window.tx?window.tx(s):s);
const Tf=(s,...a)=>{ let i=0; return T(s).replace(/\{\}/g,()=>{ const v=a[i++]; return v==null?'':v; }); };
const LC=window.LOC||'ca-ES', N=s=>'<span data-noi18n>'+esc(s)+'</span>', NT=h=>'<span data-noi18n>'+h+'</span>';
const gm=p=>`https://www.google.com/maps?q=${(+p[0]).toFixed(5)},${(+p[1]).toFixed(5)}`;
const urlOk=u=>/^https?:\/\//.test(String(u||'').trim()), nrmT=t=>String(t||'').trim().toLowerCase().replace(/\s+/g,' ');
const aparcU=o=>urlOk(o.aparcurl)?String(o.aparcurl).trim():o.aparcLL?gm(o.aparcLL):'';
const mateixLloc=o=>!!o.aparc&&!!String(o.trobada||'').trim()&&nrmT(o.trobada)===nrmT(o.aparc); // ens trobem al mateix aparcament
// sense punt de trobada escrit, la trobada és a l'inici de la ruta
const nomTrob=o=>{ const t=String(o.trobada||'').trim(); if(t) return t; const w=RUTES[DIES[0]].wp[0], n=w?TX(nW(w)):''; return T('Inici de la ruta')+(n&&nrmT(n)!==nrmT(T('Inici'))?' ('+n+')':''); };
// enllaç del punt de trobada: el seu; si és a l'aparcament, el de l'aparcament; si no, l'inici de la ruta
const trobInfo=(o,ini)=>urlOk(o.troburl)?{u:String(o.troburl).trim(),propi:true}:mateixLloc(o)&&aparcU(o)?{u:aparcU(o),propi:true}:{u:gm(ini),propi:false};
const F0={empresa:'Petjada',guia:(window.CONF&&CONF.guiaNom)||'',gtel:(window.CONF&&CONF.guiaTel)||'',titulacio:'Guia de muntanya',persones:6,preu:50,iva:true,ivaPct:21,
  trobada:'',htrobada:'',nivell:'',
  puntual:'Si us plau, sigueu puntuals a l\'hora de trobada: l\'aparcament s\'omple de seguida (sobretot els caps de setmana) i, si arribeu tard, potser haureu d\'aparcar lluny. Recomanem arribar-hi 10–15 minuts abans. Si us endarreriu, truqueu al guia.',
  inclou:'Guia de muntanya titulat durant tota l\'activitat\nAssegurança d\'accidents i de responsabilitat civil\nPlanificació de la ruta, plans alternatius i seguiment de la meteo\nFarmaciola i material de seguretat del grup',
  noinclou:'Transport fins al punt de trobada\nMenjar i beguda\nQualsevol servei no indicat a «Inclou»',
  material:'Botes de muntanya o calçat de trekking amb bona sola\nMotxilla de 20–30 l\nRoba per capes: samarreta tècnica, folre polar i jaqueta impermeable i tallavent\nGorra o barret, guants i buff (segons la meteo)\nUlleres de sol i crema solar\nBastons (recomanats)\nDocumentació, targeta sanitària i mòbil carregat',
  menjar:'Mínim 1,5 l d\'aigua per persona\nEsmorzar i dinar de motxilla\nAlguna cosa energètica per picar (fruits secs, barretes, fruita)',
  condicions:'L\'activitat es pot modificar o anul·lar per meteorologia o per seguretat del grup; el guia decideix els canvis d\'itinerari.\nSi l\'anul·lem nosaltres, retornem l\'import íntegre o canviem de data.\nCal avisar de qualsevol problema de salut, al·lèrgia o lesió abans de la sortida.',
  c1:'',c2:'',notes:'',grup:'Farmaciola · manta tèrmica · frontal de recanvi · bateria externa · mapa i brúixola · xiulet · corda auxiliar curta'};
// textos per defecte de la fitxa en els 5 idiomes (ca, es, en, fr, it): es reconeixen en qualsevol idioma i es mostren en el triat
const DEFL=[["Si us plau, sigueu puntuals a l'hora de trobada: l'aparcament s'omple de seguida (sobretot els caps de setmana) i, si arribeu tard, potser haureu d'aparcar lluny. Recomanem arribar-hi 10–15 minuts abans. Si us endarreriu, truqueu al guia.", "Por favor, sed puntuales a la hora de encuentro: el aparcamiento se llena enseguida (sobre todo los fines de semana) y, si llegáis tarde, quizá tengáis que aparcar lejos. Recomendamos llegar 10–15 minutos antes. Si os retrasáis, llamad al guía.", "Please be on time at the meeting time: the car park fills up quickly (especially at weekends) and if you arrive late you may have to park far away. We recommend arriving 10–15 minutes early. If you are running late, call the guide.", "Merci d'être ponctuels à l'heure du rendez-vous : le parking se remplit vite (surtout le week-end) et, si vous arrivez en retard, vous devrez peut-être vous garer loin. Nous conseillons d'arriver 10–15 minutes avant. En cas de retard, appelez le guide.", "Per favore, siate puntuali all'ora del ritrovo: il parcheggio si riempie in fretta (soprattutto nei fine settimana) e, se arrivate tardi, potreste dover parcheggiare lontano. Consigliamo di arrivare 10–15 minuti prima. Se siete in ritardo, chiamate la guida."], ["Guia de muntanya titulat durant tota l'activitat", "Guía de montaña titulado durante toda la actividad", "Qualified mountain guide throughout the activity", "Accompagnateur en montagne diplômé pendant toute l'activité", "Guida di montagna abilitata per tutta l'attività"], ["Assegurança d'accidents i de responsabilitat civil", "Seguro de accidentes y de responsabilidad civil", "Accident and civil liability insurance", "Assurance accidents et responsabilité civile", "Assicurazione infortuni e responsabilità civile"], ["Planificació de la ruta, plans alternatius i seguiment de la meteo", "Planificación de la ruta, planes alternativos y seguimiento de la meteo", "Route planning, alternative plans and weather monitoring", "Planification de l'itinéraire, plans alternatifs et suivi de la météo", "Pianificazione del percorso, piani alternativi e controllo del meteo"], ["Farmaciola i material de seguretat del grup", "Botiquín y material de seguridad del grupo", "First-aid kit and group safety gear", "Trousse de secours et matériel de sécurité du groupe", "Kit di pronto soccorso e attrezzatura di sicurezza del gruppo"], ["Transport fins al punt de trobada", "Transporte hasta el punto de encuentro", "Transport to the meeting point", "Transport jusqu'au point de rendez-vous", "Trasporto fino al punto d'incontro"], ["Menjar i beguda", "Comida y bebida", "Food and drink", "Repas et boissons", "Cibo e bevande"], ["Qualsevol servei no indicat a «Inclou»", "Cualquier servicio no indicado en «Incluye»", "Any service not listed under «Included»", "Tout service non indiqué dans « Inclus »", "Qualsiasi servizio non indicato in «Incluso»"], ["Botes de muntanya o calçat de trekking amb bona sola", "Botas de montaña o calzado de trekking con buena suela", "Hiking boots or trekking shoes with a good sole", "Chaussures de montagne ou de trekking avec une bonne semelle", "Scarponi o scarpe da trekking con buona suola"], ["Motxilla de 20–30 l", "Mochila de 20–30 l", "20–30 l backpack", "Sac à dos de 20–30 l", "Zaino da 20–30 l"], ["Roba per capes: samarreta tècnica, folre polar i jaqueta impermeable i tallavent", "Ropa por capas: camiseta técnica, forro polar y chaqueta impermeable y cortavientos", "Layered clothing: technical T-shirt, fleece and waterproof, windproof jacket", "Vêtements en couches : t-shirt technique, polaire et veste imperméable coupe-vent", "Abbigliamento a strati: maglietta tecnica, pile e giacca impermeabile antivento"], ["Gorra o barret, guants i buff (segons la meteo)", "Gorra o sombrero, guantes y buff (según la meteo)", "Cap or hat, gloves and buff (depending on the weather)", "Casquette ou chapeau, gants et buff (selon la météo)", "Cappellino o cappello, guanti e buff (secondo il meteo)"], ["Ulleres de sol i crema solar", "Gafas de sol y crema solar", "Sunglasses and sunscreen", "Lunettes de soleil et crème solaire", "Occhiali da sole e crema solare"], ["Bastons (recomanats)", "Bastones (recomendados)", "Poles (recommended)", "Bâtons (recommandés)", "Bastoncini (consigliati)"], ["Documentació, targeta sanitària i mòbil carregat", "Documentación, tarjeta sanitaria y móvil cargado", "ID, health card and charged phone", "Papiers d'identité, carte de santé et téléphone chargé", "Documenti, tessera sanitaria e cellulare carico"], ["Mínim 1,5 l d'aigua per persona", "Mínimo 1,5 l de agua por persona", "At least 1.5 l of water per person", "Au moins 1,5 l d'eau par personne", "Almeno 1,5 l d'acqua a persona"], ["Esmorzar i dinar de motxilla", "Almuerzo y comida de mochila", "Packed snack and lunch", "Casse-croûte et pique-nique", "Spuntino e pranzo al sacco"], ["Alguna cosa energètica per picar (fruits secs, barretes, fruita)", "Algo energético para picar (frutos secos, barritas, fruta)", "Energy snacks (nuts, bars, fruit)", "De quoi grignoter (fruits secs, barres, fruits)", "Qualcosa di energetico da sgranocchiare (frutta secca, barrette, frutta)"], ["L'activitat es pot modificar o anul·lar per meteorologia o per seguretat del grup; el guia decideix els canvis d'itinerari.", "La actividad se puede modificar o anular por meteorología o por seguridad del grupo; el guía decide los cambios de itinerario.", "The activity may be changed or cancelled because of the weather or for the group's safety; the guide decides any change of route.", "L'activité peut être modifiée ou annulée pour raison météo ou de sécurité du groupe ; le guide décide des changements d'itinéraire.", "L'attività può essere modificata o annullata per il meteo o per la sicurezza del gruppo; la guida decide i cambi di itinerario."], ["Si l'anul·lem nosaltres, retornem l'import íntegre o canviem de data.", "Si la anulamos nosotros, devolvemos el importe íntegro o cambiamos de fecha.", "If we cancel, we refund the full amount or change the date.", "Si nous annulons, nous remboursons l'intégralité ou changeons de date.", "Se annulliamo noi, rimborsiamo l'intero importo o cambiamo data."], ["Cal avisar de qualsevol problema de salut, al·lèrgia o lesió abans de la sortida.", "Hay que avisar de cualquier problema de salud, alergia o lesión antes de la salida.", "Please tell us about any health problem, allergy or injury before the outing.", "Merci de signaler tout problème de santé, allergie ou blessure avant la sortie.", "Va segnalato qualsiasi problema di salute, allergia o infortunio prima dell'uscita."], ["Farmaciola · manta tèrmica · frontal de recanvi · bateria externa · mapa i brúixola · xiulet · corda auxiliar curta", "Botiquín · manta térmica · frontal de recambio · batería externa · mapa y brújula · silbato · cuerda auxiliar corta", "First-aid kit · emergency blanket · spare headlamp · power bank · map and compass · whistle · short auxiliary rope", "Trousse de secours · couverture de survie · frontale de rechange · batterie externe · carte et boussole · sifflet · corde auxiliaire courte", "Kit di pronto soccorso · coperta termica · frontale di ricambio · batteria esterna · mappa e bussola · fischietto · corda ausiliaria corta"], ["Guia de muntanya", "Guía de montaña", "Mountain guide", "Accompagnateur en montagne", "Guida di montagna"], ["DVA (ARVA), pala i sonda per a cada persona", "DVA (ARVA), pala y sonda para cada persona", "Avalanche transceiver, shovel and probe for each person", "DVA, pelle et sonde pour chaque personne", "ARTVA, pala e sonda per ogni persona"], ["Crampons i piolet (segons condicions)", "Crampones y piolet (según condiciones)", "Crampons and ice axe (depending on conditions)", "Crampons et piolet (selon les conditions)", "Ramponi e piccozza (secondo le condizioni)"], ["Ulleres de sol de categoria 4 i màscara", "Gafas de sol de categoría 4 y máscara", "Category 4 sunglasses and goggles", "Lunettes de soleil de catégorie 4 et masque", "Occhiali da sole di categoria 4 e maschera"], ["Frontal amb piles", "Frontal con pilas", "Headlamp with spare batteries", "Lampe frontale avec piles", "Frontale con pile"]];
// el frontal només a les sortides de més d'un dia
if(DIES.length>1) F0.material+='\nFrontal amb piles';
const DIX=['ca','es','en','fr','it'].indexOf(window.LANG||'ca'), nrmL=t=>String(t).trim().replace(/\s+/g,' ').toLowerCase(), DEFM=new Map(); DEFL.forEach((r,i)=>r.forEach(v=>DEFM.set(nrmL(v),i)));
const defIdioma=l=>{ const i=DEFM.get(nrmL(l)); return i==null?l:DEFL[i][DIX<0?0:DIX]; };
const fx=()=>{ const o=Object.assign({},F0,RUTA.fitxa||{});
  if(o.trobLL&&!o.aparcLL){ o.aparcLL=o.trobLL; o.aparc=o.aparc||o.trobada||''; if(/maps\/search\/\?api=1&query=/.test(o.troburl||'')){ o.aparcurl=o.aparcurl||o.troburl; o.troburl=''; } o.trobLL=null; } if(DIES.length<2) o.material=String(o.material||'').split('\n').filter(l=>DEFM.get(nrmL(l))!==DEFL.length-1).join('\n');
  ['puntual','inclou','noinclou','material','menjar','condicions','grup','titulacio'].forEach(k=>{ if(typeof o[k]==='string') o[k]=o[k].split('\n').map(defIdioma).join('\n'); });
  // mode hivern: material de neu a la fitxa del client
  if(window.NEU&&NEU.actiu()){ const ls=String(o.material||'').split('\n').filter(l=>l.trim()); [DEFL.length-4,DEFL.length-3,DEFL.length-2].forEach(ix=>{ const w=DEFL[ix][DIX<0?0:DIX]; if(!ls.some(l=>nrmL(l)===nrmL(w))) ls.push(w); }); o.material=ls.join('\n'); }
  return o; };
const camps=[['empresa','Empresa'],['guia','Guia'],['gtel','Telèfon del guia'],['titulacio','Titulació'],['persones','Persones','number'],['preu','Preu per persona (€)','number'],
  ['trobada','Punt de trobada'],['troburl','Enllaç del punt de trobada (Google Maps)','url'],['htrobada','Hora de trobada','time'],['aparc','Aparcament (si és un altre lloc o per indicar on deixar el cotxe)'],['aparcurl','Enllaç de l\'aparcament (Google Maps)','url'],['nivell','Nivell (buit = automàtic)']];
const arees=[['puntual','Avís de puntualitat (surt destacat a la fitxa del client)'],['inclou','Inclou'],['noinclou','No inclou'],['material','Material personal'],['menjar','Menjar i aigua'],['condicions','Condicions i cancel·lació'],
  ['c1','Pla C1 · alternativa si no es pot fer la ruta (on, horaris, telèfons, reserves, logística)'],['c2','Pla C2 · segona alternativa'],['notes','Notes per al guia (només a la fitxa tècnica)'],['grup','Material de grup del guia']];

const sec=document.createElement('section'); sec.className='card'; sec.id='fitxes';
sec.innerHTML=`<h2>Fitxes de la ruta activa <b data-noi18n>${esc(RUTA.nom)}</b></h2>
<label class="camp">Nom de la ruta<input id="fx-nomruta" data-noi18n></label>
<p class="nota">Omple les dades i genera la fitxa del client (PDF d'una pàgina, per descarregar o compartir) i la fitxa tècnica del guia (s'obre a punt per imprimir o desar en PDF). La resta (trams, hores, plans B, meteo, telèfons) surt de la ruta.</p>
${camps.map(([k,l,t])=>`<label class="camp">${l}<input id="fx-${k}" ${t?`type="${t}"`:''} ${t==='number'?'min="0" step="any"':''}></label>`).join('')}
<div class="camp" style="margin:8px 0 4px">Imatge de capçalera de la fitxa del client <span class="nota">(si no en tries cap, l'app agafa la millor foto de la zona de Wikimedia Commons)</span></div>
<div id="fx-img-sel" class="nota"></div>
<label class="camp">Si la foto no hi cap sencera, què es manté <select id="fx-imgPos"><option value="dalt">La part de dalt</option><option value="mig">El mig</option><option value="baix">La part de baix</option></select></label>
<div class="botons"><button class="btn s" id="fx-img-bus">Buscar fotos de la zona</button><label class="btn s" style="text-align:center;cursor:pointer">Pujar una foto meva<input type="file" id="fx-img-up" accept="image/*" hidden></label><button class="btn s" id="fx-img-x">Sense imatge</button></div>
<div id="fx-img-ll" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0"></div>
<div id="fx-dest"></div>
<label class="chk"><input type="checkbox" id="fx-iva"> IVA inclòs al preu</label>
<label class="camp">IVA (%)<input id="fx-ivaPct" type="number" min="0" step="any"></label>
<div class="nota" id="fx-total" style="margin:4px 0 8px;font-weight:700"></div>
${arees.map(([k,l])=>`<label class="camp">${l}<textarea id="fx-${k}" rows="${k==='c1'||k==='c2'?4:3}" style="width:100%;font:inherit;padding:6px;border:1px solid #d9d3c6;border-radius:8px"></textarea></label>`).join('')}
<p class="nota">Una línia per element. Pla C: posa-hi horaris, telèfons, si cal reserva i com s'hi arriba.</p>
<div class="botons" style="margin-top:8px"><button class="btn t" id="fx-cli">Fitxa del client (PDF, 1 pàgina)</button><button class="btn t" id="fx-gui">Fitxa tècnica del guia</button><button class="btn s" id="fx-puja">Pujar les fitxes al repositori</button></div>
<pre class="log" id="fx-log"></pre>`;
// pestanya pròpia «📄 Fitxes»
const vfit=document.createElement('main'); vfit.id='vfit'; vfit.hidden=true; document.body.insertBefore(vfit,lib); vfit.appendChild(sec);
{ const nav=document.querySelector('nav.vistes'), bl=nav&&nav.querySelector('button[data-v="vlib"]');
  if(nav&&!nav.querySelector('[data-v="vfit"]')){ const b=document.createElement('button'); b.dataset.v='vfit'; b.innerHTML='<b>📄</b>Fitxes'; nav.insertBefore(b,bl?bl.nextSibling:null);
    b.onclick=()=>{ mostraVista('vfit'); const e=document.getElementById('vedit'); if(e) e.hidden=true; }; } }

// punts destacats de la fitxa del client: per defecte inici, punt més alt i final; el nom es pot reescriure (p. ex. P17_Cim del Paller)
const nomDest=w=>{ if(w.e) return w.e.replace(/^(P\d+[a-z]?) /,'$1_'); const n=(w.n||w.k).split(' · ').slice(1).join(' · '); return n&&n!==w.k?w.k+'_'+n:w.k; };
function destDefecte(){ const o={}; DIES.forEach(k=>{ const r=RUTES[k], wp=r.wp; let hi=wp[0]; wp.forEach(w=>{ if(r.pts[w.i][2]>r.pts[hi.i][2]) hi=w; });
  o[k]={}; [wp[0],hi,wp[wp.length-1]].forEach(w=>o[k][w.k]=nomDest(w)); }); return o; }
function pintaDest(){ const D=(RUTA.fitxa&&RUTA.fitxa.dest)||destDefecte();
  $('fx-dest').innerHTML=`<div class="camp" style="margin:6px 0">Punts destacats al mapa de la fitxa del client <span class="nota">(marca'ls i escriu el nom que vols que surti)</span></div>`+
    DIES.map((k,i)=>(DIES.length>1?`<p class="nota" style="font-weight:700;margin-top:6px">Dia ${i+1}</p>`:'')+RUTES[k].wp.map(w=>{ const on=D[k]&&D[k][w.k]!=null;
      return `<div style="display:flex;gap:6px;align-items:center;margin:3px 0"><input type="checkbox" class="fxd-c" data-dk="${k}" data-wk="${esc(w.k)}" ${on?'checked':''} style="width:20px;height:20px;flex:none">
        <input class="fxd-t" data-dk="${k}" data-wk="${esc(w.k)}" value="${esc(on?D[k][w.k]:nomDest(w))}" data-noi18n style="flex:1;min-width:0;padding:6px;border:1px solid #d9d3c6;border-radius:8px;font:inherit"><small class="nota" style="flex:none">${Math.round(RUTES[k].pts[w.i][2])} m</small></div>`; }).join('')).join(''); }
function llegeixDest(){ const o={}; document.querySelectorAll('#fx-dest .fxd-c').forEach(c=>{ const k=c.dataset.dk; o[k]=o[k]||{}; if(c.checked){ const t=document.querySelector(`#fx-dest .fxd-t[data-dk="${k}"][data-wk="${window.CSS.escape(c.dataset.wk)}"]`); o[k][c.dataset.wk]=(t&&t.value.trim())||c.dataset.wk; } }); return o; }
const llegeixF=()=>{ const o=fx(); camps.concat(arees).forEach(([k])=>{ const e=$('fx-'+k); o[k]=e.type==='number'?(+e.value||0):e.value; }); o.iva=$('fx-iva').checked; o.ivaPct=+$('fx-ivaPct').value||0; o.imgPos2=$('fx-imgPos').value||'dalt'; if($('fx-dest').children.length) o.dest=llegeixDest(); return o; };
const desaF=()=>{ RUTA.fitxa=llegeixF(); try{ const r=carregaRutaG(RUTA.id); if(r){ r.fitxa=RUTA.fitxa; desaRutaG(r); } }catch(e){} total(); };
const omple=()=>{ const o=fx(); camps.concat(arees).forEach(([k])=>$('fx-'+k).value=o[k]??''); $('fx-iva').checked=!!o.iva; $('fx-ivaPct').value=o.ivaPct; $('fx-imgPos').value=o.imgPos2||'dalt'; pintaDest(); total(); };
const eur=x=>x.toLocaleString(LC,{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
function preus(o){ const tot=o.preu*o.persones, b=o.iva?tot/(1+o.ivaPct/100):tot, iv=o.iva?tot-b:tot*o.ivaPct/100;
  return {tot:o.iva?tot:tot+iv,base:b,iv,pp:o.iva?o.preu:o.preu*(1+o.ivaPct/100)}; }
function total(){ const o=llegeixF(), p=preus(o); $('fx-total').textContent=`Total grup (${o.persones} pers.): ${eur(p.tot)} · base ${eur(p.base)} + IVA ${eur(p.iv)}`; }
$('fx-nomruta').value=RUTA.nom;
$('fx-nomruta').addEventListener('change',e=>{ e.stopPropagation(); const n=$('fx-nomruta').value.trim(); if(!n){ $('fx-nomruta').value=RUTA.nom; return; }
  try{ const r=carregaRutaG(RUTA.id); if(r){ r.repo=r.repo||slugRuta(r.nom); r.nom=n; if(r.publicada) r.nomLocal=n; desaRutaG(r); RUTA.repo=r.repo; } }catch(err){}
  RUTA.nom=n; $('nom-ruta').textContent=n; document.title='Petjada · '+n; sec.querySelector('h2 b').textContent=n; $('fx-log').textContent='Nom de la ruta canviat.'; });
sec.addEventListener('change',desaF); sec.addEventListener('input',total);
omple();

// ---------- punt de trobada: aparcaments a prop de l'inici de la ruta (OpenStreetMap) ----------
$('fx-troburl').placeholder='https://maps.app.goo.gl/…'; $('fx-aparcurl').placeholder='https://maps.app.goo.gl/…'; $('fx-aparcurl').closest('label').insertAdjacentHTML('afterend','<div class="botons" style="margin:2px 0 4px"><button class="btn s" id="fx-park">🅿️ Buscar aparcaments a prop de l\'inici</button></div><div id="fx-park-ll"></div><p class="nota" id="fx-park-sel"></p>');
function pintaTrobLL(){ const o=fx(), el=$('fx-park-sel'); if(!o.aparcLL){ el.innerHTML=''; return; }
  el.innerHTML=`🅿️ ${T('Coordenades de l\'aparcament')} (${o.aparcLL[0].toFixed(5)}, ${o.aparcLL[1].toFixed(5)}): <a href="${gm(o.aparcLL)}" target="_blank" rel="noopener">${T('veure-ho al mapa')}</a> · <a href="#" id="fx-park-x">${T('treure-les')}</a>`;
  $('fx-park-x').onclick=e=>{ e.preventDefault(); $('fx-aparcurl').value=''; RUTA.fitxa=Object.assign(llegeixF(),{aparcLL:null,trobLL:null}); desaF(); pintaTrobLL(); }; }
pintaTrobLL();
$('fx-park').onclick=async()=>{ const b=$('fx-park'), ll=$('fx-park-ll'), ini=RUTES[DIES[0]].pts[0], la=ini[0], lo=ini[1]; b.disabled=true; ll.innerHTML=`<p class="nota">${T('Buscant aparcaments…')}</p>`;
  const tipus={surface:'a l\'aire lliure',underground:'soterrani','multi-storey':'en altura',street_side:'al costat de la via',lane:'a la vora de la carretera',layby:'apartador'};
  const lg=window.LANG||'ca', pos=e=>e.lat!=null?[e.lat,e.lon]:e.center?[e.center.lat,e.center.lon]:null;
  let L=[], NEG=[];
  // aparcaments (també els de clients, per marcar-los) i negocis del voltant (restaurants, bars, hotels, botigues) per saber de qui és cada aparcament
  try{ const j=await ovQ(`[out:json][timeout:25];(nwr["amenity"="parking"](around:3000,${la},${lo});nwr["name"]["amenity"~"^(restaurant|bar|cafe|pub|fast_food)$"](around:3100,${la},${lo});nwr["name"]["tourism"~"^(hotel|guest_house|hostel|motel|camp_site|alpine_hut)$"](around:3100,${la},${lo});nwr["name"]["shop"](around:3100,${la},${lo}););out center tags;`,30000);
    (j.elements||[]).forEach(e=>{ const tg=e.tags||{}, p=pos(e); if(!p) return;
      if(tg.amenity==='parking') L.push({ll:p,nom:tg['name:'+lg]||tg.name||'',cap:tg.capacity||'',fee:tg.fee||'',acc:tg.access||'',tip:tg.parking||'',op:tg.operator||'',d:hav([la,lo],p)});
      else NEG.push({ll:p,nom:tg.name}); }); }catch(e){}
  // si Overpass no respon: Nominatim (dues maneres de preguntar) i Photon
  const dl=0.03, vb=`${lo-dl*1.4},${la+dl},${lo+dl*1.4},${la-dl}`;
  for(const u of [`https://nominatim.openstreetmap.org/search?format=jsonv2&q=%5Bparking%5D&viewbox=${vb}&bounded=1&limit=25&extratags=1&accept-language=${lg}`,`https://nominatim.openstreetmap.org/search?format=jsonv2&amenity=parking&viewbox=${vb}&bounded=1&limit=25&extratags=1&accept-language=${lg}`]){ if(L.length) break;
    try{ const r=await fetchT(u,15000); if(!r.ok) continue; L=((await r.json())||[]).filter(x=>!x.type||x.type==='parking'||x.category==='amenity').map(x=>{ const et=x.extratags||{}; return {ll:[+x.lat,+x.lon],nom:x.name||'',cap:et.capacity||'',fee:et.fee||'',acc:et.access||'',tip:et.parking||'',op:et.operator||'',d:hav([la,lo],[+x.lat,+x.lon])}; }).filter(x=>x.d<3000); }catch(e){} }
  if(!L.length) try{ const r=await fetchT(`https://photon.komoot.io/api/?q=parking&lat=${la}&lon=${lo}&osm_tag=amenity:parking&limit=15`,15000);
    L=(((await r.json())||{}).features||[]).map(f=>({ll:[f.geometry.coordinates[1],f.geometry.coordinates[0]],nom:(f.properties||{}).name||'',cap:'',fee:'',acc:'',tip:'',op:'',d:hav([la,lo],[f.geometry.coordinates[1],f.geometry.coordinates[0]])})).filter(x=>x.d<3000); }catch(e){}
  const gmP=`<p class="nota"><a href="https://www.google.com/maps/search/${encodeURIComponent(T('aparcament'))}/@${la.toFixed(5)},${lo.toFixed(5)},15z" target="_blank" rel="noopener">${T('🔎 Buscar aparcaments a Google Maps al voltant de l\'inici')}</a></p>`;
  // fora els privats; els de clients (accés de clients, nom o negoci al costat) es mostren però marcats i darrere
  L=L.filter(x=>!/^(private|no|permit|delivery|residents|employees|staff)$/.test(x.acc));
  const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\b(parking|aparcamiento|aparcament|park|aparcamento|parcheggio|estacionamiento|de|del|la|el|les|los|l|d)\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
  const RXN=/(restaurant|restaurante|ristorante|bar\b|cafe|cafeteria|hotel|hostal|hostel|mes[oó]n|venta\b|asador|bodega|pizzeria|camping|mercadona|lidl|aldi|carrefour|dia\b|eroski|consum|bonpreu|caprabo|supermerc|gasolinera|benzinera|casa\s)/i;
  const RXP=/(ayuntamiento|ajuntament|municipal|parque nacional|parc natural|parque natural|parc nacional|comunidad|generalitat|diputaci|consell|cabildo|p[uú]blic|gratuit)/i;
  L.forEach(x=>{ const nn=norm(x.nom), neg=NEG.find(n=>hav(n.ll,x.ll)<70&&(nn&&norm(n.nom)&&(nn.includes(norm(n.nom))||norm(n.nom).includes(nn))))||(!x.nom?NEG.find(n=>hav(n.ll,x.ll)<35):null);
    x.cli=x.acc==='customers'||(!!x.nom&&RXN.test(x.nom)&&!RXP.test(x.nom+' '+x.op))||!!neg; x.negoci=neg?neg.nom:'';
    x.pub=!x.cli&&(/^(yes|public|permissive)$/.test(x.acc)||RXP.test(x.op+' '+x.nom)||x.fee==='no');
    x.rank=x.d+(x.cli?500:0)-(x.pub?60:0)-(x.nom&&!x.cli?30:0)-((+x.cap||0)>=40?40:0); });
  // ordre: els públics i més propers primer; només es fusionen duplicats (mateix nom o un sense nom enganxat a un altre)
  L.sort((a,b)=>a.rank-b.rank); const S=[];
  L.forEach(x=>{ if(S.length>=8) return; const dup=S.some(y=>(x.nom&&y.nom&&norm(x.nom)===norm(y.nom)&&hav(x.ll,y.ll)<200)||(!x.nom&&hav(x.ll,y.ll)<40)); if(!dup) S.push(x); });
  if(!S.length){ ll.innerHTML=`<p class="nota">${T('No he trobat aparcaments a menys de 3 km de l\'inici a OpenStreetMap. Escriu el punt de trobada a mà.')}</p>`+gmP; b.disabled=false; return; }
  // als que no tenen nom, el carrer o el lloc on són (Nominatim, una consulta per segon)
  for(const x of S.filter(x=>!x.nom).slice(0,4)){ try{ const r=await (await fetchT(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&addressdetails=1&accept-language=${lg}&lat=${x.ll[0]}&lon=${x.ll[1]}`,10000)).json(); const a=r.address||{};
      x.lloc=[a.road||a.pedestrian||a.track||a.hamlet||a.neighbourhood||'',a.village||a.town||a.city||a.municipality||''].filter(Boolean).join(', '); }catch(e){} await new Promise(z=>setTimeout(z,1100)); }
  const dist=d=>d<1000?Math.round(d/10)*10+' m':(d/1000).toFixed(1).replace('.',',')+' km';
  const nomP=x=>(x.nom||T('Aparcament'))+(x.lloc?' ('+x.lloc+')':'');
  const etq=x=>x.cli?`<span style="color:#a05a00">🍽️ ${x.negoci?Tf('probablement només per a clients de {}',esc(x.negoci)):T('probablement només per a clients')}</span>`:x.pub?`<span style="color:#2e7d32">✅ ${T('públic')}</span>`:'';
  ll.innerHTML=`<p class="nota">${T('Aparcaments d\'OpenStreetMap a prop de l\'inici: primer els públics i els més propers; els de restaurants, hotels o botigues, al final. Toca\'n un per posar-lo com a punt de trobada (comprova\'l al reconeixement):')}</p>`+S.map((x,i)=>`<div style="display:flex;gap:6px;align-items:center;margin:4px 0"><button class="btn s" data-i="${i}" style="flex:1;text-align:left;margin:0"><b data-noi18n>🅿️ ${esc(nomP(x))}</b><br><small>${Tf('a {} de l\'inici',dist(x.d))}${x.cap?' · '+Tf('{} places',esc(x.cap)):''}${x.fee==='yes'?' · '+T('de pagament'):x.fee==='no'?' · '+T('gratuït'):''}${tipus[x.tip]?' · '+T(tipus[x.tip]):''}${etq(x)?' · '+etq(x):''}</small></button><a class="btn s" href="${gm(x.ll)}" target="_blank" rel="noopener" style="flex:none;margin:0;text-decoration:none">${T('Mapa')}</a></div>`).join('')+gmP;
  ll.querySelectorAll('button[data-i]').forEach(bt=>bt.onclick=()=>{ const x=S[+bt.dataset.i]; $('fx-aparc').value=nomP(x); $('fx-aparcurl').value=`https://www.google.com/maps/search/?api=1&query=${x.ll[0].toFixed(6)},${x.ll[1].toFixed(6)}`; RUTA.fitxa=Object.assign(llegeixF(),{aparcLL:[+x.ll[0].toFixed(6),+x.ll[1].toFixed(6)],trobLL:null}); desaF(); pintaTrobLL(); ll.innerHTML=''; $('fx-log').textContent=T('Aparcament posat. Si us trobeu en aquest aparcament, escriu-ne el nom també a «Punt de trobada»; si el deixes buit, la trobada serà a l\'inici de la ruta.'); });
  b.disabled=false; };

// ---------- imatge de capçalera: fotos lliures de Wikimedia Commons a prop de la ruta, o una foto pròpia ----------
const imgActual=()=>(RUTA.fitxa||{}).img; // {src (dataURL o URL), credit, titol} · {cap:true} = sense imatge
function desaImg(v){ RUTA.fitxa=Object.assign(llegeixF(),{img:v}); try{ const r=carregaRutaG(RUTA.id); if(r){ r.fitxa=RUTA.fitxa; desaRutaG(r); } }catch(e){ $('fx-log').textContent='No hi cap al mòbil: tria una foto més petita.'; } pintaImgSel(); }
function pintaImgSel(){ const v=imgActual(); $('fx-img-sel').innerHTML=!v?'Automàtica: la millor foto de la zona.':v.cap?'Sense imatge.':`<img src="${esc(v.thumb||v.src)}" style="width:100%;max-height:120px;object-fit:cover;border-radius:8px"><br>${esc(v.credit||'')}`; }
const netHTML=t=>{ const d=document.createElement('div'); d.innerHTML=t||''; return d.textContent.replace(/\s+/g,' ').trim(); };
async function fotosZona(){ const q=RUTES[DIES[0]], p=q.pts, P=[p[0],p[Math.floor(p.length/2)]]; let hi=p[0]; p.forEach(x=>{ if(x[2]>hi[2]) hi=x; }); P.push(hi);
  const vist=new Map();
  for(const c of P){ const u=`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggsnamespace=6&ggsradius=10000&ggslimit=40&ggscoord=${c[0].toFixed(5)}%7C${c[1].toFixed(5)}&prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&iiurlwidth=1600`;
    try{ const j=await (await fetchT(u,20000)).json(); Object.values((j.query||{}).pages||{}).forEach(pg=>{ const ii=(pg.imageinfo||[])[0]; if(!ii||vist.has(pg.title)) return;
      if(!/jpe?g/i.test(ii.mime)||ii.width<1200||ii.width<ii.height*1.25) return;
      if(/map|mapa|plànol|logo|escut|senyal|cartell|plaque|placa|interior|retaule|detall|detail/i.test(pg.title)) return;
      const m=ii.extmetadata||{}, art=netHTML((m.Artist||{}).value), lic=netHTML((m.LicenseShortName||{}).value);
      vist.set(pg.title,{titol:pg.title.replace(/^File:|\.[a-z]+$/gi,''),src:ii.thumburl||ii.url,thumb:ii.thumburl||ii.url,w:ii.width,h:ii.height,pag:ii.descriptionurl,
        credit:`Foto: ${art||'autor a Wikimedia Commons'} · ${lic||'llicència lliure'} · Wikimedia Commons`,
        punts:(ii.width>=2400?2:1)+(/paisat|vista|view|panor|serra|cingle|muntany|roca|cim|vall|bosc|landscape/i.test(pg.title)?2:0)-(/esglési|church|ermita|casa|mas |pont|carrer/i.test(pg.title)?1:0)}); }); }catch(e){} }
  return [...vist.values()].sort((a,b)=>b.punts-a.punts).slice(0,9); }
async function aDataURL(u){ try{ const r=await fetchT(u,25000,{mode:'cors'}); if(!r.ok) return u; const b=await r.blob(); return await new Promise(res=>{ const f=new FileReader(); f.onload=()=>res(f.result); f.onerror=()=>res(u); f.readAsDataURL(b); }); }catch(e){ return u; } }
async function imgCapcalera(){ let v=imgActual(); if(v&&v.cap) return null;
  if(!v){ if(!navigator.onLine) return null; const L=await fotosZona(); if(!L.length) return null; v=L[0]; }
  return {src:/^data:/.test(v.src)?v.src:await aDataURL(v.src),credit:v.credit||''}; }
$('fx-img-bus').onclick=async()=>{ const el=$('fx-img-ll'); el.innerHTML='<p class="nota">Buscant fotos…</p>'; const L=await fotosZona();
  el.innerHTML=L.length?L.map((f,i)=>`<img src="${esc(f.thumb)}" data-i="${i}" title="${esc(f.titol)}" style="width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:6px;cursor:pointer">`).join(''):'<p class="nota">No he trobat fotos apaïsades a prop (cal cobertura). Pots pujar-ne una de teva.</p>';
  el.querySelectorAll('img').forEach(im=>im.onclick=()=>{ desaImg(L[+im.dataset.i]); el.innerHTML=''; }); };
$('fx-img-x').onclick=()=>desaImg({cap:true});
$('fx-img-up').onchange=async()=>{ const f=$('fx-img-up').files[0]; if(!f) return; const src=await llegeixImatge(f,1600,0.82); desaImg({src,thumb:src,credit:'Foto: '+(llegeixF().empresa||'Petjada'),propia:true}); };
pintaImgSel();
$('fx-imgPos').onchange=()=>desaF();

// ---------- dades de la ruta per dia ----------
const f1=x=>x.toFixed(1).replace('.',','), f2=x=>x.toFixed(2).replace('.',',');
const nomP=w=>(w.n||w.k).split(' · ').slice(1).join(' · ')||w.n||w.k;
const esP=w=>/^P\d+[a-z]?$/.test(w.k); // amb nom posat per l'usuari a un punt sense codi P, només el nom
const kW=w=>w.e&&!esP(w)?'':w.k, nW=w=>w.e&&!esP(w)?w.e:nomP(w);
function dadesDia(k,idx){ const keep=dia, keepR=R, q=prepara(k); dia=k; R=q;
  try{ const d=RUTA.dies[idx], data=d.data||'', base=new Date((data||new Date().toISOString().slice(0,10))+'T'+(d.sortida||'09:00')+':00');
    let acc=0; const rows=q.wp.map((w,j)=>{ if(j>0) acc+=q.trams[j-1].h; const hp=paradesEntre(0,w.i), t=new Date(+base+(acc+hp)*3600e3);
      const P=(paradesDia()[w.k]||{}); return {w,j,alt:q.p[w.i][2],km:q.cd[w.i]/1000,up:q.cu[w.i],dn:q.cn[w.i],acc,t,lim:j?new Date(limitEn(w.i,+base)):null,par:+P.m||0,part:P.t||'',tr:j?q.trams[j-1]:null}; });
    const h=horesEntre(0,q.n-1), hp=paradesEntre(0,q.n-1);
    let zmax=-1e9; q.p.forEach(p=>zmax=Math.max(zmax,p[2]));
    const sol=data?solHores(data,q.p[0][0],q.p[0][1]):null;
    const N=q.n-1, pb=q.pb.map(b=>{ const km=b.bd[b.m-1]/1000, up=b.bu[b.m-1], dn=b.bn[b.m-1], hB=hores(km,up,dn);
      // comparació amb el pla A: des del punt on surt el B fins al final, i la ruta sencera
      const hA0=horesEntre(0,b.ia), kA0=q.cd[b.ia]/1000, uA0=q.cu[b.ia], nA0=q.cn[b.ia];
      const rj=b.ib!=null&&b.ib<N, hRest=rj?horesEntre(b.ib,N):0, kRest=rj?(q.cd[N]-q.cd[b.ib])/1000:0, uRest=rj?q.cu[N]-q.cu[b.ib]:0, nRest=rj?q.cn[N]-q.cn[b.ib]:0;
      const dB={km:km+kRest,up:up+uRest,dn:dn+nRest,h:hB+hRest}, dA={km:(q.cd[N]-q.cd[b.ia])/1000,up:q.cu[N]-q.cu[b.ia],dn:q.cn[N]-q.cn[b.ia],h:horesEntre(b.ia,N)};
      const tot={km:kA0+dB.km,up:uA0+dB.up,dn:nA0+dB.dn,h:hA0+dB.h}, pP=paradesEntre(0,b.ia), pas=new Date(+base+(hA0+pP)*3600e3);
      return {b,km,up,dn,h:hB,de:q.wp.reduce((a,w)=>w.i<=b.ia?w:a,q.wp[0]),rj,dB,dA,tot,pas,arr:new Date(+pas+(dB.h+5/60)*3600e3),arrA:new Date(+pas+(dA.h+paradesEntre(b.ia,N))*3600e3)}; });
    const ap=aplus().map(a=>({a,...aplusInfo(a,+base)}));
    return {d,q,data,base,rows,h,hp,ap,km:q.cd[q.n-1]/1000,up:q.cu[q.n-1],dn:q.cn[q.n-1],zmax,zmin:Math.min(...q.p.map(p=>p[2])),sol,pb,arr:rows[rows.length-1].t,obj:d.objectiu||'17:00',dk:k,idx};
  } finally { dia=keep; R=keepR; } }
const totsDies=()=>DIES.map((k,i)=>dadesDia(k,i));
function nivellAuto(D){ const km=D.reduce((a,x)=>a+x.km,0)/D.length, up=D.reduce((a,x)=>a+x.up,0)/D.length, h=D.reduce((a,x)=>a+x.h,0)/D.length;
  return T(h<=3.5&&up<=500?'Fàcil':h<=5.5&&up<=900?'Moderat':h<=7.5&&up<=1300?'Exigent':'Molt exigent'); }
const dataLlarga=s=>s?new Date(s+'T12:00').toLocaleDateString(LC,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):T('data per concretar');
const llista=t=>`<ul data-noi18n>${String(t||'').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>`<li>${esc(x.replace(/^[-•·]\s*/,''))}</li>`).join('')}</ul>`;
const par=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>`<p data-noi18n>${esc(x)}</p>`).join('');

// ---------- dibuixos (SVG, sense mapes de fons: funciona sense cobertura) ----------
function svgPerfil(D,ds){ // etiquetes a dalt, en files, sense trepitjar-se; línia de guia fins al punt del perfil
  const q=D.q, W=720, L=q.cd[q.n-1], zx=D.zmax, zn=D.zmin, dz=Math.max(50,zx-zn), FS=11, CW=FS*(ds?0.6:0.56), PL=34, PR=10;
  const pts=q.wp.filter(w=>!ds||ds[w.k]!=null).map(w=>({w,x:PL+(q.cd[w.i]/L)*(W-PL-PR),z:q.p[w.i][2],t:ds?(ds[w.k].length>34?ds[w.k].slice(0,33)+'…':ds[w.k]):TX(w.k)}));
  const files=[]; pts.forEach(p=>{ const w=p.t.length*CW+8; let x0=Math.max(2,Math.min(W-2-w,p.x-w/2)); p.x0=x0; p.w=w;
    let r=0; while(files[r]&&files[r].some(([a,b])=>x0<b+6&&x0+w>a-6)) r++; (files[r]=files[r]||[]).push([x0,x0+w]); p.r=r; });
  const NR=Math.max(1,files.length), TOP=NR*(FS+6)+8, HP=120, H=TOP+HP+26, base=TOP+HP;
  const X=d=>(PL+(d/L)*(W-PL-PR)), Y=z=>(base-((z-zn)/dz)*(HP-10));
  let g=`<svg viewBox="0 0 ${W} ${H}" class="perfil"><polygon points="${X(0).toFixed(1)},${base} ${q.p.map((p,i)=>X(q.cd[i]).toFixed(1)+','+Y(p[2]).toFixed(1)).join(' ')} ${X(L).toFixed(1)},${base}" fill="#e7dcc4" stroke="#7a1f1f" stroke-width="1.6"/>`;
  g+=`<text x="${PL-4}" y="${(Y(zx)+4).toFixed(1)}" font-size="10" text-anchor="end" fill="#555">${Math.round(zx)}</text><text x="${PL-4}" y="${base}" font-size="10" text-anchor="end" fill="#555">${Math.round(zn)}</text>`;
  const pas=L>15000?5:L>6000?2:1; for(let k=0;k*1000<=L;k+=pas){ const x=X(k*1000).toFixed(1); g+=`<line x1="${x}" y1="${base}" x2="${x}" y2="${base+4}" stroke="#555"/><text x="${x}" y="${base+16}" font-size="10" text-anchor="middle" fill="#555">${k} km</text>`; }
  pts.forEach(p=>{ const ty=8+p.r*(FS+6)+FS, cx=Math.min(Math.max(p.x,p.x0+4),p.x0+p.w-4);
    g+=`<line x1="${p.x.toFixed(1)}" y1="${Y(p.z).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${ty+3}" stroke="#888" stroke-width=".8" stroke-dasharray="2 2"/><circle cx="${p.x.toFixed(1)}" cy="${Y(p.z).toFixed(1)}" r="2.6" fill="#7a1f1f"/>`+
      `<text x="${(p.x0+4).toFixed(1)}" y="${ty}" font-size="${FS}" font-family="Arial,sans-serif" font-weight="${ds?700:400}" fill="#222" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(p.t)}</text>`; });
  return g+'</svg>'; }

// ---------- mapa topogràfic de l'app (ICGC a Catalunya, IGN MTN a la resta), amb les teselles incrustades ----------
function capaTopo(){ const P=paisRuta(), L=P.mapes.map(id=>MAPES.find(m=>m.id===id)).find(m=>m&&m.cors&&m.id!=='pnoa'&&m.id!=='esriimg')||MAPES.find(m=>m.id==='otm');
  const at={icgc:'Mapa topogràfic © Institut Cartogràfic i Geològic de Catalunya (CC BY 4.0)',mtn:'Mapa topogràfic © IGN · MTN'}[L.id]||('Mapa '+L.attr);
  return {url:L.url,zmax:Math.min(16,L.zmax||16),attr:at}; }
const TSRC=new Map();
async function tileSrc(u){ if(TSRC.has(u)) return TSRC.get(u); let s=u;
  try{ const r=await fetchT(u+(u.includes('?')?'&':'?')+'pjf=1',15000,{mode:'cors',cache:'no-store'}); if(r.ok){ const b=await r.blob(); s=await new Promise(res=>{ const f=new FileReader(); f.onload=()=>res(f.result); f.onerror=()=>res(u); f.readAsDataURL(b); }); } }catch(e){}
  TSRC.set(u,s); return s; }
async function mapaTopo(D,o){ const L=capaTopo(), tr=[D.q.p].concat(o.pb?D.pb.map(x=>x.b.pts):[]).concat(o.ap===false?[]:D.ap.map(x=>x.a.pts));
  let la0=90,la1=-90,lo0=180,lo1=-180; tr.forEach(t=>t.forEach(p=>{ la0=Math.min(la0,p[0]); la1=Math.max(la1,p[0]); lo0=Math.min(lo0,p[1]); lo1=Math.max(lo1,p[1]); }));
  let z=L.zmax, A, B; for(;z>9;z--){ A=wpx(la1,lo0,z); B=wpx(la0,lo1,z); if(B[0]-A[0]<=1400&&B[1]-A[1]<=1500) break; }
  const bw=B[0]-A[0], bh=B[1]-A[1], mg=70; let Fw=Math.max(bw+2*mg,700), Fh=bh+2*mg;
  if(o.ratio){ if(Fh/Fw<o.ratio) Fh=Fw*o.ratio; else Fw=Fh/o.ratio; }
  else { if(Fh<0.62*Fw) Fh=0.62*Fw; const mR=o.maxR||1.0; if(Fh>mR*Fw) Fw=Fh/mR; }
  const cx=(A[0]+B[0])/2, cy=(A[1]+B[1])/2, x0=cx-Fw/2, y0=cy-Fh/2, u=Fw/700, P=(la,lo)=>{ const q=wpx(la,lo,z); return [(q[0]-x0).toFixed(1),(q[1]-y0).toFixed(1)]; };
  const T=[]; for(let ty=Math.floor(y0/256); ty<=Math.floor((y0+Fh)/256); ty++) for(let tx=Math.floor(x0/256); tx<=Math.floor((x0+Fw)/256); tx++) T.push({tx,ty,u:L.url.replace('{z}',z).replace('{x}',tx).replace('{y}',ty)});
  const srcs=await Promise.all(T.map(t=>tileSrc(t.u)));
  const pc=(v,d)=>(v/d*100).toFixed(4)+'%';
  let h=`<div class="topo" style="aspect-ratio:${Fw.toFixed(0)}/${Fh.toFixed(0)}">`+T.map((t,i)=>`<img src="${srcs[i]}" alt="" style="left:${pc(t.tx*256-x0,Fw)};top:${pc(t.ty*256-y0,Fh)};width:${pc(256.6,Fw)};height:${pc(256.6,Fh)}">`).join('');
  const pl=(pts,st)=>`<polyline points="${pts.map(p=>P(p[0],p[1]).join(',')).join(' ')}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${st}/>`;
  const txt=(x,y,t,c,sz,anc)=>`<text x="${x}" y="${y}" font-size="${(sz*u).toFixed(1)}" font-family="Arial,sans-serif" font-weight="700" fill="${c}" stroke="#fff" stroke-width="${(3.2*u).toFixed(1)}" paint-order="stroke" text-anchor="${anc||'start'}">${esc(t)}</text>`;
  let g=`<svg viewBox="0 0 ${Fw.toFixed(0)} ${Fh.toFixed(0)}">`;
  if(o.pb) D.pb.forEach(x=>{ g+=pl(x.b.pts,`stroke="#fff" stroke-width="${(6*u).toFixed(1)}" opacity=".8"`)+pl(x.b.pts,`stroke="#C55A11" stroke-width="${(3.2*u).toFixed(1)}" stroke-dasharray="${(9*u).toFixed(1)} ${(6*u).toFixed(1)}"`);
    const m=x.b.pts[Math.floor(x.b.pts.length/2)], [mx,my]=P(m[0],m[1]); g+=txt(+mx+6*u,+my,x.b.id,'#C55A11',13); });
  (o.ap===false?[]:D.ap).forEach(x=>{ g+=pl(x.a.pts,`stroke="#fff" stroke-width="${(6*u).toFixed(1)}" opacity=".8"`)+pl(x.a.pts,`stroke="#2e8b57" stroke-width="${(3.6*u).toFixed(1)}" stroke-dasharray="${(2*u).toFixed(1)} ${(6*u).toFixed(1)}"`);
    const m=x.a.pts[Math.floor(x.a.pts.length/2)], [mx,my]=P(m[0],m[1]); g+=txt(+mx+6*u,+my,x.a.id,'#2e8b57',13); });
  g+=pl(D.q.p,`stroke="#fff" stroke-width="${(8*u).toFixed(1)}" opacity=".85"`)+pl(D.q.p,`stroke="#b3171d" stroke-width="${(4*u).toFixed(1)}"`);
  // marques: les que cauen gairebé al mateix lloc (p. ex. inici i final) s'ajunten en una sola etiqueta
  const MK=[]; (o.dest?Object.entries(o.dest).map(([k,l])=>[D.q.wp.find(x=>x.k===k),l]).filter(x=>x[0]):D.q.wp.map(w=>[w,TX(w.k)])).forEach(([w,l])=>{
    const p=D.q.p[w.i], [x,y]=P(p[0],p[1]), m=MK.find(m=>Math.hypot(m.x-x,m.y-y)<26*u); if(m) m.l.push(l); else MK.push({x:+x,y:+y,l:[l]}); });
  const gran=!!o.dest;
  MK.forEach(m=>{ const t=m.l.join(' / '), dr=m.x>Fw*0.62; g+=`<circle cx="${m.x}" cy="${m.y}" r="${((gran?7:5)*u).toFixed(1)}" fill="#fff" stroke="#222" stroke-width="${(2.2*u).toFixed(1)}"/>`+
    txt(m.x+(dr?-9:9)*u,m.y-7*u,t,'#222',gran?13.5:11,dr?'end':'start'); });
  const lat=(la0+la1)/2, mpp=156543.03*Math.cos(lat*Math.PI/180)/2**z, nice=[250,500,1000,2000,5000].find(v=>v/mpp>=Fw*0.14)||5000, bl=nice/mpp, bx=Fw-24*u-bl, by=Fh-22*u;
  g+=`<rect x="${(bx-8*u).toFixed(1)}" y="${(by-24*u).toFixed(1)}" width="${(bl+16*u).toFixed(1)}" height="${(34*u).toFixed(1)}" fill="#fff" opacity=".85" rx="${(4*u).toFixed(1)}"/><rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${(bl/2).toFixed(1)}" height="${(5*u).toFixed(1)}" fill="#222"/><rect x="${(bx+bl/2).toFixed(1)}" y="${by.toFixed(1)}" width="${(bl/2).toFixed(1)}" height="${(5*u).toFixed(1)}" fill="#fff" stroke="#222" stroke-width="${u.toFixed(1)}"/>`+
    `<text x="${(bx+bl/2).toFixed(1)}" y="${(by-7*u).toFixed(1)}" font-size="${(11*u).toFixed(1)}" font-family="Arial" text-anchor="middle">${nice>=1000?nice/1000+' km':nice+' m'}</text>`;
  g+=`<g transform="translate(${(26*u).toFixed(1)},${(30*u).toFixed(1)})"><circle r="${(17*u).toFixed(1)}" fill="#fff" opacity=".85"/><path d="M0,${(-13*u).toFixed(1)} L${(6*u).toFixed(1)},${(7*u).toFixed(1)} L0,${(3*u).toFixed(1)} L${(-6*u).toFixed(1)},${(7*u).toFixed(1)} Z" fill="#222"/><text y="${(-19*u).toFixed(1)}" font-size="${(11*u).toFixed(1)}" font-family="Arial" font-weight="700" text-anchor="middle">N</text></g>`;
  h+=g+'</svg></div>';
  return h+`<p class="nota">${L.attr}. Escala gràfica a baix a la dreta.${o.pb?' Track en vermell, plans B en taronja discontinu.':''}${D.ap.length&&o.ap!==false?' Ampliació opcional (A+) en verd puntejat.':''}</p>`; }

// ---------- meteo per punt (si s'ha consultat a la pestanya Meteo) ----------
function taulaMeteo(D,dest){ if(typeof MPAS==='undefined'||!MPAS) return '<p class="nota">'+NT(T('Previsió per punts no consultada: obre la pestanya Meteo de l\'app amb cobertura i torna a generar la fitxa.'))+'</p>';
  let n=0, h=`<table class="t"><thead><tr><th>Punt</th><th>Hora</th><th>Cel</th><th>T (sens.)</th><th>Vent / ratxa km/h</th><th>Pluja</th></tr></thead><tbody>`;
  D.rows.forEach(r=>{ if(dest&&dest[r.w.k]==null) return; const m=metPunt(D.dk,r.w.k,+r.t); if(!m) return; n++;
    const dir=ventDir(m.wd); h+=`<tr><td>${esc(dest?dest[r.w.k]:(kW(r.w)+' '+nW(r.w)).trim())}</td><td>${rel(r.t)}</td><td>${T(WMO[m.code]||'')}${m.sn?' ❄':''}</td><td>${tC(m.t)} (${tC(m.at)}) °C</td><td>${dir?dir.c+' ':''}${Math.round(m.ws)} / ${Math.round(m.wg)}</td><td>${m.pp??0} %${m.pr>=0.1?' · '+m.pr.toFixed(1)+' mm':''}</td></tr>`; });
  if(!n) return '<p class="nota">'+NT(T('Encara massa lluny per a la previsió per hores (arriba a uns 15 dies): torna a generar la fitxa uns dies abans.'))+'</p>';
  return h+`</tbody></table><p class="nota">${NT(Tf("Previsió Open-Meteo a la coordenada i l'alçada de cada punt, per a l'hora de pas prevista · consultada el {}.",new Date(MPAS.ts).toLocaleString(LC,{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})))}</p>`; }

// ---------- meteo del dia per al client (sense punts ni hores): resum de la jornada ----------
function meteoDia(x){ if(typeof MET==='undefined'||!MET||!MET.pts) return null;
  const h0=Math.max(0,hora(x.d.sortida||'09:00')-1), h1=Math.min(23,hora(x.obj||'17:00')+1);
  const A={t:[],at:[],ws:[],wg:[],pp:[],code:[]}; const mm=[];
  MET.pts.forEach(pt=>{ const H=pt.h; if(!H||!H.time) return; let sum=0, n=0;
    H.time.forEach((t,i)=>{ if(t.slice(0,10)!==x.data) return; const hh=+t.slice(11,13); if(hh<h0||hh>h1) return; n++;
      A.t.push(H.temperature_2m[i]); A.at.push(H.apparent_temperature[i]); A.ws.push(H.wind_speed_10m[i]); A.wg.push(H.wind_gusts_10m[i]); A.pp.push(H.precipitation_probability[i]); A.code.push(H.weather_code[i]); sum+=H.precipitation[i]||0; });
    if(n) mm.push(sum); });
  if(!A.t.length) return null;
  const mn=a=>Math.min(...a.filter(v=>v!=null)), mx=a=>Math.max(...a.filter(v=>v!=null));
  const f={}; A.code.forEach(c=>f[c]=(f[c]||0)+1); const cel=+Object.entries(f).sort((a,b)=>b[1]-a[1])[0][0];
  return {cel:WMO[cel]||'',tmin:mn(A.t),tmax:mx(A.t),at:mn(A.at),ws:mx(A.ws),wg:mx(A.wg),mm:Math.max(...mm),pp:mx(A.pp),h0,h1}; }
function meteoClient(D){ const L=D.map(x=>({x,m:meteoDia(x)}));
  if(!L.some(y=>y.m)) return '<p>'+T('Revisarem la previsió la setmana abans, tres dies abans i el mateix matí, i us la farem arribar. Si el temps no acompanya, farem un pla alternatiu.')+'</p>';
  const z=D.flatMap(x=>[x.zmin,x.zmax]);
  return `<table class="t"><thead><tr>${D.length>1?'<th>'+T('Dia')+'</th>':''}<th>${T('Cel')}</th><th>${T('Temp. mín / màx')}</th><th>${T('Sensació mín.')}</th><th>${T('Vent')}</th><th>${T('Ratxes')}</th><th>${T('Pluja')}</th></tr></thead><tbody>`+
    L.map(({x,m})=>m?`<tr>${D.length>1?`<td>${new Date(x.data+'T12:00').toLocaleDateString(LC,{weekday:'short',day:'numeric'})}</td>`:''}<td>${esc(T(m.cel))}</td><td><b>${Math.round(m.tmin)} / ${Math.round(m.tmax)} °C</b></td><td>${Math.round(m.at)} °C</td><td>${Tf('fins a {} km/h',Math.round(m.ws))}</td><td>${Tf('fins a {} km/h',Math.round(m.wg))}</td><td>${m.mm.toFixed(1).replace('.',',')} mm · ${m.pp??0} %</td></tr>`
      :`<tr>${D.length>1?`<td>${esc(x.data)}</td>`:''}<td colspan="6">${T('encara massa lluny per a la previsió')}</td></tr>`).join('')+
    `</tbody></table><p class="nota">${Tf('Previsió per a la jornada a la zona de la ruta (entre {} i {} m d\'altitud), consultada el {} (Open-Meteo). La tornarem a revisar abans de sortir: si el temps no acompanya, farem un pla alternatiu.',Math.round(Math.min(...z)),Math.round(Math.max(...z)),new Date(MET.ts).toLocaleString(LC,{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}))}</p>`; }

// ---------- documents ----------
const CSS=`@page{size:A4;margin:12mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:10.5pt/1.4 "Segoe UI",Roboto,Arial,sans-serif;color:#222;margin:0;padding:12px;max-width:820px;margin:auto}
h1{font-size:20pt;margin:0;color:#fff}h2{font-size:13pt;color:#7a1f1f;border-bottom:2px solid #7a1f1f;margin:16px 0 6px;padding-bottom:2px}h3{font-size:11pt;margin:10px 0 4px}
.cap{background:#2f3e2c;color:#f3ead7;padding:12px 16px;border-radius:8px;display:flex;justify-content:space-between;align-items:flex-end;gap:10px}.cap small{opacity:.85}.cap .em{font-weight:800;letter-spacing:.06em;text-transform:uppercase}.cap.foto{min-height:62mm;background-size:cover;background-position:center;padding:16px 18px;text-shadow:0 1px 3px rgba(0,0,0,.6)}.cap.foto h1{font-size:24pt}.cap>div:last-child{white-space:nowrap}
.kv{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}.kv div{background:#f4efe3;border-radius:6px;padding:6px 8px}.kv b{display:block;font-size:12.5pt}.kv span{font-size:8.5pt;color:#555}
.dues{display:grid;grid-template-columns:1fr 1fr;gap:14px}ul{margin:4px 0;padding-left:18px}li{margin:1px 0}p{margin:3px 0}
table.t{width:100%;border-collapse:collapse;font-size:9pt;margin:4px 0}table.t th{background:#2f3e2c;color:#fff;font-weight:600;padding:3px 4px;text-align:left}table.t td{border-bottom:1px solid #ddd;padding:3px 4px;vertical-align:top}table.t tr:nth-child(even) td{background:#faf7f0}
.nota{font-size:8.5pt;color:#555}.caixa{border:1.5px solid #7a1f1f;border-radius:8px;padding:8px 10px;margin:8px 0}.alerta{background:#fbeee6;border-color:#C55A11}
svg{width:100%;height:auto;display:block;margin:4px 0}.wpt{font:9px sans-serif;fill:#222}.pbt{font:bold 10px sans-serif;fill:#C55A11}.nord{font:bold 12px sans-serif}
.bt{position:fixed;right:12px;top:12px;background:#7a1f1f;color:#fff;border:0;border-radius:8px;padding:10px 14px;font-weight:700}
.topo{position:relative;overflow:hidden;border:1px solid #888;border-radius:6px;margin:6px 0 2px;background:#eee}.topo img{position:absolute;display:block;max-width:none}.topo svg{position:absolute;left:0;top:0;width:100%;height:100%;margin:0}
.capf{position:relative;border-radius:8px;overflow:hidden;background:#2f3e2c}.capf>img{width:100%;display:block}.capt{position:absolute;left:0;right:0;top:0;padding:14px 18px 40px;display:flex;justify-content:space-between;gap:10px;color:#f3ead7;background:linear-gradient(180deg,rgba(10,14,9,.62),rgba(10,14,9,0));text-shadow:0 1px 3px rgba(0,0,0,.6)}.capt h1{font-size:22pt}.capt .em{font-weight:800;letter-spacing:.06em;text-transform:uppercase}.capt>div:last-child{white-space:nowrap}.kvo{position:absolute;left:0;right:0;bottom:0;margin:0;padding:8px;background:rgba(20,28,18,.28);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}.kvo div{background:rgba(255,255,255,.86)}@media(max-width:560px){.kvo{position:static;background:#f4efe3;backdrop-filter:none}}
.dest{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.dest span{background:#f4efe3;border-radius:6px;padding:4px 8px;font-size:9.5pt}.gpxl{margin:6px 0}.gpxl a{display:inline-block;background:#2f3e2c;color:#fff;text-decoration:none;padding:6px 12px;border-radius:6px;font-weight:700}.salt{break-before:page}.tel td:nth-child(2){white-space:nowrap;font-weight:700}@media print{.bt{display:none}body{padding:0}h2,h3{break-after:avoid}table,svg,.caixa,.topo{break-inside:avoid}}`;
function trCos(cos){ if(!window.t||(window.LANG||'ca')==='ca') return cos; const tp=document.createElement('template'); tp.innerHTML=cos;
  const w=document.createTreeWalker(tp.content,NodeFilter.SHOW_TEXT); let n; while(n=w.nextNode()){ const p=n.parentElement; if(!p||p.closest('svg,script,style,[data-noi18n]')) continue; const v=T(n.nodeValue); if(v!==n.nodeValue) n.nodeValue=v; }
  return tp.innerHTML; }
const doc=(t,cos)=>`<!DOCTYPE html><html lang="${window.LANG||'ca'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t)}</title><style>${CSS}</style></head><body><button class="bt" onclick="print()">${T('Imprimir / PDF')}</button>${cos}</body></html>`;

const destDe=(o,x)=>{ const d=((o.dest||destDefecte())[x.dk])||{}; return Object.fromEntries(Object.entries(d).map(([k,v])=>[k,v==null?v:TX(v)])); };
// enllaç per descarregar el track (GPX dins la mateixa fitxa: funciona sense connexió i quan la fitxa es comparteix)
function gpxLink(D,guia){ const multi=D.length>1, trks=[], wps=[];
  D.forEach(x=>{ const pre=multi?'Dia '+(x.idx+1)+' · ':''; trks.push({nom:pre+x.d.titol+' · pla A',pts:x.q.p,tipus:'pla A'});
    if(guia){ x.pb.forEach(y=>trks.push({nom:pre+'Pla '+y.b.id+(y.b.nom?' · '+y.b.nom:''),pts:y.b.pts,tipus:'pla B'})); x.ap.forEach(y=>trks.push({nom:pre+'Pla '+y.a.id+' · '+y.a.nom,pts:y.a.pts,tipus:'pla A+'})); }
    wpsDia(RUTES[x.dk]).forEach(w=>wps.push(multi?{...w,nom:'D'+(x.idx+1)+' '+w.nom}:w)); });
  const txt=gpxText(RUTA.nom,trks,wps), fn=slugRuta(RUTA.nom)+(guia?'_guia':'')+'.gpx';
  return `<p class="gpxl"><a href="data:application/gpx+xml;charset=utf-8,${encodeURIComponent(txt)}" download="${fn}">${T('⬇ Descarregar el track (GPX)')}</a> <span class="nota">${T(guia?'pla A, plans B i A+, amb els punts de pas com a waypoints':'amb els punts de pas com a waypoints')} · ${T('per a TwoNav, Wikiloc, Komoot…')}</span></p>`; }
const infoD=x=>`${f1(x.km)} km · +${Math.round(x.up)} / −${Math.round(x.dn)} m · ${Tf('{} de marxa',hm0(x.h))}${x.hp?' + '+Tf('{} de parades',hm0(x.hp)):''} · ${Tf('punt més alt {} m',Math.round(x.zmax))}${x.sol?' · '+Tf('posta de sol {}',x.sol.posta):''}`;
async function fitxaClient(){ const o=llegeixF(), D=totsDies(), p=preus(o), niv=T(o.nivell||nivellAuto(D)), d0=D[0], ini=d0.q.p[0], IM=await imgCapcalera();
  const TI=trobInfo(o,ini), maps=TI.u, propi=TI.propi, AU=aparcU(o);
  const kvH=`<div><span>${T('Trobada')}</span><b>${esc(o.htrobada||'—')}</b></div><div><span>${T('Sortida a peu')}</span><b>${esc(d0.d.sortida||'09:00')}</b></div><div><span>${T('Durada aprox.')}</span><b>${hm0(D.reduce((a,x)=>a+x.h+x.hp,0))}</b></div><div><span>${T('Grup')}</span><b>${Tf('fins a {} pers.',o.persones)}</b></div>
    <div><span>${T('Distància')}</span><b>${f1(D.reduce((a,x)=>a+x.km,0))} km</b></div><div><span>${T('Desnivell')}</span><b>+${Math.round(D.reduce((a,x)=>a+x.up,0))} / −${Math.round(D.reduce((a,x)=>a+x.dn,0))} m</b></div><div><span>${T('Temps de marxa')}</span><b>${hm0(D.reduce((a,x)=>a+x.h,0))}</b></div><div><span>${T('Nivell')}</span><b>${esc(niv)}</b></div>`;
  const capT=`<div><div class="em">${N(o.empresa)}</div><h1>${N(RUTA.nom)}</h1><small>${D.map(x=>dataLlarga(x.data)).join(' · ')}</small></div><div style="text-align:right"><b>${Tf('{} € / persona',esc(String(o.preu).replace('.',',')))}</b><br><small>${o.iva?T('IVA inclòs'):Tf('+ IVA ({} %)',o.ivaPct)}</small></div>`;
  // amb foto: la foto sencera, el títol a dalt i les dades clau a sobre de la part de baix, desenfocada
  let h=IM?`<div class="capf"><img src="${IM.src}" alt=""><div class="capt">${capT}</div><div class="kv kvo">${kvH}</div></div>${IM.credit?`<p class="nota" style="text-align:right;margin:2px 0 0">${esc(IM.credit)}</p>`:''}`
    :`<div class="cap">${capT}</div><div class="kv">${kvH}</div>`;
  h+=`<div class="caixa"><b>📍 ${T('Punt de trobada:')}</b> ${N(nomTrob(o))}${o.htrobada?' · '+Tf('a les {}',esc(o.htrobada)):''} · <a href="${maps}">${T(propi?'punt de trobada al mapa':'inici de la ruta al mapa')}</a>${!propi?` (${ini[0].toFixed(5)}, ${ini[1].toFixed(5)})`:''}`+
    `<br><b>🅿️ ${T('Aparcament:')}</b> ${String(o.aparc||'').trim()?N(o.aparc):T('per confirmar')}${AU?` · <a href="${AU}">${T('aparcament al mapa')}</a>`:''}`+
    (propi?` · <a href="${gm(ini)}">${T('inici de la ruta al mapa')}</a>`:'')+`</div>`;
  h+=`<div class="caixa" style="border:2px solid #c0392b;background:#fdecea"><b>⏰ ${T('Puntualitat:')}</b> ${esc(String(o.puntual||'').trim()||TX(F0.puntual)).replace(/\n/g,'<br>')}</div>`;
  h+=gpxLink(D,false);
  for(const x of D){ h+=`<h2>${D.length>1?Tf('Dia {}',x.idx+1)+' · ':''}${N(x.d.titol)}</h2><p><b>${dataLlarga(x.data)}</b> · ${infoD(x)}</p>`;
    const ds=destDe(o,x); h+=await mapaTopo(x,{dest:ds,maxR:IM?0.62:0.8,ap:false});
    h+=`<div class="dest">${x.rows.filter(r=>ds[r.w.k]!=null).map(r=>`<span><b>${N(ds[r.w.k])}</b> · ${Math.round(r.alt)} m</span>`).join('')}</div>${svgPerfil(x,ds)}`; }
  h+=`<div class="dues"><div><h2>${T('Inclou')}</h2>${llista(o.inclou)}</div><div><h2>${T('No inclou')}</h2>${llista(o.noinclou)}</div></div>`;
  h+=`<div class="dues"><div><h2>${T('Material personal')}</h2>${llista(o.material)}</div><div><h2>${T('Menjar i aigua')}</h2>${llista(o.menjar)}</div></div>`;
  h+=`<h2>${T('Meteo')}</h2>${meteoClient(D)}`;
  if(o.c1||o.c2) h+=`<h2>${T('Pla alternatiu')}</h2>${o.c1?`<div class="caixa"><b>${T('Pla C1')}</b>${par(o.c1)}</div>`:''}${o.c2?`<div class="caixa"><b>${T('Pla C2')}</b>${par(o.c2)}</div>`:''}`;
  h+=`<h2>${T('Preu i condicions')}</h2><p><b>${Tf('{} per persona',eur(p.pp))}${o.iva?', '+T('IVA inclòs'):''}</b> (${Tf('{} persones: {} en total',o.persones,eur(p.tot))}).</p>${llista(o.condicions)}`;
  h+=`<div class="caixa alerta"><b>${Tf('Emergències: {}',esc(paisRuta().emerg))}</b> · ${Tf('Guia: {}',N(o.guia||'—'))}${o.gtel?' · '+esc(o.gtel):''} · ${N(o.empresa)}</div>`;
  return doc(Tf('Fitxa client · {}',RUTA.nom),h); }

async function fitxaGuia(){ const o=llegeixF(), D=totsDies(), p=preus(o), niv=o.nivell||nivellAuto(D);
  let ext={}; try{ ext=JSON.parse(localStorage.getItem('petjada-rutes-ext')||'{}'); }catch(e){}
  let h=`<div class="cap"><div><div class="em">${N(o.empresa)} · ${T('fitxa tècnica del guia')}</div><h1>${N(RUTA.nom)}</h1><small>${D.map(x=>dataLlarga(x.data)).join(' · ')}</small></div><div style="text-align:right"><small>Guia</small><br><b>${N(o.guia||'—')}</b><br><small>${N(o.titulacio)}${o.gtel?' · '+esc(o.gtel):''}</small></div></div>`;
  h+=`<div class="kv"><div><span>Grup</span><b>${o.persones} pers.</b></div><div><span>Preu / persona</span><b>${eur(p.pp)}</b></div><div><span>Total grup</span><b>${eur(p.tot)}</b></div><div><span>Base + IVA ${o.ivaPct} %</span><b>${eur(p.base)} + ${eur(p.iv)}</b></div>
    <div><span>Trobada</span><b>${esc(o.htrobada||'—')}</b></div><div><span>Nivell</span><b>${esc(niv)}</b></div><div><span>Total</span><b>${f1(D.reduce((a,x)=>a+x.km,0))} km</b></div><div><span>Desnivell</span><b>+${Math.round(D.reduce((a,x)=>a+x.up,0))} / −${Math.round(D.reduce((a,x)=>a+x.dn,0))}</b></div></div>`;
  h+=`<p class="nota">${NT(T("Temps: MIDE (3,5 km/h en pla, 300 m/h de pujada, 400 m/h de baixada, el màxim dels dos) × 1,2 per al grup. Desnivells amb filtre de 5 m. Hora límit: hora prevista + marge (1 h 30, o menys si no s'arribaria a l'hora objectiu).")+' '+T('Punt de trobada:')+' ')}${N(nomTrob(o))} (<a href="${trobInfo(o,RUTES[DIES[0]].pts[0]).u}">${NT(T('Mapa'))}</a>). ${NT(T('Aparcament:'))} ${String(o.aparc||'').trim()?N(o.aparc):NT(T('per confirmar'))}${aparcU(o)?` (<a href="${aparcU(o)}">${NT(T('Mapa'))}</a>)`:''}.</p>`;
  h+=gpxLink(D,true);
  for(const [i,x] of D.entries()){ h+=`<h2${i?' class="salt"':''}>${D.length>1?'Dia '+(x.idx+1)+' · ':''}${N(x.d.titol)}</h2>
    <p><b>${dataLlarga(x.data)}</b> · ${NT(Tf("sortida {} · hora objectiu d'arribada {} · arribada prevista {}",esc(x.d.sortida||'09:00'),esc(x.obj),rel(x.arr))+(x.sol?' · '+Tf('sol: surt {}, es pon {}',x.sol.surt,x.sol.posta):''))}</p>
    <table class="t"><thead><tr><th>Punt</th><th>Alt.</th><th>km<br>acum.</th><th>D+</th><th>D−</th><th>Temps<br>acum.</th><th>Prevista</th><th>Límit</th><th>Parada</th></tr></thead><tbody>${x.rows.map(r=>`<tr><td><b>${N(TX(kW(r.w)))}</b> ${N(T(nW(r.w)))}${r.w.desc?`<br><span class="nota">${N(T(r.w.desc))}</span>`:''}</td><td>${Math.round(r.alt)}</td><td>${r.tr?f2(r.tr.km):'–'}<br><span class="nota">${f2(r.km)}</span></td><td>${r.tr?Math.round(r.tr.up):'–'}</td><td>${r.tr?Math.round(r.tr.dn):'–'}</td><td>${r.tr?hm0(r.tr.h):'–'}<br><span class="nota">${hm0(r.acc)}</span></td><td><b>${rel(r.t)}</b></td><td>${r.lim?rel(r.lim):'–'}</td><td>${r.par?r.par+' min':''}</td></tr>`).join('')}
    <tr><td><b>Total</b></td><td>${NT(Tf('{} màx.',Math.round(x.zmax)))}</td><td><b>${f2(x.km)}</b></td><td><b>${Math.round(x.up)}</b></td><td><b>${Math.round(x.dn)}</b></td><td><b>${hm0(x.h)}</b>${x.hp?'<br><span class="nota">'+NT(Tf('+ {} parades',hm0(x.hp)))+'</span>':''}</td><td><b>${rel(x.arr)}</b></td><td></td><td></td></tr></tbody></table>
`; h+=(await mapaTopo(x,{pb:true}))+svgPerfil(x);
    const dif=(b,a)=>{ const m=Math.round((a-b)*60); return m>0?`<b style="color:#2e7d32">−${hm0(m/60)}</b>`:m<0?`<b style="color:#c0392b">+${hm0(-m/60)}</b>`:NT(T('igual')); };
    const kd=v=>`${f2(v.km)} km · +${Math.round(v.up)} / −${Math.round(v.dn)} m`;
    h+=`<h3>Plans B</h3>`+(x.pb.length?`<p class="nota" style="margin:2px 0 6px">${NT(T('El que importa en una emergència: quant trigarem a arribar al destí (final, pista o refugi) si prenem el pla B des del punt on surt, comparat amb continuar pel pla A. Temps de marxa, sense parades (més 5 min per reagrupar en prendre el B).'))}</p>
      <table class="t"><thead><tr><th>Pla</th><th>Surt de · pas previst</th><th>Des d'aquí fins al destí<br>amb el pla B</th><th>Des d'aquí fins al final<br>seguint el pla A</th><th>Diferència</th><th>Ruta sencera amb el pla B</th></tr></thead><tbody>${x.pb.map(y=>`<tr>
        <td><b>${esc(y.b.id)}</b></td>
        <td>${N(TX(kW(y.de)))} ${N(T(nW(y.de)))}<br><span class="nota">${NT(Tf('pas previst {}',rel(y.pas)))}</span></td>
        <td><span class="nota">${NT(T('destí:'))} <b>${y.b.tipus==='final'?NT(T('final de la ruta')):y.b.fi?N(T(y.b.fi)):NT(T(({refugi:'refugi',sortida:'pista o carretera',pista:'pista o carretera'})[y.b.tipus]||'sortida del pla B'))}</b></span><br><b>${hm0(y.dB.h)}</b><br><span class="nota">${kd(y.dB)}</span>${y.rj?`<br><span class="nota">${NT(Tf('({} km de pla B i la resta pel pla A)',f2(y.km)))}</span>`:''}<br><span class="nota">${NT(Tf('arribada ≈ {}',rel(y.arr)))}</span></td>
        <td>${hm0(y.dA.h)}<br><span class="nota">${kd(y.dA)}</span><br><span class="nota">${NT(Tf('arribada ≈ {} (amb parades)',rel(y.arrA)))}</span></td>
        <td>${dif(y.dB.h,y.dA.h)}<br><span class="nota">${(y.dA.km-y.dB.km>=0?'−':'+')+f2(Math.abs(y.dA.km-y.dB.km))} km</span></td>
        <td>${NT(Tf('{} de marxa',hm0(y.tot.h)))}<br><span class="nota">${kd(y.tot)}</span>${y.b.tipus!=='final'?'<br><span class="nota">'+NT(T('(acaba al destí del pla B, no al final)'))+'</span>':''}<br><span class="nota">${NT(Tf('pla A: {} · {} km',hm0(x.h),f2(x.km)))}</span></td></tr>
        <tr><td></td><td colspan="5" class="nota">${N(T(y.b.nom||''))}${y.b.desc?' — '+N(T(y.b.desc)):''}${y.b.q&&y.b.q.strava?` · <a href="${esc(y.b.q.strava)}">heatmap</a>`:''}</td></tr>`).join('')}</tbody></table><p class="nota">Calculats sobre els camins d'OpenStreetMap: comprova'ls al terreny i amb el heatmap abans de la sortida.</p>`:'<p class="nota">Aquesta ruta no té plans B calculats.</p>');
    if(x.ap.length) h+=`<h3>Pla A+ · ampliació opcional</h3><table class="t"><thead><tr><th>Pla</th><th>Surt de → torna a</th><th>km</th><th>D+ / D−</th><th>Temps</th><th>Més que el pla A</th><th>Decisió</th></tr></thead><tbody>${x.ap.map(y=>`<tr><td><b>${esc(y.a.id)}</b></td><td>${esc(y.w.k)} → ${esc(y.wb.k)}<br><span class="nota">${N(y.a.nom)}</span></td><td>${f2(y.a.km)}</td><td>+${Math.round(y.a.up)} / −${Math.round(y.a.dn)}</td><td>${hm0(y.hA)}</td><td>+${f1(y.extraKm)} km · +${hm0(Math.max(0,y.extraH))}</td><td>${NT(Tf('a {} abans de les {}',esc(y.w.k),'<b>'+rel(new Date(y.lim))+'</b>'))}<br><span class="nota">${NT(Tf('pas previst {}',rel(new Date(y.pas))))}</span></td></tr>`).join('')}</tbody></table><p class="nota">${NT(Tf("Hora de decisió: arribant a l'hora objectiu ({}) amb 15 min de marge, fent l'A+ i la resta de la ruta.",esc(x.obj)))}</p>`;
    h+=`<h3>Meteo als punts de pas</h3>${taulaMeteo(x,false)}`;
    h+=`<h3>Coordenades dels punts (UTM 31N ETRS89)</h3><table class="t"><thead><tr><th>Punt</th><th>X</th><th>Y</th><th>Alt.</th><th>Lat, lon</th></tr></thead><tbody>${x.rows.map(r=>{ const q=x.q.p[r.w.i], u=utm(q[0],q[1]); return `<tr><td>${N(TX(kW(r.w)))} ${N(T(nW(r.w)))}</td><td>${Math.round(u[0])}</td><td>${Math.round(u[1])}</td><td>${Math.round(q[2])}</td><td>${q[0].toFixed(5)}, ${q[1].toFixed(5)}</td></tr>`; }).join('')}</tbody></table>`; }
  h+=`<h2 class="salt">Plans alternatius (pla C)</h2>${o.c1?`<div class="caixa"><b>Pla C1</b>${par(o.c1)}</div>`:'<p class="nota">Pla C1 sense omplir.</p>'}${o.c2?`<div class="caixa"><b>Pla C2</b>${par(o.c2)}</div>`:''}`;
  const TELS=(RUTA.tels||[]);
  h+=`<h2>Telèfons</h2><table class="t tel"><tbody><tr><td><b>Emergències</b></td><td><b>${esc(paisRuta().emerg)}</b></td><td>${paisRuta().id==='cat'?'Bombers (GRAE), SEM, Mossos':paisRuta().id==='es'?'Guàrdia Civil (GREIM), serveis d\'emergència':"serveis d'emergència i rescat del país"}</td></tr>${o.gtel?`<tr><td>Guia · ${N(o.guia)}</td><td>${esc(o.gtel)}</td><td></td></tr>`:''}${ext.tel?`<tr><td>Contacte extern · ${N(ext.nom||'')}</td><td>${esc(ext.tel)}</td><td>sap la ruta i l'hora de tornada</td></tr>`:''}${TELS.map(t=>`<tr><td>${N(t.nom)}</td><td>${esc(t.tel)}</td><td>${N(t.nota||'')}</td></tr>`).join('')}</tbody></table>${RUTA.acces?`<p class="nota" data-noi18n>${esc(typeof RUTA.acces==='string'?RUTA.acces:JSON.stringify(RUTA.acces))}</p>`:''}`;
  { let cob=null; try{ cob=window.cobComposicio?await cobComposicio():null; }catch(e){} const ct=window.cobText?cobText():'';
    if(cob||ct) h+=`<h2>Cobertura del 112</h2>${cob?`<img src="${cob}" style="width:100%;border:1px solid #888;border-radius:6px" alt="">`:''}${ct?par(ct):''}<p class="nota">Cobertura teòrica del 112 (Generalitat de Catalunya, CTTI): no són mesures sobre el terreny.</p>`; }
  h+=`<div class="dues"><div><h2>Material de grup</h2>${llista(o.grup.replace(/ · /g,'\n'))}</div><div><h2>Abans de sortir</h2><ul><li>Meteo: isòbares i fronts (setmana abans), taula per punts i avisos (3 dies abans), radar el matí</li><li>Restriccions d'accés al medi natural i incendis</li><li>Reserves i telèfons del pla C confirmats</li><li>Salut, al·lèrgies i material de cada client</li><li>Contacte extern avisat amb l'hora de tornada</li><li>Mapes descarregats a l'app i bateria carregada</li></ul></div></div>`;
  if(window.NEU&&NEU.actiu()) h+=NEU.resumHTML();
  if(o.notes) h+=`<h2>Notes del guia</h2>${par(o.notes)}`;
  h+=`<h2>Informació per al client</h2><div class="dues"><div><h3>Inclou</h3>${llista(o.inclou)}</div><div><h3>No inclou</h3>${llista(o.noinclou)}</div></div>`;
  h+=`<p class="nota" style="margin-top:12px">${NT(Tf('Generada amb Petjada el {}.',new Date().toLocaleString(LC,{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})))}</p>`;
  return doc(Tf('Fitxa tècnica · {}',RUTA.nom),trCos(h)); }

const hm0=h=>{ const t=Math.round(h*60); return Math.floor(t/60)+' h '+String(t%60).padStart(2,'0'); };
async function obre(fer,nom){ const w=window.open('','_blank'); if(w) try{ w.document.write('<p style="font:16px sans-serif;padding:20px">Preparant la fitxa i el mapa…</p>'); }catch(e){}
  const html=await fer(); const u=URL.createObjectURL(new Blob([html],{type:'text/html'}));
  if(w){ try{ w.location.href=u; }catch(e){ w.document.open(); w.document.write(html); w.document.close(); } $('fx-log').textContent=''; return; }
  { const a=document.createElement('a'); a.href=u; a.download=nom; document.body.appendChild(a); a.click(); a.remove(); $('fx-log').textContent='S\'ha descarregat '+nom+': obre-la i toca «Imprimir / PDF».'; } }
const nomF=t=>slugRuta(RUTA.nom)+'_'+t+'.html';
$('fx-cli').onclick=async()=>{ desaF(); const lg=$('fx-log'); lg.textContent='Preparant la fitxa del client en PDF (mapa i perfil)…';
  try{ const r=await fitxaClientPDF(), nom=slugRuta(RUTA.nom)+'_fitxa-client.pdf', blob=new Blob([r.bytes],{type:'application/pdf'}), u=URL.createObjectURL(blob);
    const file=new File([blob],nom,{type:'application/pdf'}), o=r.o, dates=r.D.map(x=>dataLlarga(x.data)).join(' · ');
    const base=carpetaRuta(RUTA), pdfU=pagesUrl(base+'fitxa-client.pdf');
    const tok=!!((typeof ghConf==='function'&&ghConf().token)||'').trim();
    const text=x=>`${RUTA.nom}\n${dates}${o.htrobada?' · '+Tf('trobada a les {}',o.htrobada):''}\n\n📄 ${T('Fitxa de la sortida')}${x?': '+pdfU:' ('+T('PDF adjunt')+')'}\n📍 ${T('Punt de trobada')}${nomTrob(o)?' ('+nomTrob(o)+')':''}: ${r.maps}${String(o.aparc||'').trim()?`\n🅿️ ${T('Aparcament')} (${o.aparc})${aparcU(o)?': '+aparcU(o):''}`:''}\n⬇️ ${T('Track GPX')}: ${r.gpxU}\n\n${T("Si us plau, sigueu puntuals: l'aparcament s'omple de seguida.")}`;
    lg.innerHTML=`<b>${esc(nom)}</b> a punt (A4, una pàgina).`+(r.cabut?'':' <b>Hi ha massa text per a una pàgina:</b> escurça les llistes o les condicions.')+
      `<div class="botons" style="margin-top:6px"><button class="btn t" id="fx-wa">Compartir per WhatsApp…</button><a class="btn s" id="fx-dl" href="${u}" download="${esc(nom)}" style="text-decoration:none;text-align:center">Descarregar el PDF</a><a class="btn s" href="${u}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">Obrir</a></div>`+
      `<div class="botons"><a class="btn s" id="fx-wat" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">Enviar només el missatge amb els enllaços</a></div><p class="nota" id="fx-wan"></p>`;
    $('fx-wat').href='https://wa.me/?text='+encodeURIComponent(text(tok));
    $('fx-wa').onclick=async()=>{ const n=$('fx-wan');
      if(navigator.canShare&&navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file],text:text(false),title:RUTA.nom}); return; }catch(e){ if(e.name==='AbortError') return; } }
      n.textContent='Aquest mòbil no deixa compartir el fitxer directament: descarrega el PDF i adjunta\'l al WhatsApp, o envia el missatge amb els enllaços.'; };
    // el track (i el PDF) es pugen al repositori perquè els enllaços funcionin per a qui rebi la fitxa
    if(tok&&navigator.onLine){ const n=$('fx-wan'); n.textContent='Pujant el track i el PDF al repositori perquè els enllaços funcionin…';
      try{ await ghPut(base+gpxClientNom(),r.gpx,'Track per al client: '+RUTA.nom); await ghPutBin(base+'fitxa-client.pdf',r.bytes,'Fitxa del client (PDF): '+RUTA.nom);
        const g=carregaRutaG(RUTA.id); if(g){ g.gpxClient=new Date().toISOString(); desaRutaG(g); }
        n.textContent='Track i PDF pujats: els enllaços funcionen d\'aquí a 1–2 minuts (el temps que tarda a publicar-se).'; }
      catch(e){ n.textContent='No s\'han pogut pujar el track i el PDF ('+e.message+'): l\'enllaç del track no funcionarà fins que els pugis.'; } }
    else $('fx-wan').textContent='Sense token de GitHub (o sense connexió) no puc pujar el track: l\'enllaç «Descarregar el track» del PDF no funcionarà fins que el pugis amb «Pujar les fitxes al repositori».'; }
  catch(e){ lg.textContent='Error fent el PDF: '+e.message; } };
$('fx-gui').onclick=()=>{ desaF(); $('fx-log').textContent='Preparant la fitxa i el mapa…'; obre(fitxaGuia,nomF('fitxa-guia')).catch(e=>$('fx-log').textContent='Error: '+e.message); };
$('fx-puja').onclick=async()=>{ desaF(); const b=$('fx-puja'), lg=m=>$('fx-log').textContent=m; b.disabled=true;
  try{ RUTA.repo=RUTA.repo||slugRuta(RUTA.nom); const base=carpetaRuta(RUTA);
    if(!(carregaRutaG(RUTA.id)||{}).pujada){ await pujaRuta(RUTA.id,lg); } RUTA.pujada=(carregaRutaG(RUTA.id)||{}).pujada;
    lg('Pujant la fitxa del client…'); await ghPut(base+'fitxa-client.html',await fitxaClient(),'Fitxa del client: '+RUTA.nom);
    lg('Pujant la fitxa del client en PDF i el track…'); { const r=await fitxaClientPDF(); await ghPutBin(base+'fitxa-client.pdf',r.bytes,'Fitxa del client (PDF): '+RUTA.nom); await ghPut(base+gpxClientNom(),r.gpx,'Track per al client: '+RUTA.nom);
      const g=carregaRutaG(RUTA.id); if(g){ g.gpxClient=new Date().toISOString(); desaRutaG(g); } }
    lg('Pujant la fitxa tècnica…'); await ghPut(base+'fitxa-guia.html',await fitxaGuia(),'Fitxa tècnica del guia: '+RUTA.nom);
    await ghPut(base+'fitxa.json',JSON.stringify(llegeixF(),null,1)+'\n','Dades de les fitxes: '+RUTA.nom);
    lg('Fitxes pujades a '+base); }
  catch(e){ errPujada($('fx-log'),e); }
  b.disabled=false; };

// ---------- fitxa del client en PDF d'una sola pàgina A4 (pdf-lib, dins l'app; funciona sense connexió) ----------
let PDFL=null;
function carregaPdfLib(){ if(window.PDFLib) return Promise.resolve(window.PDFLib); if(PDFL) return PDFL;
  PDFL=new Promise((ok,ko)=>{ const s=document.createElement('script'); s.src='vendor/pdf-lib.min.js'; s.onload=()=>ok(window.PDFLib); s.onerror=()=>{ PDFL=null; ko(new Error('no s\'ha pogut carregar el generador de PDF')); }; document.head.appendChild(s); });
  return PDFL; }
const WA='€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const pdfTxt=t=>String(t==null?'':t).replace(/[−‒]/g,'-').replace(/ŀ/g,'l·').replace(/Ŀ/g,'L·').replace(/[   ]/g,' ').replace(/≈/g,'~').replace(/→/g,'>').split('').filter(c=>c.charCodeAt(0)<256||WA.includes(c)).join('').replace(/\s+$/,'');
const hexC=(PL,h)=>{ h=h.replace('#',''); return PL.rgb(parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255); };
const carregaImg=src=>new Promise(ok=>{ const im=new Image(); im.crossOrigin='anonymous'; im.onload=()=>ok(im); im.onerror=()=>ok(null); im.src=src; });
// el mapa de la fitxa (teselles + SVG) dibuixat en un canvas → JPEG
async function topoJpeg(html,pxW){ const box=document.createElement('div'); box.innerHTML=html; const sv=box.querySelector('.topo svg'); const vb=sv.getAttribute('viewBox').split(' ').map(Number), Fw=vb[2], Fh=vb[3];
  const k=pxW/Fw, cv=document.createElement('canvas'); cv.width=Math.round(Fw*k); cv.height=Math.round(Fh*k); const g=cv.getContext('2d'); g.fillStyle='#eee'; g.fillRect(0,0,cv.width,cv.height);
  const pc=v=>parseFloat(v)/100;
  await Promise.all([...box.querySelectorAll('.topo img')].map(async el=>{ const im=await carregaImg(el.getAttribute('src')); if(!im) return; const st=el.style;
    g.drawImage(im,pc(st.left)*cv.width,pc(st.top)*cv.height,pc(st.width)*cv.width,pc(st.height)*cv.height); }));
  sv.setAttribute('xmlns','http://www.w3.org/2000/svg'); sv.setAttribute('width',cv.width); sv.setAttribute('height',cv.height);
  const u=URL.createObjectURL(new Blob([sv.outerHTML],{type:'image/svg+xml'})); const im=await carregaImg(u); if(im) g.drawImage(im,0,0,cv.width,cv.height); URL.revokeObjectURL(u);
  return {url:cv.toDataURL('image/jpeg',0.86),ratio:Fh/Fw}; }
// foto de capçalera retallada a la mida de la capçalera
async function capJpeg(src,ratio,pos){ const im=await carregaImg(src); if(!im) return null; const W=1600, H=Math.round(W*ratio), cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d');
  const r=Math.max(W/im.width,H/im.height), w=im.width*r, h=im.height*r; g.drawImage(im,(W-w)/2,(H-h)*(pos==null?0.45:pos),w,h);
  const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0.3,'rgba(0,0,0,0.05)'); gr.addColorStop(1,'rgba(20,28,18,0.85)'); g.fillStyle=gr; g.fillRect(0,0,W,H);
  try{ return cv.toDataURL('image/jpeg',0.82); }catch(e){ return null; } }
async function ratioImg(src){ const im=await carregaImg(src); return im&&im.width?im.height/im.width:0; }
// capçalera amb la foto sencera: degradat fosc a dalt (títol) i franja de baix desenfocada (dades clau a sobre)
async function capJpegSencera(src,ratio,franja,pos){ const im=await carregaImg(src); if(!im) return null; const W=1600, H=Math.round(W*ratio), cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d');
  const r=Math.max(W/im.width,H/im.height), w=im.width*r, h=im.height*r; g.drawImage(im,(W-w)/2,(H-h)*(pos||0),w,h); // per defecte a dalt de tot: si sobra, es retalla per baix
  const fh=Math.round(H*franja), y0=H-fh;
  // desenfocat que funciona a tots els mòbils: reduir molt i tornar a ampliar
  const sm=document.createElement('canvas'); sm.width=Math.max(8,Math.round(W/28)); sm.height=Math.max(2,Math.round(fh/28)); const sg=sm.getContext('2d'); sg.imageSmoothingEnabled=true; sg.drawImage(cv,0,y0,W,fh,0,0,sm.width,sm.height);
  g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high'; g.drawImage(sm,0,0,sm.width,sm.height,0,y0,W,fh);
  g.fillStyle='rgba(20,28,18,0.30)'; g.fillRect(0,y0,W,fh);
  const gr=g.createLinearGradient(0,0,0,H*0.45); gr.addColorStop(0,'rgba(10,14,9,0.62)'); gr.addColorStop(1,'rgba(10,14,9,0)'); g.fillStyle=gr; g.fillRect(0,0,W,H*0.45);
  try{ return cv.toDataURL('image/jpeg',0.84); }catch(e){ return null; } }
const pagesUrl=path=>{ const [u,r]=(typeof ghConf==='function'&&ghConf().repo||'stosalca/tracks-rutes').trim().split('/'); return `https://${u}.github.io/${r}/`+path.split('/').map(encodeURIComponent).join('/'); };
const gpxClientNom=()=>slugRuta(RUTA.nom)+'_client.gpx';
function gpxClientText(D){ const multi=D.length>1, trks=[], wps=[];
  D.forEach(x=>{ trks.push({nom:(multi?'Dia '+(x.idx+1)+' · ':'')+x.d.titol+' · pla A',pts:x.q.p,tipus:'pla A'}); wpsDia(RUTES[x.dk]).forEach(w=>wps.push(multi?{...w,nom:'D'+(x.idx+1)+' '+w.nom}:w)); });
  return gpxText(RUTA.nom,trks,wps); }

async function fitxaClientPDF(extra,pas){ extra=extra||0; pas=pas||0; const PL=await carregaPdfLib();
  const o=llegeixF(), D=totsDies(), pr=preus(o), niv=T(o.nivell||nivellAuto(D)), d0=D[0], ini=d0.q.p[0], IM=await imgCapcalera();
  const doc=await PL.PDFDocument.create(); doc.setTitle(pdfTxt(Tf('Fitxa · {}',RUTA.nom))); doc.setLanguage&&doc.setLanguage(LC); doc.setAuthor(pdfTxt(o.empresa||'Petjada')); doc.setCreator('Petjada');
  const pg=doc.addPage([595.28,841.89]), F=await doc.embedFont(PL.StandardFonts.Helvetica), FB=await doc.embedFont(PL.StandardFonts.HelveticaBold);
  const PW=595.28, PH=841.89, M=26, W=PW-2*M, C={verd:hexC(PL,'#2f3e2c'),gran:hexC(PL,'#7a1f1f'),beix:hexC(PL,'#f4efe3'),gris:hexC(PL,'#555555'),negre:hexC(PL,'#222222'),blanc:hexC(PL,'#ffffff'),crema:hexC(PL,'#f3ead7'),verm:hexC(PL,'#c0392b'),rosa:hexC(PL,'#fdecea'),tar:hexC(PL,'#C55A11'),tarc:hexC(PL,'#fbeee6'),linia:hexC(PL,'#d9d3c6')};
  const Y=t=>PH-t; // coordenades: t = distància des de dalt
  const amp=(t,f,s)=>f.widthOfTextAtSize(pdfTxt(t),s);
  const wrap=(t,f,s,w)=>{ const out=[]; String(t||'').split('\n').forEach(par=>{ let l=''; pdfTxt(par).split(/\s+/).filter(Boolean).forEach(p=>{ const c=l?l+' '+p:p; if(amp(c,f,s)<=w||!l) l=c; else { out.push(l); l=p; } }); if(l) out.push(l); }); return out; };
  const txt=(t,x,top,f,s,col,opt)=>{ pg.drawText(pdfTxt(t),{x,y:Y(top)-s*0.8,size:s,font:f,color:col||C.negre,...(opt||{})}); };
  const link=(x,top,w,h,url)=>{ const a=doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,Y(top+h),x+w,Y(top)],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PL.PDFString.of(url)}}); pg.node.addAnnot(doc.context.register(a)); };
  const items=t=>String(t||'').split('\n').map(x=>x.trim().replace(/^[-•·]\s*/,'')).filter(Boolean);
  const TI=trobInfo(o,ini), maps=TI.u, propi=TI.propi, AU=aparcU(o), gpxU=pagesUrl(carpetaRuta(RUTA)+gpxClientNom());
  const nD=D.length, colW=(W-(nD-1)*10)/nD;
  const infoDia=x=>`${nD>1?'':dataLlarga(x.data)+' · '}`+infoD(x).replace(/−/g,'-');
  const PT=T('Punt de trobada:'), PU=T('Puntualitat:'), PK=T('Aparcament:');
  // ---- mesures de cada bloc segons la mida de la lletra ----
  const imR=IM?await ratioImg(IM.src):0, KVH=30, KVP=7; // amb foto, les dades clau van a sobre de la foto
  function bloc(fs){ const lh=fs*1.3, r={};
    r.kv=30;
    const tw=(W-8)/2-16;
    const twI=tw-fs*1.5; r.trob=wrap(`${PT} ${nomTrob(o)}${o.htrobada?' · '+Tf('a les {}',o.htrobada):''}`,F,fs,twI); r.aparc=wrap(`${PK} ${String(o.aparc||'').trim()||T('per confirmar')}`,F,fs,twI);
    r.punt=wrap(PU+' '+(String(o.puntual||'').trim()||TX(F0.puntual)),F,fs,tw);
    r.hTP=Math.max(r.trob.length+1+r.aparc.length+(AU?1:0),r.punt.length)*lh+14;
    const cw=(W-2*12)/3, ll=t=>items(t).reduce((a,x)=>a+wrap(x,F,fs,cw-9).length,0)*lh;
    r.cols=[ [[T('Inclou'),o.inclou],[T('No inclou'),o.noinclou]], [[T('Material personal'),o.material]], [[T('Menjar i aigua'),o.menjar]] ];
    r.cw=cw; r.hCols=Math.max(...r.cols.map(c=>c.reduce((a,[,t])=>a+fs*1.5+6+ll(t)+4,0)));
    // meteo i preu
    const ms=D.map(x=>({x,m:meteoDia(x)}));
    r.met=ms.some(y=>y.m)?ms.map(({x,m})=>(nD>1?new Date(x.data+'T12:00').toLocaleDateString(LC,{weekday:'short',day:'numeric'})+': ':'')+(m?`${T(m.cel)} · ${Math.round(m.tmin)} / ${Math.round(m.tmax)} °C (${Tf('sensació mín. {} °C',Math.round(m.at))}) · ${Tf('vent fins a {} km/h, ratxes {} km/h',Math.round(m.ws),Math.round(m.wg))} · ${Tf('pluja {} mm ({} %)',m.mm.toFixed(1).replace('.',','),m.pp??0)}`:T('encara massa lluny per a la previsió'))).concat([T('La revisarem abans de sortir: si el temps no acompanya, farem un pla alternatiu.')])
      :[T('Revisarem la previsió la setmana abans, tres dies abans i el mateix matí, i us la farem arribar. Si el temps no acompanya, farem un pla alternatiu.')];
    r.metL=r.met.flatMap(l=>wrap(l,F,fs,W-70)); r.hMet=Math.max(1,r.metL.length)*lh+4;
    const cc=[o.c1&&[T('Pla C1'),o.c1],o.c2&&[T('Pla C2'),o.c2]].filter(Boolean), cwc=cc.length?(W-(cc.length-1)*8)/cc.length-14:W;
    r.cc=cc.map(([t,v])=>[t,wrap(v,F,fs*0.95,cwc)]); r.hC=cc.length?Math.max(...r.cc.map(([,l])=>l.length))*fs*0.95*1.3+fs+16:0;
    r.preu=wrap(`${Tf('{} per persona',eur(pr.pp))}${o.iva?', '+T('IVA inclòs'):' '+Tf('+ IVA ({} %)',o.ivaPct)} (${Tf('grup de fins a {} persones',o.persones)}).`,FB,fs,W-70);
    r.cond=items(o.condicions).flatMap(x=>wrap('• '+x,F,fs*0.92,W-70)); r.hPreu=(r.preu.length*lh)+r.cond.length*fs*0.92*1.25+4;
    r.hPeu=26;
    r.hDia=fs*1.35+lh*Math.min(2,Math.max(1,...D.map(x=>wrap(infoDia(x),F,fs*0.95,colW).length)))+4; // títol + dades del dia
    r.hPerf=Math.round(fs*0.9*1.25*2+54); // etiquetes (dues files) + perfil
    r.fix0=(IM&&IM.credit?8:0)+(IM?6:6+r.kv+8)+r.hTP+8+r.hDia+4+r.hPerf+2+r.hCols+6+(fs*1.5+4+r.hMet)+(r.hC?r.hC+6:0)+(fs*1.5+4+r.hPreu)+6+r.hPeu;
    // la foto agafa l'espai que queda deixant un mapa llegible (mai més alta que la foto sencera)
    const disp=PH-2*M-r.fix0+extra, mapObj=colW*0.36, tl0=wrap(RUTA.nom,FB,18,W-180).length, minH=12+13+Math.min(2,tl0)*20+16+(KVH+2*KVP)+36;
    r.HH=IM?Math.round(Math.min(W*(imR||0.6),Math.max(minH,disp-mapObj))):66;
    r.fix=r.fix0+r.HH; r.hMap=disp-r.HH; return r; }
  let fs=8.6, B=bloc(fs); while(B.hMap<colW*0.42&&fs>7.3){ fs-=0.3; B=bloc(fs); }
  const lh=fs*1.3, ratio=Math.max(0.33,Math.min(1.15,B.hMap/colW));
  // ---- capçalera ----
  let t=M;
  const kv=[[T('Trobada'),o.htrobada||'—'],[T('Sortida a peu'),d0.d.sortida||'09:00'],[T('Durada aprox.'),hm0(D.reduce((a,x)=>a+x.h+x.hp,0))],[T('Grup'),Tf('fins a {} pers.',o.persones)],
    [T('Distància'),f1(D.reduce((a,x)=>a+x.km,0))+' km'],[T('Desnivell'),`+${Math.round(D.reduce((a,x)=>a+x.up,0))} / -${Math.round(D.reduce((a,x)=>a+x.dn,0))} m`],[T('Temps de marxa'),hm0(D.reduce((a,x)=>a+x.h,0))],[T('Nivell'),niv]];
  const caixesKV=(tt,ins,fons)=>{ const kw=(W-2*ins-7*4)/8; kv.forEach(([l,v],i)=>{ const x=M+ins+i*(kw+4); pg.drawRectangle({x,y:Y(tt+KVH),width:kw,height:KVH,color:fons,opacity:IM?0.86:1});
    txt(l,x+5,tt+4,F,6.5,C.gris); let vs=10; while(amp(v,FB,vs)>kw-9&&vs>6.5) vs-=0.5; txt(v,x+5,tt+14.5,FB,vs,C.negre); }); };
  const HH=B.HH, preuT=Tf('{} € / persona',String(o.preu).replace('.',',')), ivaT=o.iva?T('IVA inclòs'):Tf('+ IVA ({} %)',o.ivaPct), pw=Math.max(amp(preuT,FB,14),amp(ivaT,F,8.5)), datesT=D.map(x=>dataLlarga(x.data)).join(' · ');
  if(IM){ const cj=await capJpegSencera(IM.src,HH/W,(KVH+2*KVP)/HH,{dalt:0,mig:0.5,baix:1}[o.imgPos2]??0);
    if(cj){ const im=await doc.embedJpg(cj); pg.drawImage(im,{x:M,y:Y(t+HH),width:W,height:HH}); } else pg.drawRectangle({x:M,y:Y(t+HH),width:W,height:HH,color:C.verd});
    // títol i preu a dalt, sobre el degradat fosc
    let ts=20, tl; for(;;){ tl=wrap(RUTA.nom,FB,ts,W-pw-40); if(tl.length<=2||ts<=12) break; ts-=1; }
    let b=t+12; txt(String(o.empresa||'').toUpperCase(),M+14,b,FB,9,C.crema); b+=9+4;
    tl.forEach(l=>{ txt(l,M+14,b,FB,ts,C.blanc); b+=ts*1.12; }); b+=3; txt(datesT,M+14,b,F,9,C.crema);
    txt(preuT,M+W-14-amp(preuT,FB,14),t+12,FB,14,C.blanc); txt(ivaT,M+W-14-amp(ivaT,F,8.5),t+12+14+4,F,8.5,C.crema);
    // dades clau a sobre de la franja desenfocada
    caixesKV(t+HH-KVP-KVH,KVP,C.blanc);
    t+=HH; if(IM.credit){ txt(IM.credit,M+W-amp(IM.credit,F,6),t+1.5,F,6,C.gris); t+=8; } t+=6; }
  else { pg.drawRectangle({x:M,y:Y(t+HH),width:W,height:HH,color:C.verd});
    let ts=20, tl; for(;;){ tl=wrap(RUTA.nom,FB,ts,W-pw-40); const bh=9+4+tl.length*ts*1.12+4+9; if((tl.length<=2&&bh<=HH-16)||ts<=12) break; ts-=1; }
    const bh=9+4+tl.length*ts*1.12+4+9; let b=Math.max(t+8,t+HH-12-bh);
    txt(String(o.empresa||'').toUpperCase(),M+14,b,FB,9,C.crema); b+=9+4;
    tl.forEach(l=>{ txt(l,M+14,b,FB,ts,C.blanc); b+=ts*1.12; }); b+=4;
    txt(datesT,M+14,b,F,9,C.crema);
    txt(preuT,M+W-14-amp(preuT,FB,14),t+HH-12-9-4-14,FB,14,C.blanc); txt(ivaT,M+W-14-amp(ivaT,F,8.5),t+HH-12-9,F,8.5,C.crema);
    t+=HH+6; caixesKV(t,0,C.beix); t+=B.kv+8; }
  // ---- trobada i puntualitat ----
  { const bw=(W-8)/2, h=B.hTP; pg.drawRectangle({x:M,y:Y(t+h),width:bw,height:h,borderColor:C.gran,borderWidth:1.2});
    // icones dibuixades (la lletra del PDF no té emojis): agulla de mapa i P d'aparcament
    const IX=fs*1.5, s0=fs*1.15;
    const icoPin=(x,top)=>{ const cx=x+s0/2, cy=top+s0*0.36, r=s0*0.34;
      pg.drawSvgPath(`M ${cx-r*0.92} ${cy+r*0.38} L ${cx} ${top+s0*1.02} L ${cx+r*0.92} ${cy+r*0.38} Z`,{x:0,y:PH,color:C.verm});
      pg.drawCircle({x:cx,y:Y(cy),size:r,color:C.verm}); pg.drawCircle({x:cx,y:Y(cy),size:r*0.42,color:C.blanc}); };
    const icoP=(x,top)=>{ const bl=hexC(PL,'#1f5fa8'); pg.drawRectangle({x,y:Y(top+s0),width:s0,height:s0,color:bl}); txt('P',x+(s0-amp('P',FB,s0*0.85))/2,top+s0*0.12,FB,s0*0.85,C.blanc); };
    const linies=(L,pre,ico)=>{ L.forEach((l,i)=>{ if(i===0){ ico(M+8,tt-1); if(l.startsWith(pre)){ txt(pre,M+8+IX,tt,FB,fs); txt(l.slice(pre.length),M+8+IX+amp(pre,FB,fs),tt,F,fs); } else txt(l,M+8+IX,tt,F,fs); } else txt(l,M+8+IX,tt,F,fs); tt+=lh; }); };
    let tt=t+6; linies(B.trob,PT,icoPin);
    const lt='> '+T(propi?'Punt de trobada al mapa (Google Maps)':'Inici de la ruta al mapa (Google Maps)'); txt(lt,M+8+IX,tt,FB,fs,C.gran); link(M+8+IX,tt-1,amp(lt,FB,fs),lh,maps); tt+=lh+2;
    linies(B.aparc,PK,icoP);
    if(AU){ const la='> '+T('Aparcament al mapa (Google Maps)'); txt(la,M+8+IX,tt,FB,fs,C.gran); link(M+8+IX,tt-1,amp(la,FB,fs),lh,AU); }
    pg.drawRectangle({x:M+bw+8,y:Y(t+h),width:bw,height:h,color:C.rosa,borderColor:C.verm,borderWidth:1.6});
    tt=t+6; B.punt.forEach((l,i)=>{ if(i===0&&l.startsWith(PU)){ txt(PU,M+bw+16,tt,FB,fs,C.verm); txt(l.slice(PU.length),M+bw+16+amp(PU,FB,fs),tt,F,fs); } else txt(l,M+bw+16,tt,F,fs); tt+=lh; }); }
  t+=B.hTP+8;
  // ---- cada dia: títol, mapa i perfil ----
  const mapH=colW*ratio; let tMax=t;
  for(const [i,x] of D.entries()){ const x0=M+i*(colW+10); let tt=t; const ds=destDe(o,x);
    const tit=(nD>1?Tf('Dia {}',x.idx+1)+' · ':'')+x.d.titol; let ts=fs*1.35; while(amp(tit,FB,ts)>colW&&ts>fs) ts-=0.3; txt(tit,x0,tt,FB,ts,C.gran); tt+=ts*1.0+2;
    const info=infoDia(x);
    wrap(info,F,fs*0.95,colW).slice(0,2).forEach(l=>{ txt(l,x0,tt,F,fs*0.95,C.gris); tt+=lh; }); tt=t+B.hDia+4;
    const html=await mapaTopo(x,{dest:ds,ratio,ap:false}), mj=await topoJpeg(html,Math.min(1800,Math.round(colW*3.2)));
    const im=await doc.embedJpg(mj.url); pg.drawImage(im,{x:x0,y:Y(tt+mapH),width:colW,height:mapH}); pg.drawRectangle({x:x0,y:Y(tt+mapH),width:colW,height:mapH,borderColor:hexC(PL,'#888888'),borderWidth:0.6});
    tt+=mapH+3;
    // perfil (vectorial)
    { const q=x.q, Lm=q.cd[q.n-1], zx=x.zmax, zn=x.zmin, dz=Math.max(50,zx-zn), PLf=22, Hp=40, ls=fs*0.9, rows=[];
      const pts=q.wp.filter(w=>ds[w.k]!=null).map(w=>({px:x0+PLf+(q.cd[w.i]/Lm)*(colW-PLf-4),z:q.p[w.i][2],t:/\d\s?m\b/.test(ds[w.k])?ds[w.k]:ds[w.k]+' · '+Math.round(q.p[w.i][2])+' m'}));
      pts.forEach(p=>{ const w=amp(p.t,FB,ls)+4; let a=Math.max(x0,Math.min(x0+colW-w,p.px-w/2)); let r=0; while(rows[r]&&rows[r].some(([u,v])=>a<v+4&&a+w>u-4)) r++; if(r>1){ r=1; } (rows[r]=rows[r]||[]).push([a,a+w]); p.a=a; p.r=r; });
      const top=tt+2*ls*1.25+2, base=top+Hp, X=d=>x0+PLf+(d/Lm)*(colW-PLf-4), Yz=z=>base-((z-zn)/dz)*(Hp-4);
      const step=Math.max(1,Math.ceil(q.n/400)); let dpath=`M ${X(0)-x0} ${base-tt}`; for(let k=0;k<q.n;k+=step) dpath+=` L ${(X(q.cd[k])-x0).toFixed(1)} ${(Yz(q.p[k][2])-tt).toFixed(1)}`; dpath+=` L ${(X(Lm)-x0).toFixed(1)} ${(Yz(q.p[q.n-1][2])-tt).toFixed(1)} L ${(X(Lm)-x0).toFixed(1)} ${base-tt} Z`;
      pg.drawSvgPath(dpath,{x:x0,y:Y(tt),color:hexC(PL,'#e7dcc4'),borderColor:C.gran,borderWidth:1});
      txt(String(Math.round(zx)),x0,Yz(zx)-3,F,6,C.gris); txt(String(Math.round(zn)),x0,base-6,F,6,C.gris);
      const pas=Lm>15000?5:Lm>6000?2:1; for(let k=0;k*1000<=Lm;k+=pas){ const xx=X(k*1000), lab=k+' km'; pg.drawLine({start:{x:xx,y:Y(base)},end:{x:xx,y:Y(base+2.5)},thickness:0.5,color:C.gris}); txt(lab,Math.min(x0+colW-amp(lab,F,6),Math.max(x0,xx-amp(lab,F,6)/2)),base+3,F,6,C.gris); }
      pts.forEach(p=>{ const ty=tt+p.r*ls*1.25; pg.drawLine({start:{x:p.px,y:Y(Yz(p.z))},end:{x:Math.min(Math.max(p.px,p.a+3),p.a+amp(p.t,FB,ls)),y:Y(ty+ls+1)},thickness:0.4,color:hexC(PL,'#999999'),dashArray:[1.5,1.5]});
        pg.drawCircle({x:p.px,y:Y(Yz(p.z)),size:1.8,color:C.gran}); txt(p.t,p.a+2,ty,FB,ls,C.negre); });
      tt=base+10; }
    tMax=Math.max(tMax,tt); }
  t=tMax+2;
  // ---- llistes en tres columnes ----
  const head=(tt0,x,w,tl)=>{ txt(tl,x,tt0,FB,fs*1.12,C.gran); pg.drawLine({start:{x,y:Y(tt0+fs*1.12+2)},end:{x:x+w,y:Y(tt0+fs*1.12+2)},thickness:1,color:C.gran}); return tt0+fs*1.5+6; };
  B.cols.forEach((col,ci)=>{ const x=M+ci*(B.cw+12); let tt=t; col.forEach(([tl,tx])=>{ tt=head(tt,x,B.cw,tl); items(tx).forEach(it=>{ wrap(it,F,fs,B.cw-9).forEach((l,j)=>{ if(!j) txt('•',x+1,tt,F,fs,C.gran); txt(l,x+9,tt,F,fs); tt+=lh; }); }); tt+=4; }); });
  t+=B.hCols+6;
  // ---- meteo ----
  { txt(T('Meteo'),M,t,FB,fs*1.12,C.gran); let tt=t; B.metL.forEach(l=>{ txt(l,M+62,tt,F,fs); tt+=lh; }); t+=Math.max(B.hMet,fs*1.5+4)+2; }
  // ---- pla alternatiu ----
  if(B.cc.length){ const n=B.cc.length, bw=(W-(n-1)*8)/n; B.cc.forEach(([tl,ls],i)=>{ const x=M+i*(bw+8); pg.drawRectangle({x,y:Y(t+B.hC),width:bw,height:B.hC,borderColor:C.gran,borderWidth:1});
      txt(tl+' · '+T('si no es pot fer la ruta'),x+7,t+5,FB,fs,C.gran); let tt=t+5+fs*1.35; ls.forEach(l=>{ txt(l,x+7,tt,F,fs*0.95); tt+=fs*0.95*1.3; }); }); t+=B.hC+6; }
  // ---- preu i condicions ----
  { txt(T('Preu i'),M,t,FB,fs*1.12,C.gran); txt(T('condicions'),M,t+fs*1.2,FB,fs*1.12,C.gran); let tt=t; B.preu.forEach(l=>{ txt(l,M+62,tt,FB,fs); tt+=lh; }); B.cond.forEach(l=>{ txt(l,M+62,tt,F,fs*0.92,C.gris); tt+=fs*0.92*1.25; }); t=Math.max(tt,t+fs*2.6)+6; }
  const sobra=(PH-M-B.hPeu-4)-t;  
  if(Math.abs(sobra)>3&&pas<3&&B.hMap+sobra>=colW*0.33&&B.hMap+sobra<=colW*1.15) return fitxaClientPDF(extra+sobra,pas+1);
  // ---- peu: track i emergències ----
  { const tp=PH-M-B.hPeu; pg.drawRectangle({x:M,y:Y(tp+B.hPeu),width:W,height:B.hPeu,color:C.tarc,borderColor:C.tar,borderWidth:1.2});
    const lt=T('Descarregar el track (GPX)'), lw=amp(lt,FB,fs)+16; pg.drawRectangle({x:M+6,y:Y(tp+B.hPeu-5),width:lw,height:B.hPeu-10,color:C.verd}); txt(lt,M+14,tp+B.hPeu/2-fs*0.45,FB,fs,C.blanc); link(M+6,tp+5,lw,B.hPeu-10,gpxU);
    const e1=Tf('Emergències: {}',paisRuta().emerg), e2=` · ${Tf('Guia: {}',o.guia||'—')}${o.gtel?' · '+o.gtel:''} · ${o.empresa||''}`; let ex=M+lw+16; const ey=tp+B.hPeu/2-fs*0.5;
    txt(e1,ex,ey,FB,fs*1.1,C.verm); ex+=amp(e1,FB,fs*1.1); txt(e2,ex,ey,F,fs); if(o.gtel){ const tw=amp(e2,F,fs); link(ex,ey-2,tw,fs*1.4,'tel:'+String(o.gtel).replace(/[^\d+]/g,'')); } }
  const bytes=await doc.save(); return {bytes,cabut:t<=PH-M-B.hPeu+2,gpx:gpxClientText(D),maps,gpxU,o,D}; }

window.__fitxes={fitxaClient,fitxaGuia,fitxaClientPDF,dadesDia};
})();
